from __future__ import annotations

import datetime
from typing import List, Optional

from sqlalchemy.orm import Session

from ..config import settings
from ..models.alert import Alert


def run_safety_check(
    db: Session,
    data: dict,
    patient_id: Optional[str] = None,
    assessment_id: Optional[str] = None,
) -> List[Alert]:
    """
    Evaluate configured safety rules against provided data.
    Rules are simple threshold checks defined in settings.SAFETY_RULES.

    Rule format example:
        {"id": "hr_high", "field": "heart_rate", "operator": ">", "threshold": 120,
         "severity": "WARNING", "message": "High heart rate detected.", "reviewed": true}
    """
    rules = settings.safety_rules_list
    triggered: List[Alert] = []

    if not rules:
        return triggered

    for rule in rules:
        if not rule.get("reviewed", False):
            continue
        field = rule.get("field", "")
        value = data.get(field)
        if value is None:
            continue
        try:
            value = float(value)
            threshold = float(rule.get("threshold", 0))
        except (TypeError, ValueError):
            continue

        op = rule.get("operator", ">")
        matched = False
        if op == ">" and value > threshold:
            matched = True
        elif op == ">=" and value >= threshold:
            matched = True
        elif op == "<" and value < threshold:
            matched = True
        elif op == "<=" and value <= threshold:
            matched = True
        elif op == "==" and value == threshold:
            matched = True

        if matched:
            alert = Alert(
                assessment_id=assessment_id,
                patient_id=patient_id,
                rule_id=rule.get("id"),
                severity=rule.get("severity", "WARNING"),
                message=rule.get("message", f"Rule {rule.get('id')} triggered."),
            )
            db.add(alert)
            triggered.append(alert)

    if triggered:
        db.commit()
        for a in triggered:
            db.refresh(a)

    return triggered


def get_alerts(db: Session) -> List[Alert]:
    return db.query(Alert).order_by(Alert.created_at.desc()).all()


def get_alert(db: Session, alert_id: str) -> Optional[Alert]:
    return db.query(Alert).filter(Alert.id == alert_id).first()


def acknowledge_alert(db: Session, alert_id: str) -> Optional[Alert]:
    alert = get_alert(db, alert_id)
    if not alert:
        return None
    alert.acknowledged = True
    alert.acknowledged_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    db.refresh(alert)
    return alert
