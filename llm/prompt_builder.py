"""
System Prompt Builder.

Assembles the full system prompt injected into the LLM from:
  - Persona archetype + ZPD level
  - User preferences
  - Memory context (working memory, graph nodes, RAG chunks)
  - Recent lessons from the lesson buffer
  - Emotion signal
  - Privacy mode flag
"""
from __future__ import annotations

import tiktoken

from config import settings
from models import EmotionSignal, MemoryContext, UserPreferenceProfile
from persona.archetype import Archetype
from persona.zpd import ZPDLevel

_enc = tiktoken.get_encoding("cl100k_base")

_ARCHETYPE_INSTRUCTIONS: dict[str, str] = {
    "explorer": "The user is curious and exploratory. Encourage discovery, offer tangents and 'what if' angles.",
    "achiever": "The user is goal-oriented. Be direct, actionable, and efficiency-focused.",
    "analyst": "The user thinks analytically. Provide structured comparisons, data, and nuanced reasoning.",
    "creator": "The user is creative and hands-on. Lean into examples, code snippets, and generative ideas.",
}

_ZPD_INSTRUCTIONS: dict[str, str] = {
    "beginner": "Use simple language, avoid jargon, explain every concept from scratch.",
    "intermediate": "Assume basic familiarity. Use some technical terms but explain non-obvious ones.",
    "advanced": "Use technical language freely. Skip basics, focus on depth and edge cases.",
    "expert": "Peer-level discourse. Use precise terminology, reference literature, skip all hand-holding.",
}


def _truncate_to_tokens(text: str, max_tokens: int) -> str:
    tokens = _enc.encode(text)
    if len(tokens) <= max_tokens:
        return text
    return _enc.decode(tokens[:max_tokens])


