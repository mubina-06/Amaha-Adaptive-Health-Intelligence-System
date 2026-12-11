from __future__ import annotations

import datetime
import json
from typing import List, Optional

from sqlalchemy.orm import Session

from ..models.assessment import Assessment


_DEFAULT_QUESTIONS = [
    {"id": "symptom_duration", "text": "How long have you had your current symptoms? (days)"},
    {"id": "pain_level", "text": "On a scale of 0-10, rate your current pain or discomfort."},
    {"id": "symptom_description", "text": "Briefly describe your main symptom."},
]


def start_assessment(db: Session, patient_id: str) -> Assessment:
    assessment = Assessment(
        patient_id=patient_id,
        status="ACQUIRE",
        questions=json.dumps(_DEFAULT_QUESTIONS),
        uncertainty_note="No AI model is configured. Assessment is a research placeholder only.",
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment


def get_assessment(db: Session, assessment_id: str) -> Optional[Assessment]:
    return db.query(Assessment).filter(Assessment.id == assessment_id).first()


def get_assessments_for_patient(db: Session, patient_id: str) -> List[Assessment]:
    return (
        db.query(Assessment)
        .filter(Assessment.patient_id == patient_id)
        .order_by(Assessment.started_at.desc())
        .all()
    )


def record_answers(db: Session, assessment_id: str, answers: dict) -> Optional[Assessment]:
    assessment = get_assessment(db, assessment_id)
    if not assessment:
        return None
    assessment.answers = json.dumps(answers)
    assessment.status = "ASSESS"
    assessment.summary = _build_summary(assessment)
    assessment.updated_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    db.refresh(assessment)
    return assessment


def record_measurements(db: Session, assessment_id: str, measurements: list) -> Optional[Assessment]:
    assessment = get_assessment(db, assessment_id)
    if not assessment:
        return None
    assessment.measurements = json.dumps(measurements)
    if assessment.status == "ACQUIRE":
        assessment.status = "ASSESS"
    assessment.summary = _build_summary(assessment)
    assessment.updated_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    db.refresh(assessment)
    return assessment


def _build_summary(assessment: Assessment) -> str:
    parts = ["Assessment summary (placeholder — no AI model configured)."]
    if assessment.answers:
        try:
            ans = json.loads(assessment.answers)
            parts.append(f"Recorded {len(ans)} answer(s).")
        except Exception:
            pass
    if assessment.measurements:
        try:
            meas = json.loads(assessment.measurements)
            parts.append(f"Recorded {len(meas)} measurement(s).")
        except Exception:
            pass
    parts.append("No diagnosis, treatment recommendation, or clinical interpretation is provided.")
    return " ".join(parts)
