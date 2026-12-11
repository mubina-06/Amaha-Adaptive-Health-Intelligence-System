from __future__ import annotations

import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class SafetyCheckRequest(BaseModel):
    patient_id: Optional[str] = None
    assessment_id: Optional[str] = None
    data: dict = {}


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    assessment_id: Optional[str]
    patient_id: Optional[str]
    rule_id: Optional[str]
    severity: str
    message: str
    acknowledged: bool
    created_at: datetime.datetime
    acknowledged_at: Optional[datetime.datetime]
