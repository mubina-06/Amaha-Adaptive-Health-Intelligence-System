"""
chat.py – Amaha AI chat with persistent memory + RNN-style compression.
Images are analysed via Gemini Flash (free REST API), then the description
is forwarded to Groq for a warm health-focused response.
"""
from __future__ import annotations

import base64
import json
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models.user import User
from ..services import auth_service, chat_memory_service

router = APIRouter(prefix="/api/chat", tags=["chat"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

# ─── Auth dependency ──────────────────────────────────────────────────────────

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    token_data = auth_service.decode_token(token)
    if not token_data:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = auth_service.get_user_by_username(db, token_data.username)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


# ─── Groq client ─────────────────────────────────────────────────────────────

def get_groq_client():
    key = settings.GROQ_API_KEY
    if not key:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY not configured")
    try:
        from groq import Groq
        return Groq(api_key=key)
    except ImportError:
        raise HTTPException(status_code=503, detail="groq package not installed")


# ─── Gemini vision helper (httpx, no extra package) ──────────────────────────

def analyse_images_with_gemini(images: List[str], user_text: str) -> str:
    """
    Send images to Gemini Flash free tier via REST and return a plain-text
    description of what the model sees.  Falls back gracefully on any error.
    """
    api_key = getattr(settings, "GEMINI_API_KEY", "")
    if not api_key:
        return ""

    # Build parts list: one image part per image, then the text question
    parts = []
    for img_data_uri in images:
        # img_data_uri = "data:<mime>;base64,<data>"
        if "," in img_data_uri:
            header, b64 = img_data_uri.split(",", 1)
            mime = header.split(":")[1].split(";")[0]  # e.g. "image/jpeg"
        else:
            b64 = img_data_uri
            mime = "image/jpeg"
        parts.append({
            "inline_data": {
                "mime_type": mime,
                "data": b64,
            }
        })

    question = (
        user_text.strip()
        or "Please describe this image in detail from a health perspective."
    )
    parts.append({"text": question})

    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {"maxOutputTokens": 600, "temperature": 0.4},
        "systemInstruction": {
            "parts": [{
                "text": (
                    "You are a medical image analysis assistant. "
                    "Look at the image carefully. "
                    "Describe exactly what you see — the location on the body, "
                    "appearance (colour, texture, shape, size), and any notable features. "
                    "List the most likely health conditions this could indicate. "
                    "Be specific and clinical but understandable."
                )
            }]
        },
    }

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-1.5-flash:generateContent?key={api_key}"
    )
    try:
        resp = httpx.post(url, json=payload, timeout=20)
        resp.raise_for_status()
        data = resp.json()
        text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        return text.strip()
    except Exception as exc:
        # Don't crash the whole request if vision fails
        return f"[Image analysis unavailable: {exc}]"


# ─── Schemas ─────────────────────────────────────────────────────────────────

