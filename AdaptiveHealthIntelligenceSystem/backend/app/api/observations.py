from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..schemas.observation import ObservationCreate, ObservationOut
from ..services import observation_service

router = APIRouter(prefix="/api/observations", tags=["observations"])


@router.post("", response_model=ObservationOut, status_code=201)
def create_observation(data: ObservationCreate, db: Session = Depends(get_db)):
    return observation_service.create_observation(db, data)


@router.get("/{patient_id}", response_model=List[ObservationOut])
def get_observations(patient_id: str, db: Session = Depends(get_db)):
    return observation_service.get_observations(db, patient_id)


@router.get("/{patient_id}/latest", response_model=ObservationOut)
def get_latest(patient_id: str, db: Session = Depends(get_db)):
    obs = observation_service.get_latest_observation(db, patient_id)
    if not obs:
        raise HTTPException(status_code=404, detail="No observations found for patient")
    return obs


@router.post("/upload", response_model=List[ObservationOut], status_code=201)
async def upload_observations(
    patient_id: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large")

    filename = (file.filename or "").lower()
    if filename.endswith(".csv"):
        return observation_service.import_observations_csv(db, patient_id, content)
    elif filename.endswith(".json"):
        return observation_service.import_observations_json(db, patient_id, content)
    else:
        raise HTTPException(status_code=415, detail="Only CSV and JSON files are supported")
