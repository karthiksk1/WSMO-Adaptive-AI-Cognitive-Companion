-- Run this in your Supabase SQL editor once to set up all tables.

-- Enable pgvector for RAG embeddings (replaces ChromaDB)
create extension if not exists vector;

-- ── User Profiles (persona, ZPD, preferences) ────────────────────────────────
create table if not exists user_profiles (
    user_id        text primary key,
    archetype      text,
    mastery_score  float default 0.0,
    preferences    jsonb default '{}'::jsonb,
    updated_at     timestamptz default now()
);

-- ── Working Memory (conversation turns per session) ───────────────────────────
create table if not exists working_memory (
    session_id  text primary key,
    turns       jsonb default '[]'::jsonb,
    updated_at  timestamptz default now()
);

-- ── Graph Memory (entity/relationship triples) ────────────────────────────────
create table if not exists graph_memory (
    memory_id           text primary key default gen_random_uuid()::text,
    user_id             text not null,
    type                text not null,
    entity              text not null,
    relation            text,
    target              text,
    decay_score         float default 1.0,
    stability_factor    float default 2.0,
    is_stale            boolean default false,
    created_at          timestamptz default now(),
    last_reinforced_at  timestamptz,
    source_turn_id      text,
    unique (user_id, entity, relation, target)
);
create index if not exists idx_graph_memory_user on graph_memory(user_id);
create index if not exists idx_graph_memory_entity on graph_memory using gin(to_tsvector('english', entity));

-- ── Lesson Buffer (Reflexion lessons per user) ────────────────────────────────
create table if not exists lesson_buffer (
    lesson_id       text primary key default gen_random_uuid()::text,
    user_id         text not null,
    lesson_text     text not null,
    source_turn_id  text not null,
    timestamp       timestamptz default now(),
    topic_tags      text[] default '{}'
);
create index if not exists idx_lesson_buffer_user on lesson_buffer(user_id, timestamp desc);

-- ── RAG Document Chunks (replaces ChromaDB, uses pgvector) ───────────────────
create table if not exists rag_chunks (
    id          text primary key,
    user_id     text not null,
    doc_id      text not null,
    chunk_index int not null,
    content     text not null,
    embedding   vector(384)   -- all-MiniLM-L6-v2 produces 384-dim vectors
);
create index if not exists idx_rag_chunks_user on rag_chunks(user_id);
create index if not exists idx_rag_chunks_embedding
    on rag_chunks using ivfflat (embedding vector_cosine_ops)
    with (lists = 100);

-- ── Goals Table ───────────────────────────────────────────────────────────────
create table if not exists goals (
    id              bigserial primary key,
    user_id         text not null,
    goal_text       text not null,
    deadline        text,
    topic           text default 'general',
    status          text default 'active',  -- active | completed | overdue
    source_turn_id  text,
    created_at      timestamptz default now()
);
create index if not exists idx_goals_user on goals(user_id, status);

-- ── Cloud Sessions (sync across devices) ─────────────────────────────────────
create table if not exists cloud_sessions (
    session_id  text not null,
    user_id     text not null,
    title       text not null,
    created_at  timestamptz default now(),
    primary key (session_id, user_id)
);
create index if not exists idx_cloud_sessions_user on cloud_sessions(user_id, created_at desc);

-- ── Token Usage Tracking ──────────────────────────────────────────────────────
create table if not exists token_usage (
    id         bigserial primary key,
    user_id    text not null,
    tokens     int default 0,
    created_at timestamptz default now()
);
create index if not exists idx_token_usage_user on token_usage(user_id, created_at desc);

-- ── Flashcards ────────────────────────────────────────────────────────────────
create table if not exists flashcards (
    id          bigserial primary key,
    user_id     text not null,
    doc_id      text,
    question    text not null,
    answer      text not null,
    topic       text default 'general',
    created_at  timestamptz default now()
);
create index if not exists idx_flashcards_user on flashcards(user_id, created_at desc);

-- ── Quiz Results ──────────────────────────────────────────────────────────────
create table if not exists quiz_results (
    id          bigserial primary key,
    user_id     text not null,
    topic       text not null,
    score       int default 0,
    total       int default 0,
    weak_spots  jsonb default '[]'::jsonb,
    created_at  timestamptz default now()
);
create index if not exists idx_quiz_results_user on quiz_results(user_id, created_at desc);

-- ── Learning Streaks ──────────────────────────────────────────────────────────
create table if not exists learning_streaks (
    user_id         text primary key,
    current_streak  int default 0,
    longest_streak  int default 0,
    last_active     date default current_date,
    total_sessions  int default 0,
    updated_at      timestamptz default now()
);
