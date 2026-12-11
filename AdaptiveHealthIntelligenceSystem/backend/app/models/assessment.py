from __future__ import annotations

import datetime
import uuid

from sqlalchemy import ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, UTCDateTime


class Assessment(Base):
    __tablename__ = "assessments"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id: Mapped[str] = mapped_column(ForeignKey("patients.id"), nullable=False, index=True)

    status: Mapped[str] = mapped_column(String(50), default="ACQUIRE", nullable=False)
    # ACQUIRE → waiting for inputs, ASSESS → inputs recorded, COMPLETE → done
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    questions: Mapped[str | None] = mapped_column(Text, nullable=True)   # JSON list
    answers: Mapped[str | None] = mapped_column(Text, nullable=True)     # JSON dict
    measurements: Mapped[str | None] = mapped_column(Text, nullable=True) # JSON list
    uncertainty_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    started_at: Mapped[datetime.datetime] = mapped_column(
        UTCDateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime.datetime] = mapped_column(
        UTCDateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    patient: Mapped["Patient"] = relationship(back_populates="assessments")  # noqa: F821
    alerts: Mapped[list["Alert"]] = relationship(  # noqa: F821
        back_populates="assessment", cascade="all, delete-orphan"
    )
