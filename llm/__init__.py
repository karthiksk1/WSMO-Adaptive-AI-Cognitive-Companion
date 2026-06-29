"""LLM core: unified backend abstraction for OpenAI / Anthropic / vLLM."""
from llm.backend import get_llm_backend, LLMBackend

__all__ = ["get_llm_backend", "LLMBackend"]
