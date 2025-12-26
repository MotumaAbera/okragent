"""Qdrant storage service for the embedding pipeline."""
# IMPORTANT: Apply SSL bypass BEFORE importing qdrant_client
import ssl
import os
from app.config import config

# Apply SSL bypass if configured (must be done before qdrant_client import)
if not config.qdrant_ssl_verify:
    ssl._create_default_https_context = ssl._create_unverified_context
    os.environ["PYTHONHTTPSVERIFY"] = "0"
    os.environ["CURL_CA_BUNDLE"] = ""
    os.environ["REQUESTS_CA_BUNDLE"] = ""
    try:
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
    except ImportError:
        pass

# Monkey-patch httpx if SSL verification is disabled
if not config.qdrant_ssl_verify:
    import httpx
    original_init = httpx.Client.__init__
    original_async_init = httpx.AsyncClient.__init__
    
    def patched_client_init(self, *args, **kwargs):
        kwargs['verify'] = False
        return original_init(self, *args, **kwargs)
    
    def patched_async_client_init(self, *args, **kwargs):
        kwargs['verify'] = False
        return original_async_init(self, *args, **kwargs)
    
    httpx.Client.__init__ = patched_client_init
    httpx.AsyncClient.__init__ = patched_async_client_init

import uuid
from typing import List, Dict, Any, Optional
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct, Filter, FieldCondition, MatchValue
from app.utils.logger import logger


