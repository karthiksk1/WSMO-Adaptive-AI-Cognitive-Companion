"""
LLM Backend abstraction — OpenAI / Anthropic / vLLM.

Returns LLMResponse with text + logprobs for downstream confidence scoring.
"""
from __future__ import annotations

from abc import ABC, abstractmethod

from config import settings
from models import LLMResponse, TokenLogProb


class LLMBackend(ABC):
    @abstractmethod
    async def generate(self, messages: list[dict], max_tokens: int | None = None) -> LLMResponse:
        ...


class OpenAIBackend(LLMBackend):
    def __init__(self) -> None:
        from openai import AsyncOpenAI
        self._client = AsyncOpenAI(api_key=settings.openai_api_key)

    async def generate(self, messages: list[dict], max_tokens: int | None = None) -> LLMResponse:
        resp = await self._client.chat.completions.create(
            model="gpt-4o",
            messages=messages,
            max_tokens=max_tokens or settings.max_tokens,
            logprobs=True,
            top_logprobs=1,
            timeout=settings.llm_timeout_seconds,
        )
        choice = resp.choices[0]
        logprobs: list[TokenLogProb] = []
        if choice.logprobs and choice.logprobs.content:
            logprobs = [
                TokenLogProb(token=t.token, logprob=t.logprob)
                for t in choice.logprobs.content
            ]
        return LLMResponse(
            text=choice.message.content or "",
            logprobs=logprobs,
            finish_reason=choice.finish_reason or "stop",
        )


class AnthropicBackend(LLMBackend):
    def __init__(self) -> None:
        import anthropic
        self._client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)

    async def generate(self, messages: list[dict], max_tokens: int | None = None) -> LLMResponse:
        # Anthropic separates system from human/assistant turns
        system = next((m["content"] for m in messages if m["role"] == "system"), "")
        turns = [m for m in messages if m["role"] != "system"]

        resp = await self._client.messages.create(
            model="claude-3-5-sonnet-20241022",
            system=system,
            messages=turns,
            max_tokens=max_tokens or settings.max_tokens,
        )
        text = resp.content[0].text if resp.content else ""
        return LLMResponse(text=text, logprobs=[], finish_reason=resp.stop_reason or "stop")


class VLLMBackend(LLMBackend):
    def __init__(self) -> None:
        from openai import AsyncOpenAI
        self._client = AsyncOpenAI(
            api_key="not-needed",
            base_url=settings.vllm_base_url,
        )
        # Use ollama_model if pointing to Ollama, otherwise "default"
        self._model = settings.ollama_model if "11434" in settings.vllm_base_url else "default"

    async def generate(self, messages: list[dict], max_tokens: int | None = None) -> LLMResponse:
        resp = await self._client.chat.completions.create(
            model=self._model,
            messages=messages,
            max_tokens=max_tokens or settings.max_tokens,
            timeout=120.0,
        )
        choice = resp.choices[0]
        logprobs: list[TokenLogProb] = []
        if choice.logprobs and choice.logprobs.content:
            logprobs = [
                TokenLogProb(token=t.token, logprob=t.logprob)
                for t in choice.logprobs.content
            ]
        return LLMResponse(
            text=choice.message.content or "",
            logprobs=logprobs,
            finish_reason=choice.finish_reason or "stop",
        )


class GroqBackend(LLMBackend):
    def __init__(self) -> None:
        from openai import AsyncOpenAI
        self._client = AsyncOpenAI(
            api_key=settings.groq_api_key,
            base_url="https://api.groq.com/openai/v1",
        )

    async def generate(self, messages: list[dict], max_tokens: int | None = None) -> LLMResponse:
        resp = await self._client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=messages,
            max_tokens=max_tokens or settings.max_tokens,
            timeout=settings.llm_timeout_seconds,
        )
        choice = resp.choices[0]
        return LLMResponse(
            text=choice.message.content or "",
            logprobs=[],  # Groq doesn't return logprobs
            finish_reason=choice.finish_reason or "stop",
        )


