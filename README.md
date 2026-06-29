# WSMO — Adaptive AI Cognitive Companion

A full-stack, production-grade conversational AI platform that adapts to each user's knowledge level, emotional state, and learning style. Built with FastAPI, LangGraph, Next.js 16, and Supabase.

---

## Features

- **Adaptive Persona Engine** — ZPD mastery scoring (beginner → expert), archetype detection (explorer / achiever / analyst / creator), cognitive load management
- **4-Tier Memory System** — working memory (32K token window), graph memory with Ebbinghaus forgetting curves, pgvector RAG, lesson buffer
- **Multimodal Input** — text, voice (Whisper), images (LLaVA), PDF/document ingestion with multi-strategy parsing
- **LangGraph Agent Pipeline** — Planner → Executor → Reflector loop with automatic revision on low-quality responses
- **Quality Guarantees** — confidence scoring from token log-probs, hallucination detection, LLM-as-judge scoring (relevance / coherence / groundedness)
- **10 Skill Modes** — Code, Debug, Learn, Write, Create, Analyze, Summarize, Plan, Socratic, Essay Coach
- **Smart LLM Routing** — automatically selects the best model per skill (Kimi K2.6 for code, Qwen for learning, etc.) with Ollama local fallback
- **Learning Tools** — flashcard generation, MCQ quiz mode, essay feedback, exam study planner, daily streaks
- **Goal Tracking** — silently extracts goals/deadlines from conversation, proactive check-ins every 3 turns
- **SSE Streaming** — real-time token-by-token response streaming
- **Privacy Mode** — per-session opt-in, disables all caching and memory writes
- **Rate Limiting** — Redis sliding window (falls back to in-memory), 60 req/min per user
- **Response Cache** — LRU in-memory cache, 1-hour TTL, 500 entries max

---

## Tech Stack

### Backend
- **FastAPI** (Python 3.11) — async REST API + SSE streaming
- **LangGraph** — stateful multi-node agent orchestration
- **asyncpg** — async PostgreSQL connection pooling
- **Supabase** — PostgreSQL + pgvector + Auth
- **sentence-transformers** (`all-MiniLM-L6-v2`) — local 384-dim embeddings
- **CrossEncoder** (`ms-marco-MiniLM-L-6-v2`) — RAG reranking
- **HuggingFace Transformers** (DistilBERT) — emotion detection
- **APScheduler** — 24h Ebbinghaus memory decay job
- **OpenAI / Anthropic / Groq / Ollama** — LLM backends

### Frontend
- **Next.js 16** (Turbopack) — React SSR + App Router
- **Tailwind CSS** — utility-first styling
- **Mermaid.js** — live diagram rendering
- **Recharts** — analytics and progress charts
- **Supabase JS SDK** — authentication

---

## Architecture

```
Browser (Next.js 16)
        │ JWT + REST / SSE
        ▼
FastAPI Backend :8000
  ├── Auth (Supabase JWT)
  ├── Rate Limit (Redis / in-memory)
  ├── Cache (LRU 1hr)
  └── LangGraph Agent
        ├── Planner Node    → plan + content moderation
        ├── Executor Node   → memory + persona + LLM
        └── Reflector Node  → quality check + revise loop
              │
    ┌─────────┼─────────────┐
    ▼         ▼             ▼
Working   Graph Mem     RAG (pgvector)
Memory    + Ebbinghaus  + CrossEncoder
(JSONB)   Decay         Reranker
              │
        Supabase PostgreSQL
```

---

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- Supabase project (free tier works)
- At least one LLM API key (OpenAI / Groq / Anthropic) or local Ollama

### 1. Clone & install backend

```bash
git clone https://github.com/karthiksk1/WSMO-Adaptive-AI-Cognitive-Companion.git
cd WSMO-Adaptive-AI-Cognitive-Companion

python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -e .
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your keys
```

Key variables:
```
SUPABASE_DB_URL=postgresql://postgres:password@db.xxx.supabase.co:5432/postgres
SUPABASE_JWT_SECRET=your-jwt-secret
LLM_BACKEND=groq                  # openai | anthropic | groq | vllm
GROQ_API_KEY=your-groq-key
```

### 3. Set up Supabase database

Run `supabase_schema.sql` in your Supabase SQL editor. This creates all 11 tables and pgvector indexes.

### 4. Start the backend

```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 5. Start the frontend

```bash
cd frontend
cp .env.local.example .env.local  # set NEXT_PUBLIC_BACKEND_URL and Supabase keys
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Docker

```bash
docker-compose up
```

Starts the backend on `:8080` and Redis on `:6379`. Frontend must be run separately with `npm run dev`.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/chat` | Full chat with quality scores |
| POST | `/chat/stream` | SSE token streaming |
| POST | `/documents/ingest` | PDF / text upload → RAG |
| POST | `/feedback` | Thumbs up/down |
| GET | `/sessions/{id}/history` | Conversation history |
| GET | `/goals` | Active extracted goals |
| GET | `/cloud/sessions` | Cross-device session sync |
| POST | `/flashcards/generate` | Generate Q&A flashcards |
| POST | `/quiz/generate` | Generate MCQ quiz |
| POST | `/essay/feedback` | Writing feedback |
| POST | `/exam/plan` | Day-by-day study plan |
| GET | `/streak` | Daily learning streak |
| GET | `/progress` | Quiz avg, flashcard count |
| GET | `/usage` | Token usage stats |
| GET | `/health` | Liveness probe |

---

## Project Structure

```
├── agent/          # LangGraph pipeline (planner, executor, reflector)
│   ├── graph.py        # Main agent graph
│   ├── cognitive_load.py
│   ├── context_drift.py
│   ├── goals.py
│   ├── learning_tools.py
│   ├── proactive.py
│   └── skills.py
├── api/            # FastAPI routes, auth, cache, rate limiting
├── frontend/       # Next.js 16 application
│   ├── app/            # App Router pages
│   ├── components/     # React components
│   └── lib/            # API client, auth, streaming
├── input/          # Emotion detector, Whisper, LLaVA adapters
├── llm/            # LLM backends + prompt builder
├── memory/         # Working, graph, RAG, lesson buffer, decay, reranker
├── persona/        # Archetype, ZPD, preference learner
├── quality/        # Confidence, hallucination, LLM-as-judge
├── config.py       # Pydantic settings
├── db.py           # asyncpg pool
├── main.py         # FastAPI app entry point
├── models.py       # Shared Pydantic models
└── supabase_schema.sql
```

---

## License

MIT
