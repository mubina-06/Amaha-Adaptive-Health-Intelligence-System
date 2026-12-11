"""
chat_memory_service.py
======================
Persistent conversation memory with RNN-inspired rolling context compression.

Design
------
Every user message and assistant reply is saved to the `chat_messages` table.
When history grows beyond RECENT_TURNS we do NOT simply drop old messages.
Instead we compress them into a single "summary" row (the hidden state),
exactly analogous to how an LSTM/GRU hidden state encodes earlier context.
On the next request the summary is prepended as a system-level memory block
so the LLM always has the gist of previous sessions without blowing the
context window.

Flow per request
----------------
1.  load_context()  →  returns (recent_messages, memory_summary_text)
2.  build_prompt()  →  injects memory + patient vitals into system prompt
3.  save_turn()     →  persists user msg + assistant reply
4.  compress_if_needed()  →  if turns > THRESHOLD, ask LLM to summarise old
                              turns into one summary row and delete originals
"""

from __future__ import annotations

import datetime
from typing import Optional

from sqlalchemy.orm import Session

from ..models.chat_message import ChatMessage
from ..models.observation import Observation
from ..models.patient import Patient

# How many recent turns to keep verbatim before compressing older ones
RECENT_TURNS = 12          # messages (user+assistant pairs = 6 exchanges)
COMPRESS_THRESHOLD = 20    # trigger compression after this many stored messages


# ─────────────────────────────────────────────
# SAVE
# ─────────────────────────────────────────────

def save_message(
    db: Session,
    username: str,
    conversation_id: str,
    role: str,
    content: str,
    patient_id: Optional[str] = None,
    images: Optional[str] = None,
    image_analysis: Optional[str] = None,
) -> ChatMessage:
    msg = ChatMessage(
        username=username,
        conversation_id=conversation_id,
        role=role,
        content=content,
        patient_id=patient_id,
        images=images,
        image_analysis=image_analysis,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg


# ─────────────────────────────────────────────
# LOAD
# ─────────────────────────────────────────────

def get_conversations(db: Session, username: str) -> list[dict]:
    """Return distinct conversation IDs with the first user message as title."""
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.username == username, ChatMessage.role == "user")
        .order_by(ChatMessage.created_at.desc())
        .all()
    )
    seen: dict[str, dict] = {}
    for r in rows:
        if r.conversation_id not in seen:
            seen[r.conversation_id] = {
                "conversation_id": r.conversation_id,
                "preview": r.content[:60],
                "created_at": r.created_at.isoformat(),
            }
    return list(seen.values())


def load_context(
    db: Session,
    username: str,
    conversation_id: str,
) -> tuple[list[dict], str]:
    """
    Returns (recent_messages, memory_summary).

    recent_messages – last RECENT_TURNS rows as {role, content} dicts
                      ready to pass directly to the LLM.
    memory_summary  – text of the most recent summary row (or empty string).
                      Prepended as a 'memory' block in the system prompt so
                      the model is aware of earlier context.
    """
    all_rows = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.username == username,
            ChatMessage.conversation_id == conversation_id,
        )
        .order_by(ChatMessage.created_at.asc())
        .all()
    )

    # Separate summary rows from normal turns
    summary_rows = [r for r in all_rows if r.role == "summary"]
    turn_rows    = [r for r in all_rows if r.role != "summary"]

    memory_summary = summary_rows[-1].content if summary_rows else ""

    # Return only the most recent RECENT_TURNS normal messages
    recent = [
        {
            "role": r.role,
            "content": r.content,
            "images": r.images.split(",") if r.images else [],
        }
        for r in turn_rows[-RECENT_TURNS:]
    ]
    return recent, memory_summary


def load_recent_across_sessions(
    db: Session,
    username: str,
    limit: int = 6,
) -> str:
    """
    Pull the most recent user/assistant messages across ALL conversations
    for this user. Used to build a cross-session memory hint so the AI
    remembers things like name, age, conditions mentioned in past chats.
    """
    rows = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.username == username,
            ChatMessage.role.in_(["user", "assistant"]),
        )
        .order_by(ChatMessage.created_at.desc())
        .limit(limit)
        .all()
    )
    if not rows:
        return ""
    lines = [f"{r.role.upper()}: {r.content[:200]}" for r in reversed(rows)]
    return "\n".join(lines)


