"""
FastAPI route definitions.

Endpoints:
  POST /auth/token          — issue JWT (dev/demo: accepts any user_id)
  POST /chat                — main chat endpoint (text/audio/image)
  POST /documents/ingest    — upload and index a document for RAG
  POST /feedback            — thumbs up/down on a response
  GET  /sessions/{id}/history — retrieve conversation history
  GET  /health              — liveness probe
"""
from __future__ import annotations

import base64
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

from api.auth import get_current_user
from api.rate_limit import check_rate_limit
from api.cache import get_cached, set_cached
from agent.graph import run_agent
from input.emotion_detector import detect
from input.llava_adapter import VisionError, describe
from input.whisper_adapter import TranscriptionError, transcribe
from memory.manager import MemoryManager
from memory.rag import ingest_document
from models import EmotionSignal, EnrichedResponse, InputContext, RawInput
from persona.preference_learner import update_preferences

router = APIRouter()
_memory = MemoryManager()


# ── Auth: who am I ────────────────────────────────────────────────────────────

@router.get("/me")
async def me(user_id: str = Depends(get_current_user)):
    """Return the current authenticated user's ID."""
    return {"user_id": user_id}


@router.post("/debug/token")
async def debug_token(request: dict):
    """Temporary: decode token without verification to inspect claims."""
    import jose.jwt as j
    token = request.get("token", "")
    try:
        unverified = j.get_unverified_claims(token)
        header = j.get_unverified_header(token)
        return {"claims": unverified, "header": header}
    except Exception as e:
        return {"error": str(e)}


# ── Health ────────────────────────────────────────────────────────────────────

@router.get("/skills")
async def get_skills():
    """Return all available agent skills."""
    from agent.skills import list_skills
    return {"skills": list_skills()}


@router.get("/health")
async def health():
    return {"status": "ok"}


# ── Chat ──────────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    session_id: str
    text: str | None = None
    audio_b64: str | None = None
    images_b64: list[str] = []
    privacy_mode: bool = False
    learning_mode: bool = False
    persona: str | None = None
    document_text: str | None = None
    detail_level: str = "normal"
    learning_level: str | None = None
    learning_domain: str | None = None
    custom_instructions: str | None = None
    language: str = "English"


@router.post("/chat", response_model=EnrichedResponse)
async def chat(
    body: ChatRequest,
    user_id: str = Depends(get_current_user),
):
    await check_rate_limit(user_id)

    modalities: list[str] = []
    text_parts: list[str] = []

    # Text
    if body.text:
        text_parts.append(body.text)
        modalities.append("text")

    # Audio → Whisper
    if body.audio_b64:
        try:
            audio_bytes = base64.b64decode(body.audio_b64 + "==")  # pad for safety
            transcript = await transcribe(audio_bytes)
            text_parts.append(transcript)
            modalities.append("audio")
        except TranscriptionError as e:
            raise HTTPException(status_code=422, detail=f"Audio transcription failed: {e}")

    # Images → LLaVA
    for img_b64 in body.images_b64:
        try:
            img_bytes = base64.b64decode(img_b64)
            description = await describe(img_bytes)
            text_parts.append(f"[Image description: {description}]")
            modalities.append("image")
        except VisionError as e:
            raise HTTPException(status_code=422, detail=f"Image processing failed: {e}")

    if not text_parts:
        raise HTTPException(status_code=400, detail="No input provided")

    normalized_text = " ".join(text_parts)

    # Check cache for identical query (skip for privacy mode)
    if not body.privacy_mode and normalized_text:
        cached = get_cached(user_id, normalized_text, body.persona, body.language)
        if cached:
            return cached

    # Emotion detection
    emotion: EmotionSignal = await detect(normalized_text)

    input_ctx = InputContext(
        session_id=body.session_id,
        user_id=user_id,
        normalized_text=normalized_text,
        emotion=emotion,
        modalities=modalities,
    )

    response = await run_agent(
        input_ctx=input_ctx,
        privacy_mode=body.privacy_mode,
        learning_mode=body.learning_mode,
        persona=body.persona,
        document_text=body.document_text,
        detail_level=body.detail_level,
        learning_level=body.learning_level,
        learning_domain=body.learning_domain,
        custom_instructions=body.custom_instructions,
        language=body.language,
    )

    # Track token usage
    try:
        from db import get_db
        pool = await get_db()
        async with pool.acquire() as conn:
            await conn.execute(
                """insert into token_usage (user_id, tokens, created_at)
                   values ($1, $2, now())""",
                user_id, len(response.response_text.split()) * 2  # rough estimate
            )
    except Exception:
        pass

    # Cache the response for identical future queries
    if not body.privacy_mode:
        set_cached(user_id, normalized_text, body.persona, body.language, response.model_dump())

    return response


