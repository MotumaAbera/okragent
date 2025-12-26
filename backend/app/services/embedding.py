"""Embedding provider abstraction."""
from typing import List, Dict
from langchain_openai import OpenAIEmbeddings
from app.config import config
from app.utils.logger import logger


class EmbeddingProvider:
    """Abstract embedding provider."""
    
    def __init__(self):
        """Initialize OpenAI embeddings."""
        if not config.openai_api_key:
            raise ValueError("OPENAI_API_KEY is required for embeddings")
        
        self.embedder = OpenAIEmbeddings(
            openai_api_key=config.openai_api_key,
            model="text-embedding-3-small"
        )
        logger.info("[embedding] Initialized OpenAI embeddings (text-embedding-3-small)")
    
    def compose_embedding_text(self, chunk_text: str, metadata: Dict[str, any]) -> str:
        """
        Compose text for embedding with metadata context.
        
        Template:
        Title: {title}
        DocFamily: {doc_family}
        Mode: {mode}
        Framework: {framework}
        PolicyScope: {policy_scope}
        ReasonCodes: {comma-separated reason_codes}
        Text: \"\"\"{chunk_text}\"\"\"
        
        Args:
            chunk_text: The actual chunk text
            metadata: Metadata dictionary
            
        Returns:
            Composed text for embedding
        """
        reason_codes_str = ", ".join(metadata.get("reason_codes", [])) if metadata.get("reason_codes") else "none"
        
        template = f"""Title: {metadata.get('title', 'Unknown')}
DocFamily: {metadata.get('doc_family', 'unknown')}
Mode: {metadata.get('mode', 'unknown')}
Framework: {metadata.get('framework', 'GENERAL')}
PolicyScope: {metadata.get('policy_scope', 'general')}
ReasonCodes: {reason_codes_str}
Text: \"\"\"{chunk_text}\"\"\""""
        
        return template
    
    async def embed_texts(self, texts: List[str], batch_size: int = 10) -> List[List[float]]:
        """
        Generate embeddings for a list of texts with batching.
        
        Args:
            texts: List of texts to embed
            batch_size: Batch size for API calls
            
        Returns:
            List of embedding vectors
        """
        if not texts:
            return []
        
        all_vectors = []
        
        # Process in batches
        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]
            try:
                logger.info(f"[embedding] Generating embeddings for batch {i // batch_size + 1} ({len(batch)} texts)")
                vectors = await self.embedder.aembed_documents(batch)
                all_vectors.extend(vectors)
            except Exception as e:
                logger.error(f"[embedding] Failed to embed batch {i // batch_size + 1}", exc_info=e)
                raise Exception(f"Failed to generate embeddings: {str(e)}")
        
        logger.info(f"[embedding] Successfully generated {len(all_vectors)} embeddings")
        return all_vectors
    
    async def embed_query(self, query: str) -> List[float]:
        """
        Generate embedding for a query.
        
        Args:
            query: Query text
            
        Returns:
            Embedding vector
        """
        try:
            vector = await self.embedder.aembed_query(query)
            return vector
        except Exception as e:
            logger.error("[embedding] Failed to embed query", exc_info=e)
            raise Exception(f"Failed to generate query embedding: {str(e)}")


# Global embedding provider instance
_embedding_provider: EmbeddingProvider = None


def get_embedding_provider() -> EmbeddingProvider:
    """Get or create the global embedding provider instance."""
    global _embedding_provider
    if _embedding_provider is None:
        _embedding_provider = EmbeddingProvider()
    return _embedding_provider

