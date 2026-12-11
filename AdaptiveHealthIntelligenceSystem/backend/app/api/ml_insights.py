"""
ml_insights.py
==============
REST API that exposes the three ML models to the frontend.

POST /api/ml/anomaly/{patient_id}         → LSTM anomaly detection
POST /api/ml/health-score/{patient_id}    → GRU health score prediction
POST /api/ml/symptoms                     → RNN symptom pattern classifier
GET  /api/ml/dashboard/{patient_id}       → all three in one call
"""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.observation import Observation
from ..models.assessment import Assessment
from ..models.user import User
from .chat import get_current_user   # reuse the auth dependency

# Add ml/ directory to path so we can import the models
_ML_DIR = Path(__file__).resolve().parents[3] / "ml"
if str(_ML_DIR) not in sys.path:
    sys.path.insert(0, str(_ML_DIR))

router = APIRouter(prefix="/api/ml", tags=["ml"])


# ─────────────────────────────────────────────
# Lazy imports (NumPy models load only when first called)
# ─────────────────────────────────────────────

def _lstm():
    from lstm_anomaly import analyse_vitals
    return analyse_vitals

def _gru():
    from health_score_rnn import predict_health_score
    return predict_health_score

def _rnn():
    from symptom_pattern import analyse_symptoms
    return analyse_symptoms


# ─────────────────────────────────────────────
# Schemas
# ─────────────────────────────────────────────

class AnomalyRequest(BaseModel):
    vital_type: str
    values: list[float]


class HealthScoreRequest(BaseModel):
    readings: list[dict]   # each dict: {heart_rate?, temperature?, oxygen_saturation?, blood_pressure_systolic?}


class SymptomRequest(BaseModel):
    current_text: str
    past_texts: list[str] = []


# ─────────────────────────────────────────────
# Helpers: load vitals from DB
# ─────────────────────────────────────────────

def _get_vitals(db: Session, patient_id: str, vital_type: str,
                limit: int = 30) -> list[float]:
    rows = (
        db.query(Observation)
        .filter(
            Observation.patient_id == patient_id,
            Observation.observation_type == vital_type,
            Observation.value.isnot(None),
        )
        .order_by(Observation.recorded_at.asc())
        .limit(limit)
        .all()
    )
    return [r.value for r in rows]


def _get_multivariate_readings(db: Session, patient_id: str) -> list[dict]:
    """
    Build a time-aligned list of multi-vital readings for the GRU.
    Groups observations by date, filling missing vitals with None.
    """
    all_obs = (
        db.query(Observation)
        .filter(
            Observation.patient_id == patient_id,
            Observation.value.isnot(None),
        )
        .order_by(Observation.recorded_at.asc())
        .all()
    )
    if not all_obs:
        return []

    # Pivot: group by day
    from collections import defaultdict
    by_day: dict[str, dict] = defaultdict(dict)
    for o in all_obs:
        day = o.recorded_at.strftime("%Y-%m-%d") if o.recorded_at else "unknown"
        by_day[day][o.observation_type] = o.value

    return [v for v in by_day.values()]


def _get_assessment_texts(db: Session, patient_id: str) -> list[str]:
    rows = (
        db.query(Assessment)
        .filter(Assessment.patient_id == patient_id)
        .order_by(Assessment.started_at.asc())
        .all()
    )
    texts = []
    for r in rows:
        try:
            import json
            # Field is 'answers' not 'answers_json'
            answers = json.loads(r.answers or '{}')
            if isinstance(answers, dict):
                desc = answers.get("description") or answers.get("desc") or answers.get("symptom_description") or ""
                if desc:
                    texts.append(str(desc))
        except Exception:
            pass
    return texts


# ─────────────────────────────────────────────
# Routes
# ─────────────────────────────────────────────

@router.post("/anomaly/{patient_id}")
def anomaly_detection(
    patient_id: str,
    req: AnomalyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    values = req.values or _get_vitals(db, patient_id, req.vital_type)
    if not values:
        raise HTTPException(status_code=404,
            detail=f"No {req.vital_type} readings found for this patient")
    result = _lstm()(patient_id, req.vital_type, values)
    result["vital_type"] = req.vital_type
    result["n_readings"] = len(values)
    return result


@router.get("/anomaly/{patient_id}/{vital_type}")
def anomaly_from_db(
    patient_id: str,
    vital_type: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    values = _get_vitals(db, patient_id, vital_type)
    if not values:
        raise HTTPException(status_code=404,
            detail=f"No {vital_type} readings found")
    result = _lstm()(patient_id, vital_type, values)
    result["vital_type"] = vital_type
    result["values"] = values
    return result


@router.post("/health-score/{patient_id}")
def health_score(
    patient_id: str,
    req: HealthScoreRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    readings = req.readings or _get_multivariate_readings(db, patient_id)
    if not readings:
        raise HTTPException(status_code=404, detail="No vitals found for this patient")
    return _gru()(patient_id, readings)


@router.get("/health-score/{patient_id}")
def health_score_from_db(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    readings = _get_multivariate_readings(db, patient_id)
    if not readings:
        raise HTTPException(status_code=404, detail="No vitals found")
    return _gru()(patient_id, readings)


@router.post("/symptoms")
def symptom_analysis(
    req: SymptomRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    past = req.past_texts
    if not past:
        # auto-load from assessments of this user's patients
        from ..models.patient import Patient
        pats = db.query(Patient).filter(Patient.is_active == True).all()  # noqa: E712
        for p in pats:
            past.extend(_get_assessment_texts(db, p.id))
    return _rnn()(current_user.username, past, req.current_text)


@router.get("/dashboard/{patient_id}")
def ml_dashboard(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Single endpoint that runs all three models and returns a combined result."""
    import numpy as np

    def _clean(obj):
        """Recursively convert numpy types to Python native types for JSON serialisation."""
        if isinstance(obj, dict):
            return {k: _clean(v) for k, v in obj.items()}
        if isinstance(obj, list):
            return [_clean(v) for v in obj]
        if isinstance(obj, (np.integer,)):
            return int(obj)
        if isinstance(obj, (np.floating,)):
            return float(obj)
        if isinstance(obj, (np.bool_,)):
            return bool(obj)
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        return obj

    out: dict = {}

    # 1. Health score (GRU)
    readings = _get_multivariate_readings(db, patient_id)
    if readings:
        out["health_score"] = _clean(_gru()(patient_id, readings))
    else:
        out["health_score"] = {"score": 75.0, "trend": "stable",
                               "confidence": "low", "risk_label": "No data yet"}

    # 2. Anomaly detection per vital type
    vital_types = ["heart_rate", "temperature", "oxygen_saturation",
                   "blood_pressure_systolic"]
    out["anomalies"] = {}
    for vt in vital_types:
        vals = _get_vitals(db, patient_id, vt)
        if vals:
            out["anomalies"][vt] = _clean(_lstm()(patient_id, vt, vals))

    # 3. Symptom patterns
    past_texts = _get_assessment_texts(db, patient_id)
    if past_texts:
        out["symptom_patterns"] = _clean(_rnn()(
            current_user.username, past_texts,
            " ".join(past_texts[-3:])
        ))
    else:
        out["symptom_patterns"] = None

    return _clean(out)
