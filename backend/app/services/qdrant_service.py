"""Qdrant vector database service for SSOT retrieval and knowledge management."""
# IMPORTANT: SSL verification must be disabled BEFORE importing qdrant_client
# because qdrant_client imports httpx which uses SSL
import ssl
import os

# Load config first to check SSL setting
from app.config import config

# Disable SSL verification globally if configured (MUST be done before importing httpx/qdrant_client)
if not config.qdrant_ssl_verify:
    # Patch SSL context to disable verification - must happen before httpx import
    ssl._create_default_https_context = ssl._create_unverified_context
    # Set environment variables
    os.environ["PYTHONHTTPSVERIFY"] = "0"
    os.environ["CURL_CA_BUNDLE"] = ""
    os.environ["REQUESTS_CA_BUNDLE"] = ""
    # Also disable for urllib3
    try:
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
    except ImportError:
        pass

# Now import other modules
import uuid
from typing import List, Dict, Any, Optional
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError

# Import httpx first and patch it if SSL verification is disabled
if not config.qdrant_ssl_verify:
    import httpx
    # Monkey-patch httpx to disable SSL verification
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

from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct, Filter, FieldCondition, MatchValue
from langchain_openai import OpenAIEmbeddings
from app.utils.logger import logger

client: Optional[QdrantClient] = None

# Initialize Qdrant client
if config.qdrant_url:
    is_cloud = not ("localhost" in config.qdrant_url or "127.0.0.1" in config.qdrant_url)
    timeout = 60 if is_cloud else 10
    
    logger.info(f"[qdrant] Initializing Qdrant client for {config.qdrant_url}", extra={
        "hasApiKey": bool(config.qdrant_api_key),
        "apiKeyLength": len(config.qdrant_api_key) if config.qdrant_api_key else 0,
        "sslVerify": config.qdrant_ssl_verify
    })
    
    # Log SSL verification status
    if not config.qdrant_ssl_verify:
        logger.warn("[qdrant] SSL verification is DISABLED - this should only be used for development/testing")
    
    try:
        client = QdrantClient(
            url=config.qdrant_url,
            api_key=config.qdrant_api_key if config.qdrant_api_key else None,
            timeout=timeout,
            prefer_grpc=False,
            # Note: qdrant-client uses httpx internally, and we can't directly pass verify=False
            # But we've set environment variables above to disable SSL verification if needed
        )
        
        if is_cloud:
            logger.info("[qdrant] Cloud deployment detected - using extended timeouts (60s)")
        if not config.qdrant_api_key:
            logger.warn("[qdrant] No API key provided - this may cause authentication failures")
    except Exception as e:
        logger.error(f"[qdrant] Failed to initialize Qdrant client: {e}", exc_info=e)
        client = None
else:
    logger.warn("QDRANT_URL not provided; SSOT retrieval will fail.")


def create_embedder():
    """Create OpenAI embeddings instance."""
    if not config.openai_api_key:
        logger.warn("OPENAI_API_KEY missing; embeddings disabled.")
        return None
    return OpenAIEmbeddings(
        openai_api_key=config.openai_api_key,
        model="text-embedding-3-small"
    )


async def embed_query(text: str) -> Optional[List[float]]:
    """Generate embedding for a query text."""
    embedder = create_embedder()
    if not embedder:
        return None
    try:
        # Use async embedding method
        vector = await embedder.aembed_query(text)
        return vector
    except Exception as e:
        logger.error("Embedding failed", exc_info=e)
        return None