class Message(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    conversation_id: str
    messages: List[Message]
    language: str = "en"
    patient_id: Optional[str] = None
    images: Optional[List[str]] = None   # base64 data URIs


class ConversationsResponse(BaseModel):
    conversations: list


# ─── System prompt ───────────────────────────────────────────────────────────

BASE_SYSTEM = (
    "You are Amaha, a warm and knowledgeable personal health assistant, like a trusted doctor "
    "friend who explains things in plain, conversational language.\n\n"
    "Your personality:\n"
    "- Talk like a real person. Be warm and empathetic.\n"
    "- If someone is worried, acknowledge their concern before giving information.\n"
    "- Use natural language: say 'I would suggest...' not 'It is recommended that...'\n"
    "- Ask follow-up questions. Remember what the user told you earlier.\n"
    "- Keep responses focused and avoid unnecessary caveats.\n\n"
    "Your rules:\n"
    "- You are NOT a replacement for a real doctor. For serious symptoms, encourage seeing a professional.\n"
    "- Never diagnose. You can explain conditions and symptoms but never say 'you have X disease'.\n"
    "- If someone describes an emergency (chest pain + sweating + left arm pain, difficulty breathing, "
    "stroke symptoms), tell them to call emergency services IMMEDIATELY.\n"
    "- Always respond in the SAME LANGUAGE the user writes in. Telugu in -> Telugu out. Hindi in -> Hindi out.\n"
    "- Be natural in each language, not a stiff translation.\n\n"
    "When image analysis is provided:\n"
    "- Trust the analysis — it comes from a vision AI that examined the image.\n"
    "- Use it to give specific, helpful health advice.\n"
    "- Describe what was seen, possible causes, home remedies, and when to see a doctor.\n"
    "- Do NOT say you cannot see the image — the analysis is already embedded in the message.\n\n"
    "You cover: vitals monitoring, symptoms, nutrition, sleep, mental health, medications, fitness, wellness."
)


def build_system_prompt(memory_summary, cross_session_hint, patient_context, username):
    parts = [BASE_SYSTEM, f"\nThe user's name (account) is: {username}."]
    if memory_summary:
        parts.append(f"\n\n--- MEMORY ---\n{memory_summary}\n--- END MEMORY ---")
    if cross_session_hint:
        parts.append(
            f"\n\n--- PAST SESSIONS ---\n{cross_session_hint}\n--- END PAST SESSIONS ---"
        )
    if patient_context:
        parts.append(
            f"\n\n--- PATIENT DATA ---\n{patient_context}\n--- END PATIENT DATA ---"
        )
    return "\n".join(parts)


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.post("/upload-image")
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Upload an image and return a base64 data URI."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed")
    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 10MB)")
    b64 = base64.b64encode(contents).decode("utf-8")
    mime = file.content_type or "image/jpeg"
    return {"base64": f"data:{mime};base64,{b64}", "filename": file.filename, "size": len(contents)}


@router.get("/conversations", response_model=ConversationsResponse)
def list_conversations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return {"conversations": chat_memory_service.get_conversations(db, current_user.username)}


