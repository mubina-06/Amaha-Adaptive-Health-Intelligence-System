from __future__ import annotations

import datetime
import uuid

from sqlalchemy import String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, UTCDateTime


class ChatMessage(Base):
    """Persists every chat turn so users can resume across sessions."""

    __tablename__ = "chat_messages"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid.uuid4())
    )
    # owner
    username: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    # conversation bucket — one per chat session (timestamp-based)
    conversation_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    # "user" | "assistant" | "summary"  (summary = compressed RNN state)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # optional patient context attached to this turn
    patient_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    # image attachments (comma-separated URLs or base64 data)
    images: Mapped[str | None] = mapped_column(Text, nullable=True)
    # image analysis result (if applicable)
    image_analysis: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        UTCDateTime, server_default=func.now(), nullable=False
    )
