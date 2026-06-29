"""
Shared Pydantic models used across all layers of the AI Agent Platform.
"""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


# ── Input Layer ───────────────────────────────────────────────────────────────

class RawInput(BaseModel):
    """Raw multimodal input submitted by the user."""
    session_id: str
    text: str | None = None
    audio_b64: str | None = None          # base64-encoded audio bytes
    images_b64: list[str] = Field(default_factory=list)  # base64-encoded images


class EmotionSignal(BaseModel):
    """Emotion classification result from the Emotion Detector."""
    label: str                            # e.g. "joy", "neutral", "frustration"
    confidence: float = Field(ge=0.0, le=1.0)
    effective_label: str                  # "neutral" when confidence < 0.5


class InputContext(BaseModel):
    """Normalised, enriched input forwarded to the Agent Core."""
    session_id: str
    user_id: str
    normalized_text: str
    emotion: EmotionSignal
    modalities: list[str]                 # e.g. ["text", "audio", "image"]


# ── Agent Core ────────────────────────────────────────────────────────────────

class PlanStep(BaseModel):
    """A single step within an ExecutionPlan."""
    step_id: int
    description: str
    tool: str | None = None
    memory_query: str | None = None
    is_critical: bool = False


class ExecutionPlan(BaseModel):
    """Structured plan produced by the Planner node."""
    steps: list[PlanStep]
    required_tools: list[str] = Field(default_factory=list)
    memory_queries: list[str] = Field(default_factory=list)


class Critique(BaseModel):
    """Self-critique produced by the Reflector node."""
    quality_score: float = Field(ge=0.0, le=10.0)
    issues: list[str]
    action: Literal["accept", "revise", "escalate"]
    revision_instructions: str | None = None


# ── LLM Core ─────────────────────────────────────────────────────────────────

class TokenLogProb(BaseModel):
    """Log-probability for a single generated token."""
    token: str
    logprob: float


class LLMResponse(BaseModel):
    """Raw response from the LLM Core."""
    text: str
    logprobs: list[TokenLogProb]
    finish_reason: str


# ── Quality Layer ─────────────────────────────────────────────────────────────

class ConfidenceScore(BaseModel):
    """Confidence score derived from token log-probabilities."""
    value: float = Field(ge=0.0, le=100.0)
    classification: Literal["High", "Medium", "Low"]


class JudgeScores(BaseModel):
    """LLM-as-judge evaluation scores."""
    relevance: float = Field(ge=0.0, le=10.0)
    coherence: float = Field(ge=0.0, le=10.0)
    groundedness: float = Field(ge=0.0, le=10.0)
    composite: float = Field(ge=0.0, le=10.0)


# ── Output Layer ──────────────────────────────────────────────────────────────

class LearningOverlay(BaseModel):
    """Optional learning-mode overlay attached to an enriched response."""
    key_concepts: list[str]
    related_topics: list[str]
    self_assessment_prompt: str


class EnrichedResponse(BaseModel):
    """Fully assembled response delivered to the user."""
    turn_id: str
    response_text: str
    confidence: ConfidenceScore
    hallucination_score: float = Field(ge=0.0, le=1.0)
    hallucination_warning: bool
    judge_scores: JudgeScores
    learning_overlay: LearningOverlay | None = None


# ── Memory Layer ──────────────────────────────────────────────────────────────

class MemoryNode(BaseModel):
    """A node or edge stored in Graph Memory."""
    memory_id: str
    user_id: str
    type: Literal["node", "edge"]
    entity: str
    relation: str | None = None
    target: str | None = None
    decay_score: float = Field(ge=0.0, le=1.0, default=1.0)
    stability_factor: float = 2.0
    is_stale: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_reinforced_at: datetime | None = None
    source_turn_id: str | None = None


class MemoryContext(BaseModel):
    """Aggregated memory context returned by the Memory Manager."""
    graph_nodes: list[MemoryNode] = Field(default_factory=list)
    rag_chunks: list[dict] = Field(default_factory=list)
    working_memory: list[dict] = Field(default_factory=list)


# ── Persona / User ────────────────────────────────────────────────────────────

class UserPreferenceProfile(BaseModel):
    """Implicit preference profile maintained by the Preference Learner."""
    avg_message_length: float = 0.0
    top_topics: list[str] = Field(default_factory=list)
    feedback_positive_rate: float = 0.0
    updated_at: datetime | None = None


class LessonRecord(BaseModel):
    """A lesson stored in the Lesson Buffer."""
    lesson_id: str | None = None
    user_id: str
    lesson_text: str
    source_turn_id: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    topic_tags: list[str] = Field(default_factory=list)