def ensure_collection(vector_size: int) -> bool:
    """Ensure Qdrant collection exists, create if it doesn't."""
    if not client:
        raise Exception("Qdrant client is not configured. Please set QDRANT_URL environment variable.")
    
    is_cloud = not ("localhost" in config.qdrant_url or "127.0.0.1" in config.qdrant_url)
    timeout_seconds = 30 if is_cloud else 10
    
    collection_name = config.qdrant_collection
    
    def check_collection():
        """Check if collection exists."""
        return client.get_collection(collection_name)
    
    def create_collection():
        """Create collection."""
        return client.create_collection(
            collection_name=collection_name,
            vectors_config=VectorParams(
                size=vector_size,
                distance=Distance.COSINE
            )
        )
    
    try:
        logger.info(f"[ensureCollection] Checking if collection {collection_name} exists (timeout: {timeout_seconds}s)", extra={
            "hasApiKey": bool(config.qdrant_api_key)
        })
        
        # Use ThreadPoolExecutor with timeout for get_collection
        with ThreadPoolExecutor(max_workers=1) as executor:
            future = executor.submit(check_collection)
            try:
                info = future.result(timeout=timeout_seconds)
            except FuturesTimeoutError:
                raise Exception(f"Qdrant connection timeout after {timeout_seconds}s while checking collection. Please verify Qdrant is accessible at {config.qdrant_url}.")
        
        # Extract existing vector size safely (handles object or dict forms)
        existing_size = None
        vectors_cfg = getattr(info.config.params, "vectors", None)
        if vectors_cfg:
            try:
                existing_size = getattr(vectors_cfg, "size", None)
            except Exception:
                existing_size = None
        if existing_size is None and isinstance(vectors_cfg, dict):
            first = next(iter(vectors_cfg.values()), None)
            if first is not None:
                if isinstance(first, dict):
                    existing_size = first.get("size")
                else:
                    existing_size = getattr(first, "size", None)
        
        if existing_size and existing_size != vector_size:
            logger.warn(f"Qdrant collection vector size mismatch (expected {vector_size}, got {existing_size})")
        
        logger.info(f"[ensureCollection] Collection {collection_name} exists")
        return True
    except FuturesTimeoutError:
        raise Exception(f"Qdrant connection timeout after {timeout_seconds}s. Please verify Qdrant is accessible at {config.qdrant_url}.")
    except Exception as e:
        # Collection doesn't exist, create it
        error_str = str(e).lower()
        if "not found" in error_str or "404" in error_str or "does not exist" in error_str:
            try:
                logger.info(f"[ensureCollection] Creating collection {collection_name}")
                with ThreadPoolExecutor(max_workers=1) as executor:
                    future = executor.submit(create_collection)
                    try:
                        future.result(timeout=timeout_seconds)
                    except FuturesTimeoutError:
                        raise Exception(f"Qdrant connection timeout after {timeout_seconds}s while creating collection. Please verify Qdrant is accessible at {config.qdrant_url}.")
                logger.info(f"[ensureCollection] Created Qdrant collection {collection_name}")
                return True
            except Exception as create_error:
                error_msg = str(create_error)
                logger.error(f"[ensureCollection] Failed to create collection", exc_info=create_error)
                
                if "timeout" in error_msg.lower() or "connection" in error_msg.lower() or isinstance(create_error, FuturesTimeoutError):
                    raise Exception(
                        f"Cannot connect to Qdrant server at {config.qdrant_url}. "
                        f"Please verify: (1) Qdrant is running, (2) URL is correct, "
                        f"(3) Network/firewall allows connections, (4) SSL certificate is valid, (5) API key is correct. "
                        f"Original error: {error_msg}"
                    )
                raise Exception(f"Failed to create Qdrant collection: {error_msg}")
        else:
            error_msg = str(e)
            logger.error(f"[ensureCollection] Failed to inspect collection", exc_info=e)
            
            if "timeout" in error_msg.lower() or "connection" in error_msg.lower() or isinstance(e, FuturesTimeoutError):
                raise Exception(
                    f"Cannot connect to Qdrant server at {config.qdrant_url}. "
                    f"Please verify: (1) Qdrant is running, (2) URL is correct, "
                    f"(3) Network/firewall allows connections, (4) SSL certificate is valid, (5) API key is correct. "
                    f"Original error: {error_msg}"
                )
            raise Exception(f"Failed to connect to Qdrant: {error_msg}")


