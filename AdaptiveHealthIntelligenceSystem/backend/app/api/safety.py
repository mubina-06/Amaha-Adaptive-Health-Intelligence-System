from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas.alert import AlertOut, SafetyCheckRequest
from ..services import safety_service

router = APIRouter(tags=["safety"])


@router.post("/api/safety/check", response_model=List[AlertOut])
def safety_check(data: SafetyCheckRequest, db: Session = Depends(get_db)):
    alerts = safety_service.run_safety_check(
        db, data.data, patient_id=data.patient_id, assessment_id=data.assessment_id
    )
    return alerts


@router.get("/api/alerts", response_model=List[AlertOut])
def list_alerts(db: Session = Depends(get_db)):
    return safety_service.get_alerts(db)


@router.get("/api/alerts/{alert_id}", response_model=AlertOut)
def get_alert(alert_id: str, db: Session = Depends(get_db)):
    alert = safety_service.get_alert(db, alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@router.post("/api/alerts/{alert_id}/acknowledge", response_model=AlertOut)
def acknowledge_alert(alert_id: str, db: Session = Depends(get_db)):
    alert = safety_service.acknowledge_alert(db, alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert
