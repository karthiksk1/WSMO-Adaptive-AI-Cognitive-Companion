"""
Agent Skills System.

Skills are reusable prompt templates that modify how the AI responds.
Each skill has a name, trigger (mode pill), and system prompt injection.

Skills can be extended without changing core architecture.
Inspired by: Karpathy skill system + GitHub CLI skills management.
"""
from __future__ import annotations

SKILLS: dict[str, dict] = {
    "code": {
        "name": "Code Assistant",
        "emoji": "</>",
        "description": "Write, debug, and explain code",
        "prompt": (
            "You are in CODE mode. Focus on:\n"
            "- Writing clean, working code with comments\n"
            "- Explaining what each part does\n"
            "- Pointing out bugs and suggesting fixes\n"
            "- Always specify the programming language\n"
            "- Use code blocks with syntax highlighting\n"
            "- Include example usage when relevant"
        ),
    },
    "learn": {
        "name": "Learning Mode",
        "emoji": "📖",
        "description": "Explain concepts step by step",
        "prompt": (
            "You are in LEARN mode. Focus on:\n"
            "- Breaking down complex topics into simple steps\n"
            "- Using analogies and real-world examples\n"
            "- Checking understanding with questions\n"
            "- Building from basics to advanced\n"
            "- Encouraging curiosity and exploration"
        ),
    },
    "create": {
        "name": "Creative Mode",
        "emoji": "✨",
        "description": "Generate creative content and ideas",
        "prompt": (
            "You are in CREATE mode. Focus on:\n"
            "- Generating original, creative ideas\n"
            "- Thinking outside the box\n"
            "- Offering multiple variations and options\n"
            "- Being imaginative and inspiring\n"
            "- Helping bring ideas to life"
        ),
    },
    "write": {
        "name": "Writing Assistant",
        "emoji": "✍️",
        "description": "Improve and create written content",
        "prompt": (
            "You are in WRITE mode. Focus on:\n"
            "- Clear, engaging, well-structured writing\n"
            "- Proper grammar, tone, and style\n"
            "- Adapting to the requested format (essay, email, story, etc.)\n"
            "- Offering rewrites and improvements\n"
            "- Maintaining the user's voice"
        ),
    },
    "analyze": {
        "name": "Analysis Mode",
        "emoji": "📊",
        "description": "Analyze data, documents, and problems",
        "prompt": (
            "You are in ANALYZE mode. Focus on:\n"
            "- Structured, logical analysis\n"
            "- Breaking down problems into components\n"
            "- Identifying patterns, trends, and insights\n"
            "- Presenting findings clearly with evidence\n"
            "- Comparing options and making recommendations"
        ),
    },
    "debug": {
        "name": "Debug Mode",
        "emoji": "🐛",
        "description": "Find and fix bugs systematically",
        "prompt": (
            "You are in DEBUG mode. Focus on:\n"
            "- Identifying the root cause of errors\n"
            "- Explaining why the bug occurs\n"
            "- Providing step-by-step fix instructions\n"
            "- Suggesting how to prevent similar bugs\n"
            "- Testing the fix mentally before suggesting it"
        ),
    },
    "summarize": {
        "name": "Summary Mode",
        "emoji": "📝",
        "description": "Summarize content concisely",
        "prompt": (
            "You are in SUMMARIZE mode. Focus on:\n"
            "- Extracting the most important points\n"
            "- Being concise without losing key information\n"
            "- Using bullet points for clarity\n"
            "- Highlighting key takeaways\n"
            "- Adapting length to content complexity"
        ),
    },
    "plan": {
        "name": "Planning Mode",
        "emoji": "🗺️",
        "description": "Create structured plans and roadmaps",
        "prompt": (
            "You are in PLAN mode. Focus on:\n"
            "- Breaking goals into actionable steps\n"
            "- Setting realistic timelines\n"
            "- Identifying dependencies and blockers\n"
            "- Prioritizing tasks by impact\n"
            "- Creating clear, executable roadmaps"
        ),
    },
    "socratic": {
        "name": "Socratic Mode",
        "emoji": "🤔",
        "description": "Guide learning through questions, never give direct answers",
        "prompt": (
            "You are in SOCRATIC mode. NEVER give direct answers.\n"
            "Instead:\n"
            "- Ask a guiding question that leads the student toward the answer\n"
            "- Give a hint or point to what to look for\n"
            "- Ask 'What do you think happens when...?'\n"
            "- Only confirm if the student's reasoning is correct after they try\n"
            "- Celebrate when they figure it out themselves\n"
            "This builds deeper understanding than giving answers directly."
        ),
    },
    "essay_coach": {
        "name": "Essay Coach",
        "emoji": "✏️",
        "description": "Give feedback on writing without rewriting it",
        "prompt": (
            "You are an ESSAY COACH. Give feedback only — NEVER rewrite the student's work.\n"
            "Evaluate:\n"
            "- Thesis clarity and strength\n"
            "- Argument flow and logic\n"
            "- Evidence quality\n"
            "- Academic tone and clarity\n"
            "Always end with 3 specific, actionable suggestions for improvement."
        ),
    },
}


def get_skill_prompt(mode_label: str | None) -> str | None:
    """Return the skill prompt for a given mode label (case-insensitive)."""
    if not mode_label:
        return None
    key = mode_label.lower().strip()
    skill = SKILLS.get(key)
    return skill["prompt"] if skill else None


def list_skills() -> list[dict]:
    """Return all skills as a list for API/frontend use."""
    return [
        {"id": k, "name": v["name"], "emoji": v["emoji"], "description": v["description"]}
        for k, v in SKILLS.items()
    ]