async def fetch_ssot(context: Dict[str, Any], limit: int = 5) -> List[Dict[str, Any]]:
    """Fetch SSOT documents from Qdrant based on context."""
    if not client:
        logger.error("Qdrant client not initialized - QDRANT_URL not configured")
        raise Exception("Qdrant client is not configured. Please set QDRANT_URL environment variable.")
    
    query_text = f"role: {context.get('role', '')} | orgUnit: {context.get('orgUnit', '')} | mode: {context.get('mode', '')} | managerKrs: {'; '.join(context.get('managerKrs', []))}"
    
    vector = await embed_query(query_text)
    if not vector:
        logger.error("Embedding unavailable - OPENAI_API_KEY may be missing or invalid")
        raise Exception("Cannot generate embeddings for SSOT search. Please ensure OPENAI_API_KEY is configured.")
    
    try:
        search_results = client.search(
            collection_name=config.qdrant_collection,
            query_vector=vector,
            limit=limit,
            with_payload=True
        )
        
        results = [
            {
                "title": hit.payload.get("title", "SSOT Document") if hit.payload else "SSOT Document",
                "content": hit.payload.get("content", "") if hit.payload else "",
                "score": hit.score or 0.0
            }
            for hit in search_results
        ]
        
        if not results:
            logger.warn("Qdrant search returned no results - collection may be empty")
            raise Exception("No SSOT documents found in Qdrant. Please ensure knowledge documents have been ingested.")
        
        return results
    except Exception as e:
        error_msg = str(e)
        logger.error("Qdrant search failed", exc_info=e)
        
        if "embeddings" in error_msg or "SSOT documents" in error_msg:
            raise
        raise Exception(f"Cannot connect to Qdrant vector database: {error_msg}")


async def search_knowledge(query: str, limit: int = 5) -> List[Dict[str, Any]]:
    """Semantic search over knowledge documents."""
    if not client:
        logger.error("Qdrant client not initialized - QDRANT_URL not configured")
        raise Exception("Qdrant client is not configured. Please set QDRANT_URL environment variable.")
    
    if not query or not query.strip():
        raise Exception("Query text is required for search.")
    
    vector = await embed_query(query)
    if not vector:
        logger.error("Embedding unavailable - OPENAI_API_KEY may be missing or invalid")
        raise Exception("Cannot generate embeddings for search. Please ensure OPENAI_API_KEY is configured.")
    
    try:
        search_results = client.search(
            collection_name=config.qdrant_collection,
            query_vector=vector,
            limit=limit,
            with_payload=True
        )
        
        return [
            {
                "id": hit.id,
                "score": hit.score or 0.0,
                "title": hit.payload.get("title") if hit.payload else None,
                "content": hit.payload.get("content") if hit.payload else None,
                "source": hit.payload.get("source") if hit.payload else None,
                "createdAt": hit.payload.get("createdAt") if hit.payload else None,
                "payload": hit.payload,
            }
            for hit in search_results
        ]
    except Exception as e:
        error_msg = str(e)
        logger.error("[searchKnowledge] Qdrant search failed", exc_info=e)
        raise Exception(f"Cannot connect to Qdrant vector database: {error_msg}")


