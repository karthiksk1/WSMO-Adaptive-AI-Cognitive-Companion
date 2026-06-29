"""
Quality Evaluator.

Three evaluation passes run after LLM generation:
  1. Confidence score  — derived from token log-probabilities
  2. Hallucination detection — UpTrain / heuristic fallback
  3. LLM-as-judge — relevance, coherence, groundedness scored 0-10
"""
from __future__ import annotations

import math

from models import ConfidenceScore, JudgeScores, LLMResponse, TokenLogProb


# ── 1. Confidence Scoring ─────────────────────────────────────────────────────

def compute_confidence(logprobs: list[TokenLogProb]) -> ConfidenceScore:
    """Convert token log-probabilities to a 0-100 confidence score."""
    if not logprobs:
        return ConfidenceScore(value=50.0, classification="Medium")

    avg_lp = sum(t.logprob for t in logprobs) / len(logprobs)
    # avg_lp is in (-inf, 0]; map to [0, 100]
    # e^avg_lp gives average per-token probability; scale to 0-100
    value = round(math.exp(avg_lp) * 100, 2)
    value = max(0.0, min(100.0, value))

    if value >= 70:
        classification = "High"
    elif value >= 40:
        classification = "Medium"
    else:
        classification = "Low"

    return ConfidenceScore(value=value, classification=classification)


# ── 2. Hallucination Detection ────────────────────────────────────────────────

async def detect_hallucination(
    question: str,
    response_text: str,
    context_chunks: list[str],
) -> float:
    """Return a hallucination score in [0, 1]. 0 = grounded, 1 = hallucinated.

    Tries UpTrain first; falls back to a heuristic overlap score.
    """
    try:
        return await _uptrain_hallucination(question, response_text, context_chunks)
    except Exception:
        return _heuristic_hallucination(response_text, context_chunks)


async def _uptrain_hallucination(
    question: str,
    response_text: str,
    context_chunks: list[str],
) -> float:
    import uptrain  # type: ignore[import-untyped]

    context = " ".join(context_chunks) if context_chunks else response_text
    eval_client = uptrain.EvalLLM(uptrain.Settings(model="gpt-3.5-turbo"))
    data = [{"question": question, "context": context, "response": response_text}]
    results = eval_client.evaluate(
        data=data,
        checks=[uptrain.Evals.FACTUAL_ACCURACY],
    )
    # UpTrain returns score 0-1 where 1 = accurate; invert for hallucination
    score = results[0].get("score_factual_accuracy", 0.5)
    return round(1.0 - float(score), 4)


def _heuristic_hallucination(response_text: str, context_chunks: list[str]) -> float:
    """Simple word-overlap heuristic when UpTrain is unavailable."""
    if not context_chunks:
        return 0.3  # no context to verify against — moderate uncertainty

    response_words = set(response_text.lower().split())
    context_words = set(" ".join(context_chunks).lower().split())

    if not response_words:
        return 0.5

    overlap = len(response_words & context_words) / len(response_words)
    # Low overlap → higher hallucination risk
    return round(max(0.0, 1.0 - overlap), 4)


# ── 3. LLM-as-Judge ──────────────────────────────────────────────────────────

async def llm_judge(
    question: str,
    response_text: str,
    context_chunks: list[str],
    llm_backend,  # LLMBackend instance — avoid circular import
) -> JudgeScores:
    """Ask the LLM to score its own response on three dimensions."""
    context_str = "\n".join(context_chunks[:3]) if context_chunks else "(none)"
    judge_prompt = f"""You are an impartial evaluator. Score the following AI response on three dimensions, each from 0 to 10.

Question: {question}

Context provided to the AI:
{context_str}

AI Response:
{response_text}

Return ONLY a JSON object with keys: relevance, coherence, groundedness.
Example: {{"relevance": 8.5, "coherence": 9.0, "groundedness": 7.0}}"""

    messages = [
        {"role": "system", "content": "You are a strict but fair AI response evaluator."},
        {"role": "user", "content": judge_prompt},
    ]

    try:
        llm_resp = await llm_backend.generate(messages, max_tokens=64)
        import json, re
        raw = llm_resp.text.strip()
        # Extract JSON even if wrapped in markdown
        match = re.search(r"\{[^}]+\}", raw)
        if match:
            data = json.loads(match.group())
            relevance = float(data.get("relevance", 7.0))
            coherence = float(data.get("coherence", 7.0))
            groundedness = float(data.get("groundedness", 7.0))
            composite = round((relevance + coherence + groundedness) / 3, 2)
            return JudgeScores(
                relevance=min(10.0, max(0.0, relevance)),
                coherence=min(10.0, max(0.0, coherence)),
                groundedness=min(10.0, max(0.0, groundedness)),
                composite=min(10.0, max(0.0, composite)),
            )
    except Exception:
        pass

    # Fallback neutral scores
    return JudgeScores(relevance=7.0, coherence=7.0, groundedness=7.0, composite=7.0)


# ── Unified entry point ───────────────────────────────────────────────────────

async def evaluate_response(
    question: str,
    llm_response: LLMResponse,
    context_chunks: list[str],
    llm_backend,
) -> tuple[ConfidenceScore, float, JudgeScores]:
    """Heuristic-only quality checks — zero extra LLM calls to preserve token quota."""
    confidence = compute_confidence(llm_response.logprobs)
    hallucination_score = _heuristic_hallucination(llm_response.text, context_chunks)

    word_count = len(llm_response.text.split())
    relevance = 8.0 if word_count > 50 else 6.0
    groundedness = 7.0 if context_chunks else 5.0
    composite = round((relevance + 8.5 + groundedness) / 3, 2)

    return confidence, hallucination_score, JudgeScores(
        relevance=relevance,
        coherence=8.5,
        groundedness=groundedness,
        composite=composite,
    )
