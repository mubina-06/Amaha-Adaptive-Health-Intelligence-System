from __future__ import annotations

import datetime
from typing import Optional

from sqlalchemy.orm import Session

from ..models.patient import Patient
from ..schemas.patient import PatientCreate, PatientUpdate


def create_patient(db: Session, data: PatientCreate) -> Patient:
    patient = Patient(
        name=data.name,
        age=data.age,
        sex=data.sex,
        location=data.location,
        contact=data.contact,
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


def get_patient(db: Session, patient_id: str) -> Optional[Patient]:
    return db.query(Patient).filter(Patient.id == patient_id).first()


def list_patients(db: Session, page: int = 1, page_size: int = 20, include_deleted: bool = False):
    offset = (page - 1) * page_size
    q = db.query(Patient)
    if not include_deleted:
        q = q.filter(Patient.is_active == True)   # noqa: E712
    total = q.count()
    items = q.order_by(Patient.created_at.desc()).offset(offset).limit(page_size).all()
    return total, items


def list_deleted_patients(db: Session):
    """Return all soft-deleted patients ordered by most recently deleted."""
    return (
        db.query(Patient)
        .filter(Patient.is_active == False)   # noqa: E712
        .order_by(Patient.updated_at.desc())
        .all()
    )


def restore_patient(db: Session, patient_id: str):
    """Restore a soft-deleted patient."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        return None
    patient.is_active = True
    patient.updated_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    db.refresh(patient)
    return patient


def hard_delete_patient(db: Session, patient_id: str) -> bool:
    """Permanently delete a patient and all their data."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        return False
    db.delete(patient)
    db.commit()
    return True


def update_patient(db: Session, patient_id: str, data: PatientUpdate) -> Optional[Patient]:
    patient = get_patient(db, patient_id)
    if not patient:
        return None
    for field, val in data.model_dump(exclude_none=True).items():
        setattr(patient, field, val)
    patient.updated_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    db.refresh(patient)
    return patient


def deactivate_patient(db: Session, patient_id: str) -> Optional[Patient]:
    patient = get_patient(db, patient_id)
    if not patient:
        return None
    patient.is_active = False
    patient.updated_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    db.refresh(patient)
    return patient
