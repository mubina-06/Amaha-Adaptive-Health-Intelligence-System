from __future__ import annotations

import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class ObservationCreate(BaseModel):
    patient_id: str
    observation_type: str = Field(..., min_length=1, max_length=100)
    value: Optional[float] = None
    unit: Optional[str] = Field(None, max_length=50)
    value_text: Optional[str] = Field(None, max_length=500)
    source: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = Field(None, max_length=1000)
    recorded_at: datetime.datetime


class ObservationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    patient_id: str
    observation_type: str
    value: Optional[float]
    unit: Optional[str]
    value_text: Optional[str]
    source: Optional[str]
    quality_score: Optional[float]
    notes: Optional[str]
    recorded_at: datetime.datetime
    created_at: datetime.datetime