class QdrantStore:
    """Qdrant storage manager for embedding pipeline."""
    
    def __init__(self, collection_name: str = "okr-pipeline-v2"):
        """
        Initialize Qdrant store.
        
        Args:
            collection_name: Name of the Qdrant collection to use
        """
        self.collection_name = collection_name
        
        if not config.qdrant_url:
            raise ValueError("QDRANT_URL is required")
        
        # Ensure URL has port 443 for HTTPS if not specified
        qdrant_url = config.qdrant_url
        if qdrant_url.startswith("https://") and ":443" not in qdrant_url and not qdrant_url.endswith(":443"):
            qdrant_url = qdrant_url.rstrip('/') + ":443"
        
        # Log SSL status
        if not config.qdrant_ssl_verify:
            logger.warn("[qdrant_store] SSL verification is DISABLED (development only)")
        
        # Initialize client
        self.client = QdrantClient(
            url=qdrant_url,
            api_key=config.qdrant_api_key if config.qdrant_api_key else None,
            timeout=60,
            prefer_grpc=False
        )
        
        logger.info(f"[qdrant_store] Initialized for collection {collection_name}", extra={
            "url": qdrant_url,
            "hasApiKey": bool(config.qdrant_api_key),
            "sslVerify": config.qdrant_ssl_verify
        })
    
    def ensure_collection(self, vector_size: int = 1536):
        """
        Ensure collection exists, create if it doesn't.
        
        Args:
            vector_size: Size of embedding vectors (default 1536 for text-embedding-3-small)
        """
        try:
            info = self.client.get_collection(self.collection_name)
            logger.info(f"[qdrant_store] Collection {self.collection_name} exists")
            
            # Check vector size compatibility
            vectors_config = info.config.params.vectors
            if isinstance(vectors_config, dict):
                existing_size = vectors_config.get("", {}).get("size")
            else:
                existing_size = getattr(vectors_config, 'size', None)
            
            if existing_size and existing_size != vector_size:
                logger.warn(f"[qdrant_store] Vector size mismatch (expected {vector_size}, got {existing_size})")
        
        except Exception as e:
            # Collection doesn't exist, create it
            if "not found" in str(e).lower() or "404" in str(e) or "does not exist" in str(e).lower():
                logger.info(f"[qdrant_store] Creating collection {self.collection_name}")
                self.client.create_collection(
                    collection_name=self.collection_name,
                    vectors_config=VectorParams(
                        size=vector_size,
                        distance=Distance.COSINE
                    )
                )
                logger.info(f"[qdrant_store] Created collection {self.collection_name}")
            else:
                logger.error(f"[qdrant_store] Failed to check collection", exc_info=e)
                raise Exception(f"Failed to verify Qdrant collection: {str(e)}")
    
    def upsert_chunks(
        self,
        doc_id: str,
        chunks: List[Dict[str, any]],
        vectors: List[List[float]],
        doc_metadata: Dict[str, any],
        batch_size: int = 100
    ) -> int:
        """
        Upsert chunks to Qdrant.
        
        Args:
            doc_id: Document ID
            chunks: List of chunk dictionaries
            vectors: List of embedding vectors (same length as chunks)
            doc_metadata: Document-level metadata
            batch_size: Batch size for upserts
            
        Returns:
            Number of points upserted
        """
        if len(chunks) != len(vectors):
            raise ValueError(f"Chunks ({len(chunks)}) and vectors ({len(vectors)}) count mismatch")
        
        # Ensure collection exists
        vector_size = len(vectors[0]) if vectors else 1536
        self.ensure_collection(vector_size)
        
        # Create points
        points = []
        for chunk, vector in zip(chunks, vectors):
            # Generate UUID for each chunk point
            # Store doc_id and chunk_index in payload for reference
            point_id = str(uuid.uuid4())
            
            payload = {
                # Document-level metadata
                "doc_id": doc_id,
                "title": doc_metadata.get("title", ""),
                "source_uri": doc_metadata.get("source_uri", ""),
                "source_system": doc_metadata.get("source_system", ""),
                "doc_family": doc_metadata.get("doc_family", ""),
                "mode": doc_metadata.get("mode", ""),
                "language": doc_metadata.get("language", "en"),
                "version": doc_metadata.get("version", "unknown"),
                "updated_at": doc_metadata.get("updated_at", ""),
                
                # Chunk-level metadata
                "chunk_index": chunk["chunk_index"],
                "chunk_text": chunk["chunk_text"],
                "heading_context": chunk.get("heading_context", ""),
                "framework": chunk.get("framework", "GENERAL"),
                "policy_scope": chunk.get("policy_scope", "general"),
                "reason_codes": chunk.get("reason_codes", []),
                "pillar_id": chunk.get("pillar_id"),
                
                # Type marker
                "type": "knowledge_chunk"
            }
            
            points.append(PointStruct(
                id=point_id,
                vector=vector,
                payload=payload
            ))
        
        # Upsert in batches
        total_upserted = 0
        for i in range(0, len(points), batch_size):
            batch = points[i:i + batch_size]
            try:
                logger.info(f"[qdrant_store] Upserting batch {i // batch_size + 1} ({len(batch)} points)")
                self.client.upsert(
                    collection_name=self.collection_name,
                    points=batch,
                    wait=True
                )
                total_upserted += len(batch)
            except Exception as e:
                logger.error(f"[qdrant_store] Failed to upsert batch {i // batch_size + 1}", exc_info=e)
                raise Exception(f"Failed to upsert batch to Qdrant: {str(e)}")
        
        logger.info(f"[qdrant_store] Successfully upserted {total_upserted} points for doc {doc_id}")
        return total_upserted
    
    def search(
        self,
        query_vector: List[float],
        top_k: int = 5,
        filters: Optional[Dict[str, any]] = None
    ) -> List[Dict[str, any]]:
        """
        Search Qdrant collection.
        
        Args:
            query_vector: Query embedding vector
            top_k: Number of results to return
            filters: Optional filters (doc_family, mode, framework, policy_scope)
            
        Returns:
            List of search results with score and payload
        """
        # Build Qdrant filter
        qdrant_filter = None
        if filters:
            must_conditions = []
            
            # Handle list filters (match any)
            for field in ["doc_family", "mode", "framework", "policy_scope"]:
                if field in filters and filters[field]:
                    values = filters[field] if isinstance(filters[field], list) else [filters[field]]
                    if values:
                        # For multiple values, use should (OR)
                        if len(values) == 1:
                            must_conditions.append(
                                FieldCondition(key=field, match=MatchValue(value=values[0]))
                            )
                        else:
                            # For multiple values, we need to use should conditions
                            # This is a simplified approach - may need adjustment based on Qdrant version
                            for value in values:
                                must_conditions.append(
                                    FieldCondition(key=field, match=MatchValue(value=value))
                                )
            
            if must_conditions:
                qdrant_filter = Filter(must=must_conditions)
        
        try:
            search_results = self.client.search(
                collection_name=self.collection_name,
                query_vector=query_vector,
                limit=top_k,
                query_filter=qdrant_filter,
                with_payload=True
            )
            
            results = []
            for hit in search_results:
                chunk_text = hit.payload.get("chunk_text", "") if hit.payload else ""
                snippet = chunk_text[:200] + "..." if len(chunk_text) > 200 else chunk_text
                
                results.append({
                    "score": hit.score,
                    "chunk_id": hit.id,
                    "snippet": snippet,
                    "payload": hit.payload
                })
            
            logger.info(f"[qdrant_store] Search returned {len(results)} results")
            return results
        
        except Exception as e:
            logger.error("[qdrant_store] Search failed", exc_info=e)
            raise Exception(f"Qdrant search failed: {str(e)}")
    
    def delete_by_doc_id(self, doc_id: str):
        """
        Delete all chunks for a document.
        
        Args:
            doc_id: Document ID to delete
        """
        try:
            self.client.delete(
                collection_name=self.collection_name,
                points_selector=Filter(
                    must=[
                        FieldCondition(key="doc_id", match=MatchValue(value=doc_id))
                    ]
                ),
                wait=True
            )
            logger.info(f"[qdrant_store] Deleted all chunks for doc {doc_id}")
        except Exception as e:
            logger.error(f"[qdrant_store] Failed to delete doc {doc_id}", exc_info=e)
            raise Exception(f"Failed to delete document: {str(e)}")


# Global store instance
_qdrant_store: Optional[QdrantStore] = None


def get_qdrant_store() -> QdrantStore:
    """Get or create the global Qdrant store instance."""
    global _qdrant_store
    if _qdrant_store is None:
        _qdrant_store = QdrantStore()
    return _qdrant_store

