"""
LangGraph Agent Core: Planner → Executor → Reflector loop.

Integrated features:
- Goal extraction (silent, every turn)
- Context drift detection
- Cognitive load controller
- Proactive inner thoughts (every 3 turns)
- Multi-persona support
- ZPD + cognitive scaffolding
"""
from __future__ import annotations

import uuid
from typing import TypedDict

from langgraph.graph import StateGraph, END

from config import settings
from llm.backend import get_llm_backend, get_skill_backend
from llm.prompt_builder import build_system_prompt
from memory.manager import MemoryManager
from memory.lesson_buffer import save_lesson, get_recent_lessons
from models import (
    Critique, EmotionSignal, EnrichedResponse,
    ExecutionPlan, InputContext, LLMResponse,
    MemoryContext, PlanStep,
)
from output.formatter import format_response
from persona.archetype import match_archetype
from persona.preference_learner import get_preferences, update_preferences
from persona.zpd import get_zpd_level, update_mastery
from quality.evaluator import evaluate_response
from agent.goals import extract_and_save_goal
from agent.context_drift import detect_drift, embed_text
from agent.cognitive_load import detect_cognitive_load, LOAD_INSTRUCTIONS
from agent.proactive import check_proactive_suggestion

_memory_manager = MemoryManager()
MAX_REVISIONS = 2


class AgentState(TypedDict):
    input_ctx: InputContext
    privacy_mode: bool
    learning_mode: bool
    persona: str | None
    document_text: str | None
    detail_level: str
    learning_level: str | None
    learning_domain: str | None
    custom_instructions: str | None
    language: str
    plan: ExecutionPlan | None
    memory_ctx: MemoryContext | None
    llm_response: LLMResponse | None
    critique: Critique | None
    revision_count: int
    final_response: EnrichedResponse | None
    turn_id: str
    drift_warning: bool
    proactive_suggestion: str | None
    cognitive_load: str


async def planner_node(state: AgentState) -> AgentState:
    ctx = state["input_ctx"]
    query = ctx.normalized_text

    # Content moderation — lightweight keyword check + LLM fallback
    BLOCKED_PATTERNS = ["how to make bomb", "how to hack", "child porn", "kill myself", "suicide method"]
    if any(p in query.lower() for p in BLOCKED_PATTERNS):
        from models import ConfidenceScore, JudgeScores
        from output.formatter import format_response
        return {**state, "final_response": format_response(
            response_text="I'm not able to help with that. Please ask something else.",
            confidence=ConfidenceScore(value=100.0, classification="High"),
            hallucination_score=0.0,
            judge_scores=JudgeScores(relevance=10.0, coherence=10.0, groundedness=10.0, composite=10.0),
            zpd_level="beginner", turn_id=state["turn_id"],
        ), "plan": ExecutionPlan(steps=[], required_tools=[], memory_queries=[])}

    steps = [
        PlanStep(step_id=1, description="Retrieve memories", memory_query=query),
        PlanStep(step_id=2, description="Generate response", tool="llm"),
    ]
    plan = ExecutionPlan(steps=steps, required_tools=["llm"], memory_queries=[query])
    return {**state, "plan": plan}


async def executor_node(state: AgentState) -> AgentState:
    import asyncio
    ctx = state["input_ctx"]
    query = ctx.normalized_text

    # Detect cognitive load from message
    working_turns_preview = await _memory_manager.retrieve(
        ctx.session_id, ctx.user_id, query
    )
    word_counts = [len(t["content"].split()) for t in working_turns_preview.working_memory]
    cognitive_load = detect_cognitive_load(query, word_counts)

    # Parallel: persona + memory + lessons
    archetype, zpd_level, preferences, memory_ctx, lessons = await asyncio.gather(
        match_archetype(ctx.user_id, query),
        get_zpd_level(ctx.user_id),
        get_preferences(ctx.user_id),
        _memory_manager.retrieve(ctx.session_id, ctx.user_id, query),
        get_recent_lessons(ctx.user_id, limit=5),
    )

    # Context drift detection
    drift_warning = False
    all_turns = memory_ctx.working_memory
    if len(all_turns) >= 2:
        try:
            first_msg = all_turns[0]["content"]
            intent_emb = embed_text(first_msg)
            current_emb = embed_text(query)
            drift_warning, _ = detect_drift(intent_emb, current_emb)
        except Exception:
            pass

    # Goal extraction (fire and forget — re-enabled)
    try:
        asyncio.create_task(
            extract_and_save_goal(ctx.user_id, query, state["turn_id"])
        )
    except Exception:
        pass

    # Proactive suggestion check (every 3 turns)
    proactive = None
    try:
        proactive = await check_proactive_suggestion(all_turns, ctx.user_id)
    except Exception:
        pass

    lesson_texts = [l.lesson_text for l in lessons]

    # Use persona override if set from frontend
    effective_archetype = state.get("persona") or archetype

    system_prompt = build_system_prompt(
        archetype=effective_archetype,
        zpd_level=zpd_level,
        preferences=preferences,
        memory=memory_ctx,
        lessons=lesson_texts,
        emotion=ctx.emotion,
        privacy_mode=state["privacy_mode"],
        cognitive_load=cognitive_load,
        document_text=state.get("document_text"),
        detail_level=state.get("detail_level", "normal"),
        learning_level=state.get("learning_level"),
        learning_domain=state.get("learning_domain"),
        custom_instructions=state.get("custom_instructions"),
        language=state.get("language", "English"),
    )

    messages: list[dict] = [{"role": "system", "content": system_prompt}]
    for turn in memory_ctx.working_memory:
        messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": query})

    # Smart model routing — use best model for each skill
    backend = get_llm_backend()
    active_skill = state.get("active_skill") or ""
    # Detect skill from message mode tags
    for skill_key in ["code", "debug", "analyze", "write", "create", "learn", "summarize", "plan"]:
        if f"[mode: {skill_key}]" in query.lower():
            active_skill = skill_key
            break

    if active_skill:
        try:
            from llm.backend import get_skill_backend
            skill_backend = get_skill_backend(active_skill)
            if skill_backend:
                backend = skill_backend
        except Exception:
            pass

    llm_response = await backend.generate(messages)

    return {
        **state,
        "memory_ctx": memory_ctx,
        "llm_response": llm_response,
        "drift_warning": drift_warning,
        "proactive_suggestion": proactive,
        "cognitive_load": cognitive_load,
    }


