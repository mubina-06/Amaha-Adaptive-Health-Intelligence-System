from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas.assessment import (
    AssessmentAnswerRequest,
    AssessmentMeasurementRequest,
    AssessmentOut,
    AssessmentStartRequest,
)
from ..services import assessment_service

router = APIRouter(prefix="/api/assessments", tags=["assessments"])


@router.post("/start", response_model=AssessmentOut, status_code=201)
def start_assessment(data: AssessmentStartRequest, db: Session = Depends(get_db)):
    return assessment_service.start_assessment(db, data.patient_id)


@router.post("/{assessment_id}/answer", response_model=AssessmentOut)
def record_answers(
    assessment_id: str, data: AssessmentAnswerRequest, db: Session = Depends(get_db)
):
    assessment = assessment_service.record_answers(db, assessment_id, data.answers)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return assessment


@router.post("/{assessment_id}/measurement", response_model=AssessmentOut)
def record_measurements(
    assessment_id: str, data: AssessmentMeasurementRequest, db: Session = Depends(get_db)
):
    assessment = assessment_service.record_measurements(db, assessment_id, data.measurements)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return assessment


@router.get("/{assessment_id}", response_model=AssessmentOut)
def get_assessment(assessment_id: str, db: Session = Depends(get_db)):
    assessment = assessment_service.get_assessment(db, assessment_id)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return assessment


@router.get("/patient/{patient_id}", response_model=List[AssessmentOut])
def get_patient_assessments(patient_id: str, db: Session = Depends(get_db)):
    return assessment_service.get_assessments_for_patient(db, patient_id)