@router.delete("/conversations/{conversation_id}", status_code=204)
def delete_conversation(conversation_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    chat_memory_service.delete_conversation(db, current_user.username, conversation_id)


@router.get("/history/{conversation_id}")
def get_history(conversation_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    recent, summary = chat_memory_service.load_context(db, current_user.username, conversation_id)
    return {"messages": recent, "memory_summary": summary}


@router.post("/stream")
async def chat_stream(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    client = get_groq_client()

    new_user_msg = req.messages[-1].content if req.messages else ""
    images_data: List[str] = req.images or []

    if not new_user_msg.strip() and not images_data:
        raise HTTPException(status_code=400, detail="Empty message")

    # ── Step 1: analyse images if present ────────────────────────────────────
    image_description = ""
    if images_data:
        image_description = analyse_images_with_gemini(images_data, new_user_msg)

    # ── Step 2: build the enriched user message ───────────────────────────────
    if image_description:
        enriched_msg = (
            f"{new_user_msg}\n\n"
            f"[IMAGE ANALYSIS FROM VISION AI]\n{image_description}\n[END IMAGE ANALYSIS]"
        ).strip()
    else:
        enriched_msg = new_user_msg or "[User sent an image but analysis was unavailable]"

    # ── Step 3: load conversation history ────────────────────────────────────
    db_recent, memory_summary = chat_memory_service.load_context(
        db, current_user.username, req.conversation_id
    )
    cross_hint = chat_memory_service.load_recent_across_sessions(db, current_user.username, limit=8)
    patient_ctx = ""
    if req.patient_id:
        patient_ctx = chat_memory_service.build_patient_context(db, req.patient_id)

    system_prompt = build_system_prompt(memory_summary, cross_hint, patient_ctx, current_user.username)

    # ── Step 4: build Groq messages ───────────────────────────────────────────
    history_contents = {m["content"] for m in db_recent}
    display_text = new_user_msg if new_user_msg.strip() else "[Image]"

    groq_messages = [{"role": "system", "content": system_prompt}]
    for m in db_recent[-19:]:
        groq_messages.append({"role": m["role"], "content": m["content"]})
    groq_messages.append({"role": "user", "content": enriched_msg})

    # ── Step 5: persist user turn ─────────────────────────────────────────────
    images_str = ",".join(images_data) if images_data else None
    if display_text not in history_contents:
        chat_memory_service.save_message(
            db, current_user.username, req.conversation_id,
            "user", display_text, req.patient_id, images=images_str
        )

    _username        = current_user.username
    _conversation_id = req.conversation_id
    _patient_id      = req.patient_id
    collected: list[bytes] = []

    # ── Step 6: stream from Groq ──────────────────────────────────────────────
    def generate():
        try:
            stream = client.chat.completions.create(
                model=settings.GROQ_MODEL,
                messages=groq_messages,
                stream=True,
                max_tokens=1024,
                temperature=0.7,
            )
            for chunk in stream:
                delta = chunk.choices[0].delta.content
                if delta:
                    encoded = delta.encode("utf-8")
                    collected.append(encoded)
                    yield encoded
        except Exception as e:
            err = f"\n\n[Error: {str(e)}]".encode("utf-8")
            collected.append(err)
            yield err
        finally:
            full_reply = b"".join(collected).decode("utf-8", errors="replace")
            if full_reply:
                from ..database import SessionLocal
                _db = SessionLocal()
                try:
                    chat_memory_service.save_message(
                        _db, _username, _conversation_id,
                        "assistant", full_reply, _patient_id
                    )
                    if chat_memory_service.should_compress(_db, _username, _conversation_id):
                        try:
                            chat_memory_service.compress_history(
                                _db, _username, _conversation_id, client, settings.GROQ_MODEL
                            )
                        except Exception:
                            pass
                finally:
                    _db.close()

    return StreamingResponse(
        generate(),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


router = APIRouter(prefix="/api/chat", tags=["chat"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

# Vision model to use when images are present
VISION_MODEL = "llama-3.2-11b-vision-preview"

# ─── Auth dependency ──────────────────────────────────────────────────────────

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    token_data = auth_service.decode_token(token)
    if not token_data:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = auth_service.get_user_by_username(db, token_data.username)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


# ─── Groq client ─────────────────────────────────────────────────────────────

def get_groq_client():
    key = settings.GROQ_API_KEY
    if not key:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY not configured")
    try:
        from groq import Groq
        return Groq(api_key=key)
    except ImportError:
        raise HTTPException(status_code=503, detail="groq package not installed")


# ─── Schemas ─────────────────────────────────────────────────────────────────

class Message(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    conversation_id: str
    messages: List[Message]
    language: str = "en"
    patient_id: Optional[str] = None
    images: Optional[List[str]] = None  # base64 data URIs e.g. "data:image/jpeg;base64,..."


class ConversationsResponse(BaseModel):
    conversations: list


# ─── System prompt ───────────────────────────────────────────────────────────

BASE_SYSTEM = (
    "You are Amaha, a warm and knowledgeable personal health assistant, like a trusted doctor "
    "friend who explains things in plain, conversational language.\n\n"
    "Your personality:\n"
    "- Talk like a real person. Be warm and empathetic.\n"
    "- If someone is worried, acknowledge their concern before giving information.\n"
    "- Use natural language: say 'I would suggest...' not 'It is recommended that...'\n"
    "- Ask follow-up questions. Remember what the user told you earlier.\n"
    "- Keep responses focused and avoid unnecessary caveats.\n\n"
    "Your rules:\n"
    "- You are NOT a replacement for a real doctor. For serious symptoms, encourage seeing a professional.\n"
    "- Never diagnose. You can explain conditions and symptoms but never say 'you have X disease'.\n"
    "- If someone describes an emergency (chest pain + sweating + left arm pain, difficulty breathing, "
    "stroke symptoms), tell them to call emergency services IMMEDIATELY.\n"
    "- Always respond in the SAME LANGUAGE the user writes in. Telugu in -> Telugu out. Hindi in -> Hindi out.\n"
    "- Be natural in each language, not a stiff translation.\n\n"
    "When the user shares an image:\n"
    "- Look at it carefully and describe what you see.\n"
    "- If it shows a skin condition, wound, rash, or symptom — describe it clearly and suggest possible causes.\n"
    "- If it is a medical report, lab result, or prescription — read and explain the values in simple terms.\n"
    "- Always give actionable advice: home remedies, when to see a doctor, what to watch for.\n\n"
    "You cover: vitals monitoring, symptoms, nutrition, sleep, mental health, medications, fitness, wellness."
)


def build_system_prompt(
    memory_summary: str,
    cross_session_hint: str,
    patient_context: str,
    username: str,
) -> str:
    parts = [BASE_SYSTEM]
    parts.append(f"\nThe user's name (account) is: {username}.")
    if memory_summary:
        parts.append(
            "\n\n--- MEMORY (earlier in this conversation) ---\n"
            + memory_summary
            + "\n--- END MEMORY ---"
        )
    if cross_session_hint:
        parts.append(
            "\n\n--- WHAT THIS USER HAS TOLD YOU IN PAST SESSIONS ---\n"
            + cross_session_hint
            + "\n--- END PAST CONTEXT ---\n"
            "Use this to remember their name, conditions, concerns mentioned before."
        )
    if patient_context:
        parts.append(
            "\n\n--- CURRENT PATIENT HEALTH DATA ---\n"
            + patient_context
            + "\n--- END PATIENT DATA ---\n"
            "Reference these vitals when relevant."
        )
    return "\n".join(parts)


# ─── Build multimodal user message content ────────────────────────────────────

def build_vision_content(text: str, images: List[str]) -> list:
    """
    Build the content array for a vision-capable model message.
    Each image is passed as an image_url block with base64 data.
    """
    content = []
    for img in images:
        # img is already a full data URI: "data:image/jpeg;base64,..."
        # strip to just the base64 portion and detect mime type
        if img.startswith("data:"):
            # keep as-is — Groq accepts full data URIs in url field
            content.append({
                "type": "image_url",
                "image_url": {"url": img},
            })
        else:
            # treat as a plain URL
            content.append({
                "type": "image_url",
                "image_url": {"url": img},
            })
    if text:
        content.append({"type": "text", "text": text})
    else:
        content.append({"type": "text", "text": "Please analyse this image and provide health-related insights."})
    return content


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.post("/upload-image")
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Upload an image and return base64 encoded data URI for chat."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed")
    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 10MB)")
    b64 = base64.b64encode(contents).decode("utf-8")
    mime = file.content_type or "image/jpeg"
    return {
        "base64": f"data:{mime};base64,{b64}",
        "filename": file.filename,
        "size": len(contents),
    }


@router.get("/conversations", response_model=ConversationsResponse)
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    convs = chat_memory_service.get_conversations(db, current_user.username)
    return {"conversations": convs}


@router.delete("/conversations/{conversation_id}", status_code=204)
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    chat_memory_service.delete_conversation(db, current_user.username, conversation_id)


@router.get("/history/{conversation_id}")
def get_history(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    recent, summary = chat_memory_service.load_context(
        db, current_user.username, conversation_id
    )
    return {"messages": recent, "memory_summary": summary}


@router.post("/stream")
async def chat_stream(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    client = get_groq_client()

    new_user_msg = req.messages[-1].content if req.messages else ""
    images_data: List[str] = req.images or []

    if not new_user_msg.strip() and not images_data:
        raise HTTPException(status_code=400, detail="Empty message")

    # 1. Load DB history
    db_recent, memory_summary = chat_memory_service.load_context(
        db, current_user.username, req.conversation_id
    )

    # 2. Cross-session hint
    cross_hint = chat_memory_service.load_recent_across_sessions(
        db, current_user.username, limit=8
    )

    # 3. Patient vitals
    patient_ctx = ""
    if req.patient_id:
        patient_ctx = chat_memory_service.build_patient_context(db, req.patient_id)

    # 4. System prompt
    system_prompt = build_system_prompt(
        memory_summary, cross_hint, patient_ctx, current_user.username
    )

    # 5. Decide which model to use
    has_images = len(images_data) > 0
    model_to_use = VISION_MODEL if has_images else settings.GROQ_MODEL

    # 6. Build message history (text-only) for context
    history_contents = {m["content"] for m in db_recent}
    all_messages = list(db_recent)

    # The display text saved to DB (plain text so it shows in history)
    display_text = new_user_msg if new_user_msg.strip() else "[Image]"
    if display_text not in history_contents:
        all_messages.append({"role": "user", "content": display_text})

    # 7. Build Groq messages list
    groq_messages: list = [{"role": "system", "content": system_prompt}]

    # Add all previous text turns (up to 20)
    for m in all_messages[:-1][-19:]:
        groq_messages.append({"role": m["role"], "content": m["content"]})

    # Add the final user turn — with images if present
    if has_images:
        groq_messages.append({
            "role": "user",
            "content": build_vision_content(new_user_msg, images_data),
        })
    else:
        groq_messages.append({"role": "user", "content": new_user_msg})

    # 8. Save user turn to DB
    images_str = ",".join(images_data) if images_data else None
    chat_memory_service.save_message(
        db, current_user.username, req.conversation_id,
        "user", display_text, req.patient_id, images=images_str
    )

    _username        = current_user.username
    _conversation_id = req.conversation_id
    _patient_id      = req.patient_id

    collected: list[bytes] = []

    def generate():
        try:
            stream = client.chat.completions.create(
                model=model_to_use,
                messages=groq_messages,
                stream=True,
                max_tokens=1024,
                temperature=0.7,
            )
            for chunk in stream:
                delta = chunk.choices[0].delta.content
                if delta:
                    encoded = delta.encode("utf-8")
                    collected.append(encoded)
                    yield encoded
        except Exception as e:
            err = f"\n\n[Error: {str(e)}]".encode("utf-8")
            collected.append(err)
            yield err
        finally:
            full_reply = b"".join(collected).decode("utf-8", errors="replace")
            if full_reply:
                from ..database import SessionLocal
                _db = SessionLocal()
                try:
                    chat_memory_service.save_message(
                        _db, _username, _conversation_id,
                        "assistant", full_reply, _patient_id
                    )
                    if chat_memory_service.should_compress(
                        _db, _username, _conversation_id
                    ):
                        try:
                            chat_memory_service.compress_history(
                                _db, _username, _conversation_id,
                                client, settings.GROQ_MODEL
                            )
                        except Exception:
                            pass
                finally:
                    _db.close()

    return StreamingResponse(
        generate(),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


router = APIRouter(prefix="/api/chat", tags=["chat"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

# ─── Auth dependency ──────────────────────────────────────────────────────────

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    token_data = auth_service.decode_token(token)
    if not token_data:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = auth_service.get_user_by_username(db, token_data.username)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


# ─── Groq client ─────────────────────────────────────────────────────────────

def get_groq_client():
    key = settings.GROQ_API_KEY
    if not key:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY not configured")
    try:
        from groq import Groq
        return Groq(api_key=key)
    except ImportError:
        raise HTTPException(status_code=503, detail="groq package not installed")


# ─── Schemas ─────────────────────────────────────────────────────────────────

class Message(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    conversation_id: str
    messages: List[Message]        # the NEW user message (last item) only needed
    language: str = "en"
    patient_id: Optional[str] = None   # if user has a patient selected
    images: Optional[List[str]] = None  # base64-encoded images or URLs


class ConversationsResponse(BaseModel):
    conversations: list


# ─── System prompt ───────────────────────────────────────────────────────────

BASE_SYSTEM = (
    "You are Amaha, a warm and knowledgeable personal health assistant, like a trusted doctor "
    "friend who explains things in plain, conversational language.\n\n"
    "Your personality:\n"
    "- Talk like a real person. Be warm and empathetic.\n"
    "- If someone is worried, acknowledge their concern before giving information.\n"
    "- Use natural language: say 'I would suggest...' not 'It is recommended that...'\n"
    "- Ask follow-up questions. Remember what the user told you earlier.\n"
    "- Keep responses focused and avoid unnecessary caveats.\n\n"
    "Your rules:\n"
    "- You are NOT a replacement for a real doctor. For serious symptoms, encourage seeing a professional.\n"
    "- Never diagnose. You can explain conditions and symptoms but never say 'you have X disease'.\n"
    "- If someone describes an emergency (chest pain + sweating + left arm pain, difficulty breathing, "
    "stroke symptoms), tell them to call emergency services IMMEDIATELY.\n"
    "- Always respond in the SAME LANGUAGE the user writes in. Telugu in -> Telugu out. Hindi in -> Hindi out.\n"
    "- Be natural in each language, not a stiff translation.\n\n"
    "You cover: vitals monitoring, symptoms, nutrition, sleep, mental health, medications, fitness, wellness."
)


def build_system_prompt(
    memory_summary: str,
    cross_session_hint: str,
    patient_context: str,
    username: str,
) -> str:
    parts = [BASE_SYSTEM]

    parts.append(f"\nThe user's name (account) is: {username}.")

    if memory_summary:
        parts.append(
            "\n\n--- MEMORY (earlier in this conversation) ---\n"
            + memory_summary
            + "\n--- END MEMORY ---"
        )

    if cross_session_hint:
        parts.append(
            "\n\n--- WHAT THIS USER HAS TOLD YOU IN PAST SESSIONS ---\n"
            + cross_session_hint
            + "\n--- END PAST CONTEXT ---\n"
            "Use this to remember their name, conditions, concerns mentioned before."
        )

    if patient_context:
        parts.append(
            "\n\n--- CURRENT PATIENT HEALTH DATA ---\n"
            + patient_context
            + "\n--- END PATIENT DATA ---\n"
            "Reference these vitals when relevant."
        )

    return "\n".join(parts)


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.post("/upload-image")
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Upload an image and return base64 encoded data for chat."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed")
    
    # Read file and convert to base64
    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:  # 10MB limit
        raise HTTPException(status_code=400, detail="Image too large (max 10MB)")
    
    base64_image = base64.b64encode(contents).decode("utf-8")
    mime_type = file.content_type or "image/jpeg"
    
    return {
        "base64": f"data:{mime_type};base64,{base64_image}",
        "filename": file.filename,
        "size": len(contents),
    }


@router.get("/conversations", response_model=ConversationsResponse)
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    convs = chat_memory_service.get_conversations(db, current_user.username)
    return {"conversations": convs}


@router.delete("/conversations/{conversation_id}", status_code=204)
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    chat_memory_service.delete_conversation(db, current_user.username, conversation_id)


@router.get("/history/{conversation_id}")
def get_history(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    recent, summary = chat_memory_service.load_context(
        db, current_user.username, conversation_id
    )
    return {"messages": recent, "memory_summary": summary}


@router.post("/stream")
async def chat_stream(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Stream a Groq response while persisting the full conversation to the DB.
    The model always has:
      - RNN-compressed summary of earlier turns in this conversation
      - cross-session memory hint from past chats
      - optional patient vitals injected into the system prompt
    """
    client = get_groq_client()

    # Pull the new user message (last in the list sent by client)
    new_user_msg = req.messages[-1].content if req.messages else ""
    if not new_user_msg.strip() and not req.images:
        raise HTTPException(status_code=400, detail="Empty message")

    # Handle images - store references and prepare for vision model
    images_data = req.images if req.images else []
    image_analysis = ""
    
    # If images are provided, analyze them
    if images_data:
        # For now, just note that images are attached
        # In production, you'd use Groq's vision model or another service
        image_count = len(images_data)
        image_analysis = f"\n\n[User attached {image_count} image(s) to this message]"
        new_user_msg = new_user_msg + image_analysis if new_user_msg else f"[Image attachment - please analyze]"

    # 1. Load DB history for this conversation
    db_recent, memory_summary = chat_memory_service.load_context(
        db, current_user.username, req.conversation_id
    )

    # 2. Cross-session hint (what user said in other past chats)
    cross_hint = chat_memory_service.load_recent_across_sessions(
        db, current_user.username, limit=8
    )

    # 3. Patient vitals context
    patient_ctx = ""
    if req.patient_id:
        patient_ctx = chat_memory_service.build_patient_context(db, req.patient_id)

    # 4. Build full prompt
    system_prompt = build_system_prompt(
        memory_summary, cross_hint, patient_ctx, current_user.username
    )

    # 5. Merge DB history + new message (avoid duplicating if already saved)
    history_contents = {m["content"] for m in db_recent}
    all_messages = list(db_recent)
    if new_user_msg not in history_contents:
        all_messages.append({"role": "user", "content": new_user_msg})

    # 6. Build Groq messages list
    groq_messages = [{"role": "system", "content": system_prompt}]
    for m in all_messages[-20:]:      # hard cap to stay within token limits
        groq_messages.append({"role": m["role"], "content": m["content"]})

    # 7. Save user turn to DB now (before streaming so it's always persisted)
    images_str = ",".join(images_data) if images_data else None
    chat_memory_service.save_message(
        db, current_user.username, req.conversation_id,
        "user", new_user_msg, req.patient_id, images=images_str
    )

    # Capture primitive values now — the generator runs after the request
    # context ends and current_user / db may be detached by then.
    _username       = current_user.username
    _conversation_id = req.conversation_id
    _patient_id     = req.patient_id

    # 8. Stream and collect the full assistant response
    collected: list[bytes] = []

    def generate():
        try:
            stream = client.chat.completions.create(
                model=settings.GROQ_MODEL,
                messages=groq_messages,
                stream=True,
                max_tokens=1024,
                temperature=0.7,
                extra_body={"reasoning_effort": "none"},
            )
            for chunk in stream:
                delta = chunk.choices[0].delta.content
                if delta:
                    encoded = delta.encode("utf-8")
                    collected.append(encoded)
                    yield encoded
        except Exception as e:
            err = f"\n\n[Error: {str(e)}]".encode("utf-8")
            collected.append(err)
            yield err
        finally:
            # 9. Persist assistant reply after stream finishes
            full_reply = b"".join(collected).decode("utf-8", errors="replace")
            if full_reply:
                # Open a fresh DB session — the request session is closed
                from ..database import SessionLocal
                _db = SessionLocal()
                try:
                    chat_memory_service.save_message(
                        _db, _username, _conversation_id,
                        "assistant", full_reply, _patient_id
                    )
                    # 10. RNN compression if history is long
                    if chat_memory_service.should_compress(
                        _db, _username, _conversation_id
                    ):
                        try:
                            chat_memory_service.compress_history(
                                _db, _username, _conversation_id,
                                client, settings.GROQ_MODEL
                            )
                        except Exception:
                            pass
                finally:
                    _db.close()

    return StreamingResponse(
        generate(),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
