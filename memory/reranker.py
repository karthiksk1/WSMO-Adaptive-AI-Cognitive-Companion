"""
Reranker — cross-encoder model that re-scores RAG chunks after retrieval.

After pgvector returns top-k chunks by cosine similarity,
the reranker scores each (query, chunk) pair together for better relevance.

Model: cross-encoder/ms-marco-MiniLM-L-6-v2 (fast, ~80MB)
"""
from __future__ import annotations

import logging

logger = logging.getLogger(__name__)

_reranker = None


def _get_reranker():
    global _reranker
    if _reranker is None:
        try:
            from sentence_transformers import CrossEncoder
            _reranker = CrossEncoder(
                "cross-encoder/ms-marco-MiniLM-L-6-v2",
                max_length=512,
                device="cpu",
            )
            logger.info("Reranker loaded: cross-encoder/ms-marco-MiniLM-L-6-v2")
        except Exception as e:
            logger.warning(f"Reranker not available: {e}")
            _reranker = None
    return _reranker


def rerank(query: str, chunks: list[dict], top_k: int = 5) -> list[dict]:
    """
    Re-score and reorder chunks using cross-encoder.
    Falls back to original order if reranker unavailable.

    Args:
        query: user query string
        chunks: list of {"text": ..., "metadata": ..., "distance": ...}
        top_k: how many to return after reranking

    Returns:
        Reranked and trimmed list of chunks
    """
    if not chunks:
        return chunks

    reranker = _get_reranker()
    if reranker is None:
        return chunks[:top_k]

    try:
        pairs = [(query, c["text"]) for c in chunks]
        scores = reranker.predict(pairs)

        # Attach scores and sort descending
        for i, chunk in enumerate(chunks):
            chunk["rerank_score"] = float(scores[i])

        reranked = sorted(chunks, key=lambda c: c.get("rerank_score", 0), reverse=True)
        return reranked[:top_k]
    except Exception as e:
        logger.warning(f"Reranking failed, using original order: {e}")
        return chunks[:top_k]
