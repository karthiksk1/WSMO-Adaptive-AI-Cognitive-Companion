"""
RAG Pipeline — pgvector-backed retrieval using Supabase rag_chunks table.
Replaces ChromaDB. Uses sentence-transformers for embeddings (384-dim).
"""
from __future__ import annotations

from sentence_transformers import SentenceTransformer

from config import settings
from db import get_db

_embedder: SentenceTransformer | None = None


def _get_embedder() -> SentenceTransformer:
    global _embedder
    if _embedder is None:
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedder


def _chunk(text: str, size: int = 400, overlap: int = 50) -> list[str]:
    words = text.split()
    chunks, i = [], 0
    while i < len(words):
        chunks.append(" ".join(words[i: i + size]))
        i += size - overlap
    return chunks


async def ingest_document(user_id: str, text: str, doc_id: str) -> int:
    chunks = _chunk(text)
    if not chunks:
        return 0

    embedder = _get_embedder()
    embeddings = embedder.encode(chunks).tolist()

    pool = await get_db()
    async with pool.acquire() as conn:
        # Delete old chunks for this doc first (re-ingest support)
        await conn.execute(
            "delete from rag_chunks where user_id=$1 and doc_id=$2", user_id, doc_id
        )
        await conn.executemany(
            """
            insert into rag_chunks (id, user_id, doc_id, chunk_index, content, embedding)
            values ($1,$2,$3,$4,$5,$6::vector)
            """,
            [
                (f"{doc_id}-{i}", user_id, doc_id, i, chunk, str(emb))
                for i, (chunk, emb) in enumerate(zip(chunks, embeddings))
            ],
        )
    return len(chunks)


async def retrieve(user_id: str, query: str, top_k: int | None = None) -> list[dict]:
    k = top_k or settings.rag_top_k
    embedder = _get_embedder()
    query_embedding = embedder.encode([query])[0].tolist()

    pool = await get_db()
    async with pool.acquire() as conn:
        # First try semantic search
        rows = await conn.fetch(
            """
            select content, doc_id, chunk_index,
                   embedding <=> $1::vector as distance
            from rag_chunks
            where user_id = $2
            order by distance asc
            limit $3
            """,
            str(query_embedding), user_id, k,
        )

        # If query is about a document/file and semantic results are poor, 
        # also fetch from the most recently uploaded doc
        if rows and rows[0]['distance'] > 0.7:
            recent_rows = await conn.fetch(
                """
                select content, doc_id, chunk_index, 0.5 as distance
                from rag_chunks
                where user_id = $1
                  and doc_id = (
                    select doc_id from rag_chunks 
                    where user_id = $1 
                    order by id desc limit 1
                  )
                order by chunk_index asc
                limit $2
                """,
                user_id, k,
            )
            if recent_rows:
                rows = recent_rows

    return [
        {"text": r["content"], "metadata": {"doc_id": r["doc_id"], "chunk_index": r["chunk_index"]}, "distance": r["distance"]}
        for r in rows
    ]
