from __future__ import annotations

import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict


class AssessmentStartRequest(BaseModel):
    patient_id: str


class AssessmentAnswerRequest(BaseModel):
    answers: Dict[str, Any]


class AssessmentMeasurementRequest(BaseModel):
    measurements: List[Dict[str, Any]]


class AssessmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    patient_id: str
    status: str
    summary: Optional[str]
    questions: Optional[str]
    answers: Optional[str]
    measurements: Optional[str]
    uncertainty_note: Optional[str]
    started_at: datetime.datetime
    updated_at: datetime.datetime