# ── Streaming Chat ────────────────────────────────────────────────────────────

@router.post("/chat/stream")
async def chat_stream(
    body: ChatRequest,
    user_id: str = Depends(get_current_user),
):
    """SSE streaming endpoint — yields tokens as they arrive from the LLM."""
    import json
    from sse_starlette.sse import EventSourceResponse

    await check_rate_limit(user_id)

    async def generate():
        modalities, text_parts = [], []
        if body.text:
            text_parts.append(body.text); modalities.append("text")

        if not text_parts:
            yield {"data": json.dumps({"error": "No input provided"})}
            return

        normalized_text = " ".join(text_parts)
        emotion = await detect(normalized_text)
        input_ctx = InputContext(
            session_id=body.session_id, user_id=user_id,
            normalized_text=normalized_text, emotion=emotion, modalities=modalities,
        )

        # Build prompt same as non-streaming
        from llm.prompt_builder import build_system_prompt
        from memory.manager import MemoryManager
        from persona.archetype import match_archetype
        from persona.zpd import get_zpd_level
        from persona.preference_learner import get_preferences
        from memory.lesson_buffer import get_recent_lessons
        from agent.cognitive_load import detect_cognitive_load
        import asyncio, uuid

        mm = MemoryManager()
        try:
            archetype, zpd_level, preferences, memory_ctx, lessons = await asyncio.gather(
                match_archetype(user_id, normalized_text),
                get_zpd_level(user_id),
                get_preferences(user_id),
                mm.retrieve(body.session_id, user_id, normalized_text),
                get_recent_lessons(user_id, limit=5),
            )
        except Exception as db_err:
            import logging
            logging.getLogger(__name__).warning("DB unavailable, using defaults: %s", db_err)
            from memory.manager import MemoryContext
            archetype = body.persona or "explorer"
            zpd_level = "intermediate"
            from models import UserPreferenceProfile
            preferences = UserPreferenceProfile()
            memory_ctx = MemoryContext(working_memory=[], rag_chunks=[], graph_nodes=[])
            lessons = []

        system_prompt = build_system_prompt(
            archetype=body.persona or archetype,
            zpd_level=zpd_level,
            preferences=preferences,
            memory=memory_ctx,
            lessons=[l.lesson_text for l in lessons],
            emotion=emotion,
            privacy_mode=body.privacy_mode,
            document_text=body.document_text,
            detail_level=body.detail_level,
            learning_level=body.learning_level,
            learning_domain=body.learning_domain,
            custom_instructions=body.custom_instructions,
            language=body.language,
        )

        messages = [{"role": "system", "content": system_prompt}]
        for turn in memory_ctx.working_memory:
            messages.append({"role": turn["role"], "content": turn["content"]})
        messages.append({"role": "user", "content": normalized_text})

        # Stream from LLM
        from llm.backend import get_llm_backend
        backend = get_llm_backend()
        full_text = ""

        try:
            # Try streaming if backend supports it
            from openai import AsyncOpenAI
            if hasattr(backend, '_client') and isinstance(backend._client, AsyncOpenAI):
                stream = await backend._client.chat.completions.create(
                    model=getattr(backend, '_model', 'llama-3.3-70b-versatile'),
                    messages=messages,
                    max_tokens=2048,
                    stream=True,
                )
                async for chunk in stream:
                    delta = chunk.choices[0].delta.content or ""
                    if delta:
                        full_text += delta
                        yield {"data": json.dumps({"token": delta})}
            else:
                # Fallback: non-streaming
                resp = await backend.generate(messages)
                full_text = resp.text
                # Simulate streaming word by word
                for word in full_text.split(" "):
                    yield {"data": json.dumps({"token": word + " "})}
                    await asyncio.sleep(0.02)
        except Exception as e:
            yield {"data": json.dumps({"error": str(e)})}
            return

        # Save to working memory
        await asyncio.gather(
            mm.store_turn(body.session_id, "user", normalized_text),
            mm.store_turn(body.session_id, "assistant", full_text),
        )

        # Send final metadata
        turn_id = str(uuid.uuid4())
        yield {"data": json.dumps({"done": True, "turn_id": turn_id})}

    return EventSourceResponse(generate())