async def ingest_knowledge_docs(documents: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Ingest knowledge documents into Qdrant."""
    if not client:
        error_msg = "Qdrant client is not configured. Please set QDRANT_URL environment variable."
        logger.error(f"[ingestKnowledgeDocs] {error_msg}")
        raise Exception(error_msg)
    
    logger.info(f"[ingestKnowledgeDocs] Received {len(documents)} documents for processing")
    
    valid_docs = [
        {
            **doc,
            "id": doc.get("id") or str(uuid.uuid4()),
            "createdAt": doc.get("createdAt") or "",
            "source": doc.get("source") or "user"
        }
        for doc in documents
        if doc.get("content") and doc.get("title")
    ]
    
    if not valid_docs:
        error_msg = "No valid documents provided. Documents must have both title and content."
        logger.error(f"[ingestKnowledgeDocs] {error_msg}")
        raise Exception(error_msg)
    
    logger.info(f"[ingestKnowledgeDocs] Processing {len(valid_docs)} valid documents")
    
    embedder = create_embedder()
    if not embedder:
        error_msg = "OpenAI API key is missing or invalid. Cannot generate embeddings."
        logger.error(f"[ingestKnowledgeDocs] {error_msg}")
        raise Exception(error_msg)
    
    try:
        logger.info("[ingestKnowledgeDocs] Generating embeddings...")
        texts = [f"{doc['title']}\n{doc['content']}" for doc in valid_docs]
        logger.debug(f"[ingestKnowledgeDocs] Embedding {len(texts)} texts")
        vectors = await embedder.aembed_documents(texts)
        logger.info(f"[ingestKnowledgeDocs] Successfully generated {len(vectors)} embeddings of size {len(vectors[0]) if vectors else 0}")
    except Exception as e:
        error_msg = f"Unable to embed knowledge documents: {str(e)}"
        logger.error(f"[ingestKnowledgeDocs] {error_msg}", exc_info=e)
        raise Exception(error_msg)
    
    vector_size = len(vectors[0]) if vectors else None
    if not vector_size or len(vectors) != len(valid_docs):
        logger.error("[ingestKnowledgeDocs] Invalid embedding results")
        raise Exception("Invalid embedding results. Expected embeddings for all documents.")
    
    try:
        ensure_collection(vector_size)
    except Exception as e:
        logger.error("[ingestKnowledgeDocs] Failed to ensure collection", exc_info=e)
        raise Exception(f"Failed to create or verify Qdrant collection: {str(e)}")
    
    points = [
        PointStruct(
            id=doc["id"],
            vector=vectors[idx],
            payload={
                "title": doc["title"],
                "content": doc["content"],
                "source": doc["source"],
                "createdAt": doc["createdAt"],
                "type": "knowledge"
            }
        )
        for idx, doc in enumerate(valid_docs)
    ]
    
    try:
        logger.info(f"[ingestKnowledgeDocs] Upserting {len(points)} points to Qdrant")
        client.upsert(
            collection_name=config.qdrant_collection,
            points=points,
            wait=True
        )
        logger.info(f"[ingestKnowledgeDocs] Successfully inserted {len(points)} documents")
        
        return {
            "inserted": len(points),
            "documents": [{"id": p.id, "title": p.payload.get("title")} for p in points]
        }
    except Exception as e:
        error_msg = str(e)
        logger.error("[ingestKnowledgeDocs] Qdrant upsert failed", exc_info=e)
        
        if "timeout" in error_msg.lower() or "connection" in error_msg.lower():
            raise Exception(
                f"Cannot connect to Qdrant server at {config.qdrant_url} to write documents. "
                f"Please verify: (1) Qdrant is running, (2) URL is correct, "
                f"(3) Network/firewall allows connections, (4) SSL certificate is valid. "
                f"Original error: {error_msg}"
            )
        raise Exception(f"Failed to write documents to Qdrant: {error_msg}")


async def delete_knowledge_doc(doc_id: str) -> Dict[str, Any]:
    """Delete a single knowledge document from Qdrant."""
    if not client:
        logger.error("Qdrant client unavailable; cannot delete document.")
        raise Exception("Qdrant client is not configured. Please set QDRANT_URL environment variable.")
    
    if not doc_id:
        raise Exception("Document ID is required for deletion.")
    
    try:
        logger.info(f"[deleteKnowledgeDoc] Deleting document {doc_id}")
        client.delete(
            collection_name=config.qdrant_collection,
            points_selector=[doc_id],
            wait=True
        )
        logger.info(f"[deleteKnowledgeDoc] Successfully deleted document {doc_id}")
        return {"deleted": True, "id": doc_id}
    except Exception as e:
        error_msg = str(e)
        logger.error("[deleteKnowledgeDoc] Failed to delete document", exc_info=e)
        
        if "not found" in error_msg.lower() or "404" in error_msg:
            logger.warn(f"[deleteKnowledgeDoc] Document {doc_id} not found (may already be deleted)")
            return {"deleted": True, "id": doc_id, "note": "Document was not found in Qdrant"}
        
        raise Exception(f"Failed to delete document from Qdrant: {error_msg}")


async def delete_all_knowledge_docs() -> Dict[str, Any]:
    """Delete all knowledge documents from Qdrant."""
    if not client:
        logger.error("Qdrant client unavailable; cannot delete documents.")
        raise Exception("Qdrant client is not configured. Please set QDRANT_URL environment variable.")
    
    try:
        logger.info("[deleteAllKnowledgeDocs] Deleting all knowledge documents")
        client.delete(
            collection_name=config.qdrant_collection,
            points_selector=Filter(
                must=[
                    FieldCondition(
                        key="type",
                        match=MatchValue(value="knowledge")
                    )
                ]
            ),
            wait=True
        )
        logger.info("[deleteAllKnowledgeDocs] Successfully deleted all knowledge documents")
        return {"deleted": True, "count": "all"}
    except Exception as e:
        logger.error("[deleteAllKnowledgeDocs] Failed to delete documents", exc_info=e)
        raise Exception(f"Failed to delete documents from Qdrant: {str(e)}")


async def test_collection(collection_name: Optional[str] = None) -> Dict[str, Any]:
    """Test Qdrant collection connection and retrieve sample data."""
    if not client:
        logger.error("Qdrant client unavailable; cannot test collection.")
        raise Exception("Qdrant client is not configured. Please set QDRANT_URL environment variable.")
    
    collection = collection_name or config.qdrant_collection
    
    try:
        logger.info(f"[testCollection] Testing connection to collection {collection}", extra={
            "hasApiKey": bool(config.qdrant_api_key)
        })
        
        info = client.get_collection(collection)
        points_count = info.points_count
        vectors_count = info.vectors_count
        
        logger.info(f"[testCollection] Successfully connected to collection {collection}", extra={
            "pointsCount": points_count,
            "vectorsCount": vectors_count
        })
        
        sample_points = []
        if points_count > 0:
            try:
                scroll_result = client.scroll(
                    collection_name=collection,
                    limit=min(3, points_count),
                    with_payload=True,
                    with_vectors=False
                )
                sample_points = [
                    {"id": point.id, "payload": point.payload}
                    for point in scroll_result[0]
                ]
            except Exception as scroll_error:
                logger.warn("[testCollection] Could not retrieve sample points", exc_info=scroll_error)
        
        # Extract vector configuration safely (handles both object and dict responses)
        vector_size = None
        vector_distance = None
        vectors_cfg = getattr(info.config.params, "vectors", None)
        if vectors_cfg:
            try:
                # Case 1: VectorParams-like object
                vector_size = getattr(vectors_cfg, "size", None)
                if getattr(vectors_cfg, "distance", None):
                    vector_distance = str(getattr(vectors_cfg, "distance"))
            except Exception:
                pass
        if (vector_size is None and vector_distance is None) and isinstance(vectors_cfg, dict):
            # Case 2: dict mapping -> VectorParams or dict
            first = next(iter(vectors_cfg.values()), None)
            if first is not None:
                if isinstance(first, dict):
                    vector_size = first.get("size")
                    if first.get("distance"):
                        vector_distance = str(first.get("distance"))
                else:
                    # VectorParams-like object inside dict
                    vector_size = getattr(first, "size", None)
                    if getattr(first, "distance", None):
                        vector_distance = str(getattr(first, "distance"))

        return {
            "status": "connected",
            "collection": collection,
            "url": config.qdrant_url,
            "pointsCount": points_count,
            "vectorsCount": vectors_count,
            "collectionStatus": getattr(info, "status", None),
            "vectorConfig": {
                "size": vector_size,
                "distance": vector_distance
            },
            "samplePoints": sample_points,
            "message": f"Successfully connected to Qdrant collection '{collection}'."
        }
    except Exception as e:
        error_msg = str(e)
        logger.error("[testCollection] Failed to test collection connection", exc_info=e)
        
        if "timeout" in error_msg.lower() or "connection" in error_msg.lower():
            raise Exception(
                f"Cannot connect to Qdrant server at {config.qdrant_url} to test collection {collection}. "
                f"Please verify: (1) Qdrant is running and accessible, (2) The URL is correct, "
                f"(3) Network/firewall allows connections, (4) SSL certificate is valid (for HTTPS), (5) API key is correct. "
                f"Original error: {error_msg}"
            )
        
        raise Exception(f"Failed to test Qdrant collection: {error_msg}")