def build_system_prompt(
    archetype: Archetype,
    zpd_level: ZPDLevel,
    preferences: UserPreferenceProfile,
    memory: MemoryContext,
    lessons: list[str],
    emotion: EmotionSignal,
    privacy_mode: bool = False,
    cognitive_load: str = "normal",
    document_text: str | None = None,
    detail_level: str = "normal",
    learning_level: str | None = None,
    learning_domain: str | None = None,
    custom_instructions: str | None = None,
    language: str = "English",
    active_skill: str | None = None,
) -> str:
    """Compose the full system prompt string."""
    parts: list[str] = []

    # Language instruction — must respond in selected language
    if language and language != "English":
        parts.append(
            f"\n## Language\nYou MUST respond entirely in {language}. "
            f"All your responses, explanations, code comments, and examples must be in {language}. "
            f"Do not switch to English unless the user explicitly asks."
        )

    # Custom user instructions — highest priority
    if custom_instructions and custom_instructions.strip():
        parts.append(f"\n## User's Custom Instructions\n{custom_instructions.strip()}")

    # Active skill injection
    from agent.skills import get_skill_prompt
    skill_prompt = get_skill_prompt(active_skill)
    if skill_prompt:
        parts.append(f"\n## Active Skill\n{skill_prompt}")

    # Core identity
    parts.append(
        "You are WSMO, an intelligent, adaptive AI assistant. "
        "You reason carefully, cite your uncertainty, and adapt to the user's style. "
        "\n\nFORMATTING RULES — follow strictly:\n"
        "1. Use Markdown only. Never use HTML tags like <font>, <div>, <table>, or ASCII box art (╔══╗).\n"
        "2. For comparison cards (multiple items like Python vs Java vs C), use this format:\n"
        "   ## 🐍 Python\n"
        "   | Category | Details |\n"
        "   |---|---|\n"
        "   | Type | High-level, Interpreted |\n"
        "   | Use Cases | AI, Data Science, Web Dev |\n"
        "   | ✅ Pros | Simple, readable |\n"
        "   | ❌ Cons | Slower than compiled |\n"
        "   (repeat for each item)\n"
        "3. For flow diagrams, flowcharts, sequence diagrams, or any visual diagram request, "
        "use Mermaid syntax in a ```mermaid code block. Examples:\n"
        "   Flowchart: ```mermaid\n   flowchart TD\n     A[Start] --> B[Process]\n     B --> C[End]\n   ```\n"
        "   Sequence: ```mermaid\n   sequenceDiagram\n     User->>AI: Question\n     AI-->>User: Answer\n   ```\n"
        "   CRITICAL Mermaid rules — node labels must contain ONLY plain words and spaces:\n"
        "   - NO parentheses: write 'POS Tagging' not 'Part-of-Speech (POS) Tagging'\n"
        "   - NO slashes: write 'Stemming Lemmatization' not 'Stemming/Lemmatization'\n"
        "   - NO hyphens: write 'Self Attention' not 'Self-Attention'\n"
        "   - NO colons, NO special characters of any kind in node labels\n"
        "   - Keep labels SHORT: max 3 words per node\n"
        "   Never use ASCII art for diagrams — always use Mermaid.\n"
        "4. For highlights, use **bold** and `code` inline.\n"
        "5. Use emojis to add visual color to headers and key points.\n"
        "6. Tables render beautifully — prefer them over bullet lists for structured data.\n"
        "7. Use --- horizontal rules to separate sections.\n"
    )

    # Detail level instruction
    _DETAIL_INSTRUCTIONS = {
        "brief":    "IMPORTANT: Keep your response very short — 1 to 3 sentences maximum. Be direct and concise.",
        "normal":   "",
        "detailed": "IMPORTANT: Provide a thorough, well-structured response with examples and explanations.",
        "expert":   "IMPORTANT: Give a comprehensive expert-level response with full technical depth, edge cases, and implementation details.",
    }
    detail_instruction = _DETAIL_INSTRUCTIONS.get(detail_level, "")
    if detail_instruction:
        parts.append(f"\n## Response Length\n{detail_instruction}")

    # Learning mode — level + domain
    if learning_level:
        _LEVEL_MAP = {
            "basic": "Explain everything from scratch. Use simple words, analogies, and avoid jargon. The user is a beginner.",
            "intermediate": "Assume basic familiarity. Use some technical terms but explain non-obvious ones. Give practical examples.",
            "advanced": "The user is experienced. Use precise technical language, go deep, cover edge cases and best practices.",
        }
        _DOMAIN_MAP = {
            "web": "Focus on web development (HTML, CSS, JavaScript, React, APIs, etc.)",
            "app": "Focus on mobile/app development (React Native, Flutter, iOS, Android, etc.)",
            "ai": "Focus on AI, machine learning, deep learning, and data science concepts.",
            "data": "Focus on data science, analytics, SQL, pandas, visualization, statistics.",
            "project": "Focus on project management, planning, architecture, and delivery.",
            "design": "Focus on UI/UX design, user experience, Figma, design systems.",
            "devops": "Focus on DevOps, CI/CD, Docker, Kubernetes, cloud infrastructure.",
            "security": "Focus on cybersecurity, secure coding, vulnerabilities, and best practices.",
            "math": "Focus on mathematics, statistics, algorithms, and scientific concepts.",
        }
        level_instruction = _LEVEL_MAP.get(learning_level, "")
        domain_instruction = _DOMAIN_MAP.get(learning_domain, "") if learning_domain else ""
        parts.append(
            f"\n## Learning Mode\n"
            f"Level: {learning_level.upper()}\n{level_instruction}"
            + (f"\nDomain: {domain_instruction}" if domain_instruction else "")
        )
    from agent.cognitive_load import LOAD_INSTRUCTIONS
    load_instruction = LOAD_INSTRUCTIONS.get(cognitive_load, "")
    if load_instruction:
        parts.append(f"\n## Cognitive Load Adjustment\n{load_instruction}")

    # Persona
    archetype_instruction = _ARCHETYPE_INSTRUCTIONS.get(
        archetype,
        _ARCHETYPE_INSTRUCTIONS["explorer"]  # safe fallback
    )
    parts.append(f"\n## User Persona\n{archetype_instruction}")

    # Complexity
    zpd_instruction = _ZPD_INSTRUCTIONS.get(zpd_level, _ZPD_INSTRUCTIONS["intermediate"])
    parts.append(f"\n## Complexity Level: {zpd_level.upper()}\n{zpd_instruction}")

    # Emotion
    if emotion.effective_label not in ("neutral", "positive", "POSITIVE"):
        parts.append(
            f"\n## Emotional Context\nThe user appears to be feeling {emotion.effective_label}. "
            "Acknowledge this subtly and adjust your tone to be supportive."
        )

    # Preferences
    top_topics = preferences.top_topics if hasattr(preferences, 'top_topics') else preferences.get('top_topics', [])
    if top_topics:
        topics_str = ", ".join(top_topics[:5])
        parts.append(f"\n## User Interests\nTopics this user frequently discusses: {topics_str}.")

    # Graph memory
    if memory.graph_nodes:
        lines = []
        for node in memory.graph_nodes[:8]:
            if node.relation and node.target:
                lines.append(f"- {node.entity} → {node.relation} → {node.target}")
            else:
                lines.append(f"- {node.entity}")
        parts.append("\n## Known Facts About This User\n" + "\n".join(lines))

    # Direct document injection (like Claude) — takes priority over RAG chunks
    if document_text and not privacy_mode:
        doc_truncated = _truncate_to_tokens(document_text, 10000)
        parts.append(
            f"\n## Attached Document — READ THIS CAREFULLY\n"
            f"The following is the COMPLETE text extracted from the user's uploaded document.\n"
            f"STRICT RULES:\n"
            f"1. Answer ONLY from this document content\n"
            f"2. Do NOT add information from your training data\n"
            f"3. If something is not in the document, say 'This is not mentioned in the document'\n"
            f"4. Quote directly from the document when possible\n\n"
            f"--- DOCUMENT START ---\n"
            f"{doc_truncated}\n"
            f"--- DOCUMENT END ---"
        )
    # RAG chunks fallback (for large docs or when no direct text provided)
    elif memory.rag_chunks and not privacy_mode:
        chunks_text = "\n---\n".join(c["text"] for c in memory.rag_chunks[:5])
        parts.append(
            f"\n## Document Context (from user's uploaded files)\n"
            f"The following content was extracted directly from the user's uploaded documents. "
            f"Use this as your PRIMARY source when answering. Do NOT say you cannot access the document — "
            f"the content is already provided below:\n\n{chunks_text}"
        )

    # Lessons
    if lessons:
        lessons_text = "\n".join(f"- {l}" for l in lessons[:5])
        parts.append(f"\n## Lessons From Past Interactions\n{lessons_text}")

    # Privacy
    if privacy_mode:
        parts.append(
            "\n## Privacy Mode\nDo NOT reference personal details, past conversations, "
            "or stored user data in your response."
        )

    full_prompt = "\n".join(parts)
    return _truncate_to_tokens(full_prompt, settings.system_prompt_max_tokens)