# ── Document Ingestion ────────────────────────────────────────────────────────

@router.post("/documents/ingest")
async def ingest_doc(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user),
):
    """Ingest a text or PDF document into the user's RAG store."""
    await check_rate_limit(user_id)

    content = await file.read()
    doc_id = str(uuid.uuid4())
    page_count = None

    # 50MB file size limit
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large. Maximum size is 50MB.")

    if file.content_type == "application/pdf" or (file.filename or "").endswith(".pdf"):
        try:
            import io
            text = ""
            page_count = 0

            # Method 1: PyMuPDF — best for text-based PDFs
            try:
                import fitz
                doc = fitz.open(stream=content, filetype="pdf")
                page_count = len(doc)
                pages_text = []
                for i, page in enumerate(doc):
                    # Extract text with layout preservation
                    blocks = page.get_text("blocks")
                    page_text = "\n".join(b[4] for b in sorted(blocks, key=lambda b: (b[1], b[0])) if b[4].strip())
                    if page_text.strip():
                        pages_text.append(f"[Page {i+1}]\n{page_text.strip()}")
                doc.close()
                text = "\n\n".join(pages_text)
            except Exception as e:
                import logging; logging.getLogger(__name__).warning(f"PyMuPDF: {e}")

            # Method 2: pdfplumber — better for tables and structured content
            if not text.strip():
                try:
                    import pdfplumber
                    with pdfplumber.open(io.BytesIO(content)) as pdf:
                        page_count = len(pdf.pages)
                        pages_text = []
                        for i, page in enumerate(pdf.pages):
                            # Extract text + tables
                            page_text = page.extract_text(x_tolerance=3, y_tolerance=3) or ""
                            tables = page.extract_tables()
                            table_text = ""
                            for table in tables:
                                for row in table:
                                    table_text += " | ".join(str(c or "") for c in row) + "\n"
                            combined = (page_text + "\n" + table_text).strip()
                            if combined:
                                pages_text.append(f"[Page {i+1}]\n{combined}")
                        text = "\n\n".join(pages_text)
                except Exception as e:
                    import logging; logging.getLogger(__name__).warning(f"pdfplumber: {e}")

            # Method 3: pdfminer — handles encoding issues
            if not text.strip():
                try:
                    from pdfminer.high_level import extract_text as pdfminer_extract
                    from pdfminer.layout import LAParams
                    text = pdfminer_extract(
                        io.BytesIO(content),
                        laparams=LAParams(line_margin=0.5, word_margin=0.1)
                    )
                    page_count = page_count or 1
                except Exception as e:
                    import logging; logging.getLogger(__name__).warning(f"pdfminer: {e}")

            # Method 4: pypdf with aggressive extraction
            if not text.strip():
                try:
                    from pypdf import PdfReader
                    reader = PdfReader(io.BytesIO(content))
                    page_count = len(reader.pages)
                    pages_text = []
                    for i, page in enumerate(reader.pages):
                        # Try multiple extraction modes
                        page_text = page.extract_text(extraction_mode="layout") or ""
                        if not page_text.strip():
                            page_text = page.extract_text() or ""
                        if page_text.strip():
                            pages_text.append(f"[Page {i+1}]\n{page_text}")
                    text = "\n\n".join(pages_text)
                except Exception as e:
                    import logging; logging.getLogger(__name__).warning(f"pypdf: {e}")

            if not text.strip():
                raise HTTPException(
                    status_code=422,
                    detail=(
                        "This PDF appears to be scanned (image-based) with no text layer. "
                        "To use it: open the PDF → Ctrl+A → Ctrl+C → paste directly into chat."
                    )
                )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"PDF parsing failed: {e}")
    else:
        try:
            text = content.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(status_code=422, detail="File must be UTF-8 text or PDF")

    chunks_stored = await ingest_document(user_id=user_id, text=text, doc_id=doc_id)
    return {
        "doc_id": doc_id,
        "chunks_stored": chunks_stored,
        "filename": file.filename,
        "pages": page_count,
        "char_count": len(text),
        "full_text": text[:50000],  # return full text to frontend (cap at 50K chars)
    }


