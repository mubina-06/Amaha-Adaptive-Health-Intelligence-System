from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas.patient import PatientCreate, PatientList, PatientOut, PatientUpdate
from ..services import patient_service

router = APIRouter(prefix="/api/patients", tags=["patients"])


@router.post("", response_model=PatientOut, status_code=201)
def create_patient(data: PatientCreate, db: Session = Depends(get_db)):
    return patient_service.create_patient(db, data)


@router.get("", response_model=PatientList)
def list_patients(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    total, items = patient_service.list_patients(db, page, page_size, include_deleted=False)
    return PatientList(total=total, page=page, page_size=page_size, items=items)


@router.get("/deleted", response_model=List[PatientOut])
def list_deleted_patients(db: Session = Depends(get_db)):
    """Return all soft-deleted patients for the recycle bin."""
    return patient_service.list_deleted_patients(db)


@router.get("/{patient_id}", response_model=PatientOut)
def get_patient(patient_id: str, db: Session = Depends(get_db)):
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient


@router.put("/{patient_id}", response_model=PatientOut)
def update_patient(patient_id: str, data: PatientUpdate, db: Session = Depends(get_db)):
    patient = patient_service.update_patient(db, patient_id, data)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient


@router.delete("/{patient_id}", response_model=PatientOut)
def delete_patient(patient_id: str, db: Session = Depends(get_db)):
    """Soft-delete: sets is_active=False, recoverable from recycle bin."""
    patient = patient_service.deactivate_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient


@router.post("/{patient_id}/restore", response_model=PatientOut)
def restore_patient(patient_id: str, db: Session = Depends(get_db)):
    """Restore a soft-deleted patient."""
    patient = patient_service.restore_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient


@router.delete("/{patient_id}/permanent", status_code=204)
def hard_delete_patient(patient_id: str, db: Session = Depends(get_db)):
    """Permanently delete a patient and all their data. Cannot be undone."""
    ok = patient_service.hard_delete_patient(db, patient_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Patient not found")
