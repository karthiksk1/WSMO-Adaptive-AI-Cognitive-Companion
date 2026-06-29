"""
Centralised settings for the AI Agent Platform.
All values are read from environment variables (or a .env file).
"""
from __future__ import annotations

from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Supabase / PostgreSQL ─────────────────────────────────────────────────
    supabase_db_url: str = "postgresql://postgres:password@localhost:5432/postgres"
    # Find in: Supabase dashboard → Settings → API → JWT Secret
    supabase_jwt_secret: str = ""

    # ── LLM backend ──────────────────────────────────────────────────────────
    llm_backend: Literal["openai", "anthropic", "vllm", "groq"] = "openai"
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    groq_api_key: str = ""
    vllm_base_url: str = "http://localhost:8080"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2:3b"
    kimi_model: str = "kimi-k2.6:cloud"  # Free Kimi K2.6 via Ollama for code tasks

    # ── External ML services ─────────────────────────────────────────────────
    whisper_endpoint: str = "http://localhost:9000/transcribe"
    llava_endpoint: str = "http://localhost:9001/describe"
    huggingface_model_name: str = "distilbert-base-uncased-finetuned-sst-2-english"

    # ── Generation limits ─────────────────────────────────────────────────────
    max_tokens: int = 2048
    llm_timeout_seconds: int = 30

    # ── Rate limiting (Redis optional — falls back to in-memory) ─────────────
    rate_limit_requests_per_minute: int = 60
    redis_url: str = ""   # leave empty to use in-memory fallback

    # ── Memory / context limits ───────────────────────────────────────────────
    working_memory_max_tokens: int = 32_000
    system_prompt_max_tokens: int = 8_000
    rag_top_k: int = 8
    lesson_buffer_max_per_user: int = 1_000

    # ── Auth ──────────────────────────────────────────────────────────────────
    secret_key: str = "change-me-in-production"

    # ── Decay engine ─────────────────────────────────────────────────────────
    decay_schedule_hours: int = 24
    decay_stale_threshold: float = 0.1


settings = Settings()