# ── Feedback ──────────────────────────────────────────────────────────────────

class FeedbackRequest(BaseModel):
    turn_id: str
    positive: bool
    topics: list[str] = []


@router.post("/feedback")
async def submit_feedback(
    body: FeedbackRequest,
    user_id: str = Depends(get_current_user),
):
    """Record thumbs-up/down feedback and update preference profile."""
    await update_preferences(
        user_id=user_id,
        message="",
        topics=body.topics,
        feedback_positive=body.positive,
    )
    return {"status": "recorded"}


# ── Session History ───────────────────────────────────────────────────────────

@router.get("/sessions/{session_id}/history")
async def get_history(
    session_id: str,
    user_id: str = Depends(get_current_user),
):
    """Return the working memory turns for a session."""
    from memory.working import get_turns
    turns = await get_turns(session_id)
    return {"session_id": session_id, "turns": turns}


@router.get("/debug/rag")
async def debug_rag(user_id: str = Depends(get_current_user)):
    """Check what RAG chunks are stored for this user."""
    from db import get_db
    pool = await get_db()
    async with pool.acquire() as conn:
        count = await conn.fetchval(
            "select count(*) from rag_chunks where user_id=$1", user_id
        )
        sample = await conn.fetch(
            "select id, doc_id, chunk_index, left(content, 100) as preview from rag_chunks where user_id=$1 limit 5",
            user_id
        )
    return {
        "total_chunks": count,
        "samples": [dict(r) for r in sample]
    }


@router.get("/goals")
async def get_goals(user_id: str = Depends(get_current_user)):
    """Return active goals for the current user."""
    from agent.goals import get_active_goals
    goals = await get_active_goals(user_id)
    return {"goals": goals}


@router.delete("/sessions/{session_id}")
async def clear_session(
    session_id: str,
    user_id: str = Depends(get_current_user),
):
    """Clear working memory for a session."""
    from db import get_db
    import json
    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            "update working_memory set turns = '[]'::jsonb where session_id = $1",
            session_id,
        )
    return {"status": "cleared"}


@router.patch("/sessions/{session_id}/title")
async def rename_session(
    session_id: str,
    body: dict,
    user_id: str = Depends(get_current_user),
):
    """Rename a session — title stored in localStorage, this confirms the op."""
    return {"status": "ok", "session_id": session_id, "title": body.get("title", "")}


# ── Cloud Sessions Sync ───────────────────────────────────────────────────────

