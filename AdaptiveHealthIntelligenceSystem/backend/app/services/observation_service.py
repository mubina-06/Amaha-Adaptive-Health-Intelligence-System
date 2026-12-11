from __future__ import annotations

import csv
import datetime
import io
import json
from typing import List, Optional

from sqlalchemy.orm import Session

from ..config import settings
from ..models.observation import Observation
from ..schemas.observation import ObservationCreate


def _quality_score(obs: ObservationCreate) -> float:
    """Simple heuristic quality: penalise missing value and old records."""
    score = 1.0
    if obs.value is None and obs.value_text is None:
        score -= 0.3
    now = datetime.datetime.now(datetime.timezone.utc)
    age_hours = (now - obs.recorded_at.replace(tzinfo=datetime.timezone.utc)).total_seconds() / 3600
    if age_hours > 24:
        score -= 0.2
    if obs.source in (None, ""):
        score -= 0.1
    return max(0.0, round(score, 2))


def create_observation(db: Session, data: ObservationCreate) -> Observation:
    obs = Observation(
        patient_id=data.patient_id,
        observation_type=data.observation_type,
        value=data.value,
        unit=data.unit,
        value_text=data.value_text,
        source=data.source,
        notes=data.notes,
        recorded_at=data.recorded_at,
        quality_score=_quality_score(data),
    )
    db.add(obs)
    db.commit()
    db.refresh(obs)
    return obs


def get_observations(db: Session, patient_id: str) -> List[Observation]:
    return (
        db.query(Observation)
        .filter(Observation.patient_id == patient_id)
        .order_by(Observation.recorded_at.desc())
        .all()
    )


def get_latest_observation(db: Session, patient_id: str) -> Optional[Observation]:
    return (
        db.query(Observation)
        .filter(Observation.patient_id == patient_id)
        .order_by(Observation.recorded_at.desc())
        .first()
    )


def import_observations_csv(db: Session, patient_id: str, content: bytes) -> List[Observation]:
    text = content.decode("utf-8", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    results = []
    for row in reader:
        try:
            recorded_at = datetime.datetime.fromisoformat(row.get("recorded_at", ""))
        except (ValueError, TypeError):
            recorded_at = datetime.datetime.now(datetime.timezone.utc)
        value = row.get("value")
        obs_data = ObservationCreate(
            patient_id=patient_id,
            observation_type=row.get("observation_type", "unknown"),
            value=float(value) if value else None,
            unit=row.get("unit"),
            value_text=row.get("value_text"),
            source=row.get("source", "csv_import"),
            notes=row.get("notes"),
            recorded_at=recorded_at,
        )
        results.append(create_observation(db, obs_data))
        if len(results) >= settings.MAX_UPLOAD_RECORDS:
            break
    return results


def import_observations_json(db: Session, patient_id: str, content: bytes) -> List[Observation]:
    records = json.loads(content.decode("utf-8"))
    if not isinstance(records, list):
        records = [records]
    results = []
    for item in records:
        try:
            recorded_at = datetime.datetime.fromisoformat(item.get("recorded_at", ""))
        except (ValueError, TypeError):
            recorded_at = datetime.datetime.now(datetime.timezone.utc)
        obs_data = ObservationCreate(
            patient_id=patient_id,
            observation_type=item.get("observation_type", "unknown"),
            value=item.get("value"),
            unit=item.get("unit"),
            value_text=item.get("value_text"),
            source=item.get("source", "json_import"),
            notes=item.get("notes"),
            recorded_at=recorded_at,
        )
        results.append(create_observation(db, obs_data))
        if len(results) >= settings.MAX_UPLOAD_RECORDS:
            break
    return results