# ─────────────────────────────────────────────
# PATIENT CONTEXT
# ─────────────────────────────────────────────

def build_patient_context(db: Session, patient_id: str) -> str:
    """
    Fetch patient demographics + latest vitals and format them as a
    concise context block for the system prompt.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id, Patient.is_active == True).first()  # noqa: E712
    if not patient:
        return ""

    lines = [f"Patient: {patient.name}"]
    if patient.age:    lines.append(f"Age: {patient.age}")
    if patient.sex:    lines.append(f"Sex: {patient.sex}")
    if patient.location: lines.append(f"Location: {patient.location}")

    # Pull the last reading for each vital type
    obs = (
        db.query(Observation)
        .filter(Observation.patient_id == patient_id)
        .order_by(Observation.recorded_at.desc())
        .limit(30)
        .all()
    )
    seen_types: set[str] = set()
    vital_lines: list[str] = []
    for o in obs:
        if o.observation_type not in seen_types:
            seen_types.add(o.observation_type)
            label = o.observation_type.replace("_", " ").title()
            vital_lines.append(f"  {label}: {o.value} {o.unit or ''}")
    if vital_lines:
        lines.append("Latest vitals:")
        lines.extend(vital_lines)

    return "\n".join(lines)


# ─────────────────────────────────────────────
# RNN-STYLE COMPRESSION
# ─────────────────────────────────────────────

def should_compress(db: Session, username: str, conversation_id: str) -> bool:
    count = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.username == username,
            ChatMessage.conversation_id == conversation_id,
            ChatMessage.role != "summary",
        )
        .count()
    )
    return count >= COMPRESS_THRESHOLD


def compress_history(
    db: Session,
    username: str,
    conversation_id: str,
    groq_client,
    model: str,
) -> None:
    """
    Compress old turns into a single summary row (hidden state).

    1. Take all turns except the most recent RECENT_TURNS.
    2. Ask the LLM to write a concise factual summary (name, conditions,
       key facts, decisions made).
    3. Save that summary as a 'summary' role row.
    4. Delete the compressed original rows.

    This mirrors how an RNN hidden state retains the essence of earlier
    inputs without keeping every token.
    """
    all_turns = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.username == username,
            ChatMessage.conversation_id == conversation_id,
            ChatMessage.role != "summary",
        )
        .order_by(ChatMessage.created_at.asc())
        .all()
    )

    # Keep the last RECENT_TURNS verbatim — only compress older ones
    to_compress = all_turns[:-RECENT_TURNS]
    if not to_compress:
        return

    transcript = "\n".join(
        f"{m.role.upper()}: {m.content}" for m in to_compress
    )

    prompt = (
        "You are a memory compression system. Read the following health conversation "
        "and write a dense factual summary in 3-5 sentences. "
        "Include: patient name/age/conditions mentioned, symptoms discussed, "
        "advice given, any decisions or follow-ups agreed. "
        "Be precise — this summary replaces the original messages as the AI's memory.\n\n"
        f"CONVERSATION:\n{transcript}\n\nSUMMARY:"
    )

    try:
        resp = groq_client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=300,
            temperature=0.3,
            extra_body={"reasoning_effort": "none"},
        )
        summary_text = resp.choices[0].message.content.strip()
    except Exception:
        # If compression fails, just leave the messages — don't crash the user
        return

    # Delete the old rows first
    ids_to_delete = [m.id for m in to_compress]
    db.query(ChatMessage).filter(ChatMessage.id.in_(ids_to_delete)).delete(
        synchronize_session=False
    )

    # Save new summary row
    db.add(ChatMessage(
        username=username,
        conversation_id=conversation_id,
        role="summary",
        content=summary_text,
        patient_id=to_compress[-1].patient_id,
        created_at=datetime.datetime.now(datetime.timezone.utc),
    ))
    db.commit()


# ─────────────────────────────────────────────
# DELETE
# ─────────────────────────────────────────────

def delete_conversation(db: Session, username: str, conversation_id: str) -> None:
    db.query(ChatMessage).filter(
        ChatMessage.username == username,
        ChatMessage.conversation_id == conversation_id,
    ).delete(synchronize_session=False)
    db.commit()
