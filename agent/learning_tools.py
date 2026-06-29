"""
Learning Tools — Flashcards, Quiz, Streak, Essay Feedback, Exam Planner.
All powered by LLM + existing RAG pipeline.
"""
from __future__ import annotations

import json
import re
from datetime import date, timedelta

from db import get_db
from llm.backend import get_llm_backend


# ── Flashcard Generator ───────────────────────────────────────────────────────

async def generate_flashcards(
    user_id: str,
    content: str,
    topic: str = "general",
    count: int = 10,
    doc_id: str | None = None,
) -> list[dict]:
    """Generate Q&A flashcards from content using LLM."""
    backend = get_llm_backend()
    prompt = f"""Generate exactly {count} flashcard question-answer pairs from the following content.
Return ONLY a JSON array, no other text:
[
  {{"question": "...", "answer": "..."}},
  ...
]

Content:
{content[:4000]}"""

    resp = await backend.generate([
        {"role": "system", "content": "You generate educational flashcards. Return only valid JSON arrays."},
        {"role": "user", "content": prompt},
    ], max_tokens=2000)

    try:
        match = re.search(r'\[.*\]', resp.text, re.DOTALL)
        cards = json.loads(match.group()) if match else []
    except Exception:
        cards = []

    # Save to DB
    if cards:
        pool = await get_db()
        async with pool.acquire() as conn:
            await conn.executemany(
                "insert into flashcards (user_id, doc_id, question, answer, topic) values ($1,$2,$3,$4,$5)",
                [(user_id, doc_id, c["question"], c["answer"], topic) for c in cards if "question" in c]
            )

    return cards


async def get_flashcards(user_id: str, limit: int = 20) -> list[dict]:
    pool = await get_db()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "select id, question, answer, topic, created_at from flashcards where user_id=$1 order by created_at desc limit $2",
            user_id, limit
        )
    return [dict(r) for r in rows]


# ── Quiz Generator ────────────────────────────────────────────────────────────

async def generate_quiz(
    content: str,
    topic: str = "general",
    count: int = 5,
) -> list[dict]:
    """Generate MCQ quiz questions from content."""
    backend = get_llm_backend()
    prompt = f"""Generate exactly {count} multiple choice questions from this content.
Return ONLY a JSON array:
[
  {{
    "question": "...",
    "options": {{"A": "...", "B": "...", "C": "...", "D": "..."}},
    "correct": "A",
    "explanation": "..."
  }}
]

Content:
{content[:3000]}"""

    resp = await backend.generate([
        {"role": "system", "content": "You generate MCQ quiz questions. Return only valid JSON arrays."},
        {"role": "user", "content": prompt},
    ], max_tokens=2000)

    try:
        match = re.search(r'\[.*\]', resp.text, re.DOTALL)
        return json.loads(match.group()) if match else []
    except Exception:
        return []


async def save_quiz_result(
    user_id: str,
    topic: str,
    score: int,
    total: int,
    wrong_answers: list[dict],
) -> dict:
    """Save quiz result and identify weak spots."""
    backend = get_llm_backend()

    weak_spots = []
    if wrong_answers:
        try:
            prompt = f"Identify the key concept the student is missing based on these wrong answers:\n{json.dumps(wrong_answers[:3])}\nReturn a 1-sentence diagnosis."
            resp = await backend.generate([{"role": "user", "content": prompt}], max_tokens=100)
            weak_spots = [resp.text.strip()]
        except Exception:
            pass

    pool = await get_db()
    async with pool.acquire() as conn:
        await conn.execute(
            "insert into quiz_results (user_id, topic, score, total, weak_spots) values ($1,$2,$3,$4,$5::jsonb)",
            user_id, topic, score, total, json.dumps(weak_spots)
        )

    return {
        "score": score,
        "total": total,
        "percentage": round((score / total) * 100) if total else 0,
        "weak_spots": weak_spots,
        "passed": score >= total * 0.6,
    }


# ── Essay Feedback ────────────────────────────────────────────────────────────

async def get_essay_feedback(essay: str, citation_style: str = "APA") -> dict:
    """Give structured feedback on an essay without rewriting it."""
    backend = get_llm_backend()
    prompt = f"""You are a writing coach. Give feedback ONLY — never rewrite.
Analyze this essay and return JSON:
{{
  "thesis_score": 8,
  "argument_score": 7,
  "clarity_score": 9,
  "overall_score": 8,
  "strengths": ["..."],
  "weaknesses": ["..."],
  "suggestions": ["..."],
  "summary": "One sentence overall assessment"
}}

Essay:
{essay[:3000]}"""

    resp = await backend.generate([
        {"role": "system", "content": "You are a writing coach. Return only valid JSON feedback."},
        {"role": "user", "content": prompt},
    ], max_tokens=800)

    try:
        match = re.search(r'\{.*\}', resp.text, re.DOTALL)
        return json.loads(match.group()) if match else {"error": "Could not parse feedback"}
    except Exception:
        return {"error": "Feedback generation failed"}


# ── Exam Planner ──────────────────────────────────────────────────────────────

async def generate_exam_plan(
    topic: str,
    exam_date: str,
    chapters: list[str],
    hours_per_day: int = 3,
) -> dict:
    """Generate a day-by-day study plan for an upcoming exam."""
    backend = get_llm_backend()
    prompt = f"""Create a study plan for an exam.
Topic: {topic}
Exam date: {exam_date}
Chapters/topics: {', '.join(chapters)}
Available hours per day: {hours_per_day}

Return JSON:
{{
  "days": [
    {{
      "date": "YYYY-MM-DD",
      "focus": "Chapter name",
      "tasks": ["task1", "task2"],
      "hours": 3
    }}
  ],
  "tips": ["tip1", "tip2"]
}}"""

    resp = await backend.generate([
        {"role": "user", "content": prompt},
    ], max_tokens=1000)

    try:
        match = re.search(r'\{.*\}', resp.text, re.DOTALL)
        return json.loads(match.group()) if match else {}
    except Exception:
        return {}


# ── Learning Streak ───────────────────────────────────────────────────────────

async def update_streak(user_id: str) -> dict:
    """Update daily learning streak for user."""
    pool = await get_db()
    today = date.today()

    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select * from learning_streaks where user_id=$1", user_id
        )

        if row is None:
            await conn.execute(
                """insert into learning_streaks (user_id, current_streak, longest_streak, last_active, total_sessions)
                   values ($1, 1, 1, $2, 1)""",
                user_id, today
            )
            return {"current_streak": 1, "longest_streak": 1, "total_sessions": 1}

        last = row["last_active"]
        current = row["current_streak"]
        longest = row["longest_streak"]
        total = row["total_sessions"] + 1

        if last == today:
            # Already active today
            new_streak = current
        elif last == today - timedelta(days=1):
            # Consecutive day
            new_streak = current + 1
        else:
            # Streak broken
            new_streak = 1

        new_longest = max(longest, new_streak)

        await conn.execute(
            """update learning_streaks
               set current_streak=$1, longest_streak=$2, last_active=$3, total_sessions=$4, updated_at=now()
               where user_id=$5""",
            new_streak, new_longest, today, total, user_id
        )

        return {
            "current_streak": new_streak,
            "longest_streak": new_longest,
            "total_sessions": total,
            "is_new_day": last != today,
        }


async def get_streak(user_id: str) -> dict:
    pool = await get_db()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select * from learning_streaks where user_id=$1", user_id
        )
    if not row:
        return {"current_streak": 0, "longest_streak": 0, "total_sessions": 0}
    return dict(row)