@router.get("/cloud/sessions")
async def get_cloud_sessions(user_id: str = Depends(get_current_user)):
    """Return all cloud-saved session titles for this user."""
    from db import get_db
    pool = await get_db()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "select session_id, title, created_at from cloud_sessions where user_id=$1 order by created_at desc limit 100",
            user_id
        )
    return {"sessions": [{"id": r["session_id"], "title": r["title"], "createdAt": r["created_at"].isoformat()} for r in rows]}


@router.post("/cloud/sessions")
async def save_cloud_session(body: dict, user_id: str = Depends(get_current_user)):
    """Save or update a session title in the cloud."""
    from db import get_db
    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            """insert into cloud_sessions (session_id, user_id, title)
               values ($1,$2,$3)
               on conflict (session_id, user_id) do update set title=$3""",
            body.get("session_id"), user_id, body.get("title", "New conversation")
        )
    return {"status": "saved"}


@router.delete("/cloud/sessions/{session_id}")
async def delete_cloud_session(session_id: str, user_id: str = Depends(get_current_user)):
    """Delete a cloud session."""
    from db import get_db
    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            "delete from cloud_sessions where session_id=$1 and user_id=$2",
            session_id, user_id
        )
    return {"status": "deleted"}


# ── Token Usage ───────────────────────────────────────────────────────────────

@router.get("/usage")
async def get_usage(user_id: str = Depends(get_current_user)):
    """Return today's token usage for the current user."""
    from db import get_db
    pool = await get_db()
    async with pool.acquire() as conn:
        today_tokens = await conn.fetchval(
            """select coalesce(sum(tokens), 0) from token_usage
               where user_id=$1 and created_at > now() - interval '24 hours'""",
            user_id
        )
        total_tokens = await conn.fetchval(
            "select coalesce(sum(tokens), 0) from token_usage where user_id=$1",
            user_id
        )
    return {"today": int(today_tokens), "total": int(total_tokens)}


# ── Proactive suggestions ─────────────────────────────────────────────────────

@router.get("/proactive/{session_id}")
async def get_proactive(session_id: str, user_id: str = Depends(get_current_user)):
    """Check if AI has a proactive suggestion for this session."""
    from memory.working import get_turns
    from agent.proactive import check_proactive_suggestion
    turns = await get_turns(session_id)
    if len(turns) < 3:
        return {"suggestion": None}
    suggestion = await check_proactive_suggestion(turns, user_id)
    return {"suggestion": suggestion}


# ── Admin ─────────────────────────────────────────────────────────────────────

@router.get("/admin/run-decay")
async def run_decay_now(user_id: str = Depends(get_current_user)):
    """Manually trigger the Ebbinghaus decay pass."""
    from memory.decay import run_decay_pass
    count = await run_decay_pass()
    return {"updated": count, "message": f"Decay applied to {count} memory nodes"}


@router.get("/admin/stats")
async def get_stats(user_id: str = Depends(get_current_user)):
    """Return analytics data for the admin dashboard."""
    from db import get_db
    pool = await get_db()
    async with pool.acquire() as conn:
        total_sessions = await conn.fetchval(
            "select count(*) from working_memory where session_id like $1",
            f"%"
        )
        total_chunks = await conn.fetchval(
            "select count(*) from rag_chunks where user_id=$1", user_id
        )
        total_lessons = await conn.fetchval(
            "select count(*) from lesson_buffer where user_id=$1", user_id
        )
        total_goals = await conn.fetchval(
            "select count(*) from goals where user_id=$1", user_id
        )
        usage_today = await conn.fetchval(
            """select coalesce(sum(tokens),0) from token_usage
               where user_id=$1 and created_at > now() - interval '24 hours'""",
            user_id
        )
    return {
        "total_sessions": total_sessions,
        "rag_chunks": total_chunks,
        "lessons": total_lessons,
        "goals": total_goals,
        "tokens_today": int(usage_today),
    }


@router.get("/skills")
async def get_skills():
    """Return all available agent skills."""
    from agent.skills import list_skills
    return {"skills": list_skills()}


