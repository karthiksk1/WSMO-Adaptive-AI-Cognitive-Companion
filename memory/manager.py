"""
Memory Manager — unified interface that pulls from all four memory types.
"""
from __future__ import annotations

import re

from models import MemoryContext
from memory import working, graph_memory, rag
from memory.reranker import rerank


class MemoryManager:

    async def retrieve(
        self,
        session_id: str,
        user_id: str,
        query: str,
    ) -> MemoryContext:
        import asyncio

        # For document-related queries, extract meaningful keywords for better RAG match
        rag_query = query
        upload_keywords = ["uploaded", "document", "pdf", "file", "summarize", "summary", "contains", "about"]
        if any(kw in query.lower() for kw in upload_keywords):
            # Pull content words (4+ chars) from the query — better embedding match
            words = re.findall(r'\b[a-zA-Z]{4,}\b', query)
            if words:
                rag_query = " ".join(words[:15])

        working_turns, graph_nodes, rag_chunks = await asyncio.gather(
            working.get_turns(session_id),
            graph_memory.query_nodes(user_id, query),
            rag.retrieve(user_id, rag_query),
        )

        # Rerank RAG chunks for better relevance
        if rag_chunks:
            rag_chunks = rerank(query, rag_chunks, top_k=5)

        return MemoryContext(
            graph_nodes=graph_nodes,
            rag_chunks=rag_chunks,
            working_memory=working_turns,
        )

    async def store_turn(self, session_id: str, role: str, content: str) -> None:
        await working.append_turn(session_id, role, content)