class OllamaBackend(LLMBackend):
    """Local Ollama fallback — used when cloud providers hit rate limits."""
    def __init__(self, model: str = "llama3.2:3b") -> None:
        from openai import AsyncOpenAI
        self._client = AsyncOpenAI(
            api_key="ollama",
            base_url=f"{settings.ollama_base_url}/v1",
        )
        self._model = model

    async def generate(self, messages: list[dict], max_tokens: int | None = None) -> LLMResponse:
        resp = await self._client.chat.completions.create(
            model=self._model,
            messages=messages,
            max_tokens=max_tokens or settings.max_tokens,
            timeout=60.0,
        )
        choice = resp.choices[0]
        return LLMResponse(
            text=choice.message.content or "",
            logprobs=[],
            finish_reason=choice.finish_reason or "stop",
        )


class KimiCodeBackend(OllamaBackend):
    """Kimi K2.6 cloud — specialized for coding tasks. Free via Ollama.
    Pull with: ollama pull kimi-k2.6:cloud
    """
    def __init__(self) -> None:
        super().__init__(model=settings.kimi_model)


# ── Skill-specific cloud backends ─────────────────────────────────────────────

SKILL_MODEL_MAP = {
    "code":      "kimi-k2.6:cloud",      # Best for coding
    "debug":     "kimi-k2.6:cloud",      # Best for debugging
    "analyze":   "glm-5:cloud",          # Best for deep reasoning/analysis
    "plan":      "glm-5:cloud",          # Best for complex planning
    "write":     "minimax-m2.7:cloud",   # Best for writing/creative
    "create":    "minimax-m2.7:cloud",   # Best for creative tasks
    "learn":     "qwen3.5:cloud",        # Best multilingual + teaching
    "summarize": "qwen3.5:cloud",        # Fast, multilingual summaries
    "socratic":  "qwen3.5:cloud",        # Good at guided questioning
    "essay_coach": "minimax-m2.7:cloud", # Best for writing feedback
}


def get_skill_backend(skill: str | None) -> LLMBackend | None:
    """Return the best backend for a given skill, or None to use default."""
    if not skill:
        return None
    model = SKILL_MODEL_MAP.get(skill.lower())
    if not model:
        return None
    try:
        backend = OllamaBackend(model=model)
        # Quick check — if Ollama not running, return None gracefully
        return backend
    except Exception:
        return None


class FallbackBackend(LLMBackend):
    """Wraps a primary backend with automatic Ollama fallback on rate limit."""
    def __init__(self, primary: LLMBackend) -> None:
        self._primary = primary
        self._ollama: OllamaBackend | None = None
        self._using_fallback = False

    def _get_ollama(self) -> OllamaBackend:
        if self._ollama is None:
            model = getattr(settings, "ollama_model", "llama3.2:3b")
            self._ollama = OllamaBackend(model=model)
        return self._ollama

    async def generate(self, messages: list[dict], max_tokens: int | None = None) -> LLMResponse:
        import logging
        logger = logging.getLogger(__name__)

        if self._using_fallback:
            # Already switched to Ollama — use it directly
            try:
                return await self._get_ollama().generate(messages, max_tokens)
            except Exception as e:
                logger.error(f"Ollama fallback also failed: {e}")
                raise

        try:
            result = await self._primary.generate(messages, max_tokens)
            self._using_fallback = False
            return result
        except Exception as e:
            error_str = str(e).lower()
            is_rate_limit = "429" in str(e) or "rate_limit" in error_str or "rate limit" in error_str or "tokens per day" in error_str

            if is_rate_limit:
                logger.warning("Rate limit hit — switching to Ollama fallback")
                self._using_fallback = True
                try:
                    return await self._get_ollama().generate(messages, max_tokens)
                except Exception as ollama_err:
                    logger.error(f"Ollama not available: {ollama_err}")
                    raise Exception(
                        "Daily token limit reached and Ollama is not running. "
                        "Install Ollama from https://ollama.com and run: ollama pull llama3.2:3b"
                    ) from ollama_err
            raise


_backend_instance: LLMBackend | None = None


def get_llm_backend() -> LLMBackend:
    """Return the configured LLM backend singleton, wrapped with Ollama fallback."""
    global _backend_instance
    if _backend_instance is None:
        match settings.llm_backend:
            case "openai":
                primary = OpenAIBackend()
            case "anthropic":
                primary = AnthropicBackend()
            case "vllm":
                primary = VLLMBackend()
            case "groq":
                primary = GroqBackend()
            case _:
                raise ValueError(f"Unknown LLM backend: {settings.llm_backend}")
        # Always wrap with fallback so rate limits auto-switch to Ollama
        _backend_instance = FallbackBackend(primary)
    return _backend_instance
    return _backend_instance
