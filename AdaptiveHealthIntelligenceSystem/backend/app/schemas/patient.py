from __future__ import annotations

import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    age: Optional[int] = Field(None, ge=0, le=150)
    sex: Optional[str] = Field(None, max_length=20)
    location: Optional[str] = Field(None, max_length=200)
    contact: Optional[str] = Field(None, max_length=200)


class PatientUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    age: Optional[int] = Field(None, ge=0, le=150)
    sex: Optional[str] = Field(None, max_length=20)
    location: Optional[str] = Field(None, max_length=200)
    contact: Optional[str] = Field(None, max_length=200)
    is_active: Optional[bool] = None


class PatientOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    age: Optional[int]
    sex: Optional[str]
    location: Optional[str]
    contact: Optional[str]
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime


class PatientList(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[PatientOut]
