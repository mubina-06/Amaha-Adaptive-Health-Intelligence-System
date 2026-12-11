from __future__ import annotations

import datetime
import statistics
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from ..models.observation import Observation


def get_trends(db: Session, patient_id: str) -> Dict[str, Any]:
    observations = (
        db.query(Observation)
        .filter(Observation.patient_id == patient_id)
        .order_by(Observation.recorded_at.asc())
        .all()
    )

    grouped: Dict[str, List[float]] = {}
    for obs in observations:
        if obs.value is not None:
            grouped.setdefault(obs.observation_type, []).append(obs.value)

    trends = {}
    for obs_type, values in grouped.items():
        trend_info: Dict[str, Any] = {
            "count": len(values),
            "latest": values[-1],
            "mean": round(statistics.mean(values), 4),
        }
        if len(values) >= 2:
            trend_info["stdev"] = round(statistics.stdev(values), 4)
            trend_info["trend_direction"] = (
                "increasing" if values[-1] > values[0] else
                "decreasing" if values[-1] < values[0] else
                "stable"
            )
        trends[obs_type] = trend_info

    return {
        "patient_id": patient_id,
        "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "observation_types": list(trends.keys()),
        "trends": trends,
        "disclaimer": "Descriptive statistics only. No diagnosis or clinical interpretation.",
    }


def analyze_patient(db: Session, patient_id: str) -> Dict[str, Any]:
    trends = get_trends(db, patient_id)
    concerns: List[str] = []

    for obs_type, info in trends.get("trends", {}).items():
        if info.get("trend_direction") == "increasing" and info.get("mean", 0) > 0:
            concerns.append(
                f"{obs_type} shows an increasing trend (mean={info['mean']}, latest={info['latest']})."
            )

    return {
        "patient_id": patient_id,
        "generated_at": trends["generated_at"],
        "summary": (
            "No notable trends detected." if not concerns
            else f"{len(concerns)} observation type(s) show noteworthy trends."
        ),
        "concerns": concerns,
        "trends": trends["trends"],
        "uncertainty_note": (
            "Heuristic analysis only. No trained model, personalised baseline, "
            "or clinical validation has been applied."
        ),
    }