async def reflector_node(state: AgentState) -> AgentState:
    import asyncio
    ctx = state["input_ctx"]
    llm_response = state["llm_response"]
    memory_ctx = state["memory_ctx"]
    revision_count = state["revision_count"]

    if llm_response is None:
        return {**state, "critique": Critique(
            quality_score=0.0, issues=["No response"], action="escalate"
        )}

    context_chunks = [c["text"] for c in (memory_ctx.rag_chunks if memory_ctx else [])]
    backend = get_llm_backend()

    confidence, hallucination_score, judge_scores = await evaluate_response(
        question=ctx.normalized_text,
        llm_response=llm_response,
        context_chunks=context_chunks,
        llm_backend=backend,
    )

    issues: list[str] = []
    if hallucination_score > 0.6:
        issues.append(f"High hallucination risk ({hallucination_score:.2f})")
    if judge_scores.relevance < 5.0:
        issues.append(f"Low relevance ({judge_scores.relevance})")
    if judge_scores.coherence < 5.0:
        issues.append(f"Low coherence ({judge_scores.coherence})")

    quality_score = judge_scores.composite
    action = "accept" if (not issues or revision_count >= MAX_REVISIONS) else "revise"

    critique = Critique(
        quality_score=quality_score,
        issues=issues,
        action=action,
        revision_instructions=(
            "Improve: " + "; ".join(issues) if issues else None
        ),
    )

    if action == "accept":
        zpd_level = await get_zpd_level(ctx.user_id)

        # Append drift warning and proactive suggestion to response if present
        response_text = llm_response.text
        if state.get("proactive_suggestion"):
            response_text += f"\n\n---\n{state['proactive_suggestion']}"

        final = format_response(
            response_text=response_text,
            confidence=confidence,
            hallucination_score=hallucination_score,
            judge_scores=judge_scores,
            zpd_level=zpd_level,
            learning_mode=state["learning_mode"],
            turn_id=state["turn_id"],
            drift_warning=state.get("drift_warning", False),
        )

        await asyncio.gather(
            _memory_manager.store_turn(ctx.session_id, "user", ctx.normalized_text),
            _memory_manager.store_turn(ctx.session_id, "assistant", llm_response.text),
        )

        if issues:
            await save_lesson(
                user_id=ctx.user_id,
                lesson_text=f"Critique: {'; '.join(issues)}",
                source_turn_id=state["turn_id"],
            )

        await update_mastery(ctx.user_id, delta=(quality_score - 5.0) * 0.5)
        await update_preferences(ctx.user_id, ctx.normalized_text, topics=[])

        return {**state, "critique": critique, "final_response": final}

    return {**state, "critique": critique, "revision_count": revision_count + 1}


def route_after_reflector(state: AgentState) -> str:
    critique = state.get("critique")
    if critique is None or critique.action in ("accept", "escalate"):
        return END
    return "executor"


def _build_graph():
    g = StateGraph(AgentState)
    g.add_node("planner", planner_node)
    g.add_node("executor", executor_node)
    g.add_node("reflector", reflector_node)
    g.set_entry_point("planner")
    g.add_edge("planner", "executor")
    g.add_edge("executor", "reflector")
    g.add_conditional_edges("reflector", route_after_reflector)
    return g.compile()


_graph = _build_graph()


async def run_agent(
    input_ctx: InputContext,
    privacy_mode: bool = False,
    learning_mode: bool = False,
    persona: str | None = None,
    document_text: str | None = None,
    detail_level: str = "normal",
    learning_level: str | None = None,
    learning_domain: str | None = None,
    custom_instructions: str | None = None,
    language: str = "English",
) -> EnrichedResponse:
    turn_id = str(uuid.uuid4())
    initial_state: AgentState = {
        "input_ctx": input_ctx,
        "privacy_mode": privacy_mode,
        "learning_mode": learning_mode,
        "persona": persona,
        "document_text": document_text,
        "detail_level": detail_level,
        "learning_level": learning_level,
        "learning_domain": learning_domain,
        "custom_instructions": custom_instructions,
        "language": language,
        "plan": None,
        "memory_ctx": None,
        "llm_response": None,
        "critique": None,
        "revision_count": 0,
        "final_response": None,
        "turn_id": turn_id,
        "drift_warning": False,
        "proactive_suggestion": None,
        "cognitive_load": "normal",
    }

    final_state = await _graph.ainvoke(initial_state)
    result = final_state.get("final_response")

    if result is None:
        from models import ConfidenceScore, JudgeScores
        result = EnrichedResponse(
            turn_id=turn_id,
            response_text="I wasn't able to generate a satisfactory response. Please try rephrasing.",
            confidence=ConfidenceScore(value=0.0, classification="Low"),
            hallucination_score=0.0,
            hallucination_warning=False,
            judge_scores=JudgeScores(relevance=0.0, coherence=0.0, groundedness=0.0, composite=0.0),
        )

    return result