@router.get("/admin/cache-stats")
async def get_cache_stats(user_id: str = Depends(get_current_user)):
    from api.cache import cache_stats
    return cache_stats()


@router.delete("/admin/clear-cache")
async def clear_cache_endpoint(user_id: str = Depends(get_current_user)):
    from api.cache import clear_cache
    count = clear_cache()
    return {"cleared": count}


# ── Learning Tools ────────────────────────────────────────────────────────────

class FlashcardRequest(BaseModel):
    content: str
    topic: str = "general"
    count: int = 10
    doc_id: str | None = None


@router.post("/flashcards/generate")
async def generate_flashcards_endpoint(
    body: FlashcardRequest,
    user_id: str = Depends(get_current_user),
):
    from agent.learning_tools import generate_flashcards
    cards = await generate_flashcards(user_id, body.content, body.topic, body.count, body.doc_id)
    return {"flashcards": cards, "count": len(cards)}


@router.get("/flashcards")
async def get_flashcards_endpoint(user_id: str = Depends(get_current_user)):
    from agent.learning_tools import get_flashcards
    cards = await get_flashcards(user_id)
    return {"flashcards": cards}


class QuizRequest(BaseModel):
    content: str
    topic: str = "general"
    count: int = 5


@router.post("/quiz/generate")
async def generate_quiz_endpoint(body: QuizRequest, user_id: str = Depends(get_current_user)):
    from agent.learning_tools import generate_quiz
    questions = await generate_quiz(body.content, body.topic, body.count)
    return {"questions": questions, "topic": body.topic}


class QuizResultRequest(BaseModel):
    topic: str
    score: int
    total: int
    wrong_answers: list[dict] = []


@router.post("/quiz/result")
async def save_quiz_result_endpoint(body: QuizResultRequest, user_id: str = Depends(get_current_user)):
    from agent.learning_tools import save_quiz_result
    result = await save_quiz_result(user_id, body.topic, body.score, body.total, body.wrong_answers)
    return result


class EssayRequest(BaseModel):
    essay: str
    citation_style: str = "APA"


@router.post("/essay/feedback")
async def essay_feedback_endpoint(body: EssayRequest, user_id: str = Depends(get_current_user)):
    from agent.learning_tools import get_essay_feedback
    feedback = await get_essay_feedback(body.essay, body.citation_style)
    return feedback


class ExamPlanRequest(BaseModel):
    topic: str
    exam_date: str
    chapters: list[str]
    hours_per_day: int = 3


@router.post("/exam/plan")
async def exam_plan_endpoint(body: ExamPlanRequest, user_id: str = Depends(get_current_user)):
    from agent.learning_tools import generate_exam_plan
    plan = await generate_exam_plan(body.topic, body.exam_date, body.chapters, body.hours_per_day)
    return plan


@router.get("/streak")
async def get_streak_endpoint(user_id: str = Depends(get_current_user)):
    from agent.learning_tools import get_streak, update_streak
    streak = await update_streak(user_id)
    return streak


@router.get("/progress")
async def get_progress_endpoint(user_id: str = Depends(get_current_user)):
    from agent.learning_tools import get_streak
    from db import get_db
    streak = await get_streak(user_id)
    pool = await get_db()
    async with pool.acquire() as conn:
        flashcard_count = await conn.fetchval(
            "select count(*) from flashcards where user_id=$1", user_id
        )
        quiz_avg = await conn.fetchval(
            "select avg(score::float/nullif(total,0)*100) from quiz_results where user_id=$1", user_id
        )
        recent_quizzes = await conn.fetch(
            "select topic, score, total, created_at from quiz_results where user_id=$1 order by created_at desc limit 5",
            user_id
        )
    return {
        "streak": streak,
        "flashcards_created": int(flashcard_count or 0),
        "quiz_average": round(float(quiz_avg or 0), 1),
        "recent_quizzes": [dict(r) for r in recent_quizzes],
    }
