from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..services import monitoring_service

router = APIRouter(prefix="/api/monitoring", tags=["monitoring"])


@router.get("/{patient_id}/trends")
def get_trends(patient_id: str, db: Session = Depends(get_db)):
    return monitoring_service.get_trends(db, patient_id)


@router.post("/{patient_id}/analyze")
def analyze(patient_id: str, db: Session = Depends(get_db)):
    return monitoring_service.analyze_patient(db, patient_id)
