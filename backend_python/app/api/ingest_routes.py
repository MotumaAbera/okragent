"""Ingestion API routes following the new pipeline."""
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from typing import List, Optional
from app.services.normalize import normalize_text
from app.services.chunking import structure_aware_chunking
from app.services.inference import infer_doc_metadata, infer_chunk_metadata
from app.services.embedding import get_embedding_provider
from app.services.qdrant_store import get_qdrant_store
from app.config import config
from app.utils.logger import logger

router = APIRouter()


@router.post("/ingest/files")
async def ingest_files(
    files: List[UploadFile] = File(...),
    source_system: str = Form(..., description="Source system: ssot | draft | upload"),
    doc_family: str = Form(..., description="Doc family: rules | pillars | examples"),
    mode: str = Form(..., description="Mode: validate | build | both")
):
    """
    Ingest files: normalize → chunk → infer metadata → embed → upsert to Qdrant.
    
    Pipeline per file:
    1. Read file text
    2. Normalize/clean
    3. Structure-aware chunking
    4. Infer document + chunk metadata
    5. Generate embeddings with composed text
    6. Upsert to Qdrant
    
    Returns per-file summary with doc_id, filename, chunks_count, upserted_count.
    """
    # Validate inputs
    valid_sources = ["ssot", "draft", "upload"]
    valid_families = ["rules", "pillars", "examples"]
    valid_modes = ["validate", "build", "both"]
    
    if source_system not in valid_sources:
        raise HTTPException(status_code=400, detail=f"source_system must be one of {valid_sources}")
    if doc_family not in valid_families:
        raise HTTPException(status_code=400, detail=f"doc_family must be one of {valid_families}")
    if mode not in valid_modes:
        raise HTTPException(status_code=400, detail=f"mode must be one of {valid_modes}")
    
    logger.info(f"[ingest/files] Received {len(files)} files", extra={
        "source_system": source_system,
        "doc_family": doc_family,
        "mode": mode
    })
    
    # Get services
    embedding_provider = get_embedding_provider()
    qdrant_store = get_qdrant_store()
    
    results = []
    
    for upload_file in files:
        try:
            # 1. Read file
            content = await upload_file.read()
            text = content.decode('utf-8', errors='ignore')
            filename = upload_file.filename or "unknown.txt"
            
            logger.info(f"[ingest/files] Processing file: {filename}")
            
            # 2. Normalize
            clean_text = normalize_text(text, keep_code_blocks=True)
            
            if not clean_text or len(clean_text) < 50:
                logger.warn(f"[ingest/files] Skipping {filename}: too short after normalization")
                results.append({
                    "filename": filename,
                    "status": "skipped",
                    "reason": "Text too short after normalization"
                })
                continue
            
            # 3. Chunk
            chunks = structure_aware_chunking(
                clean_text,
                target_size=config.chunk_size,
                overlap=config.chunk_overlap,
                max_size=config.chunk_max_size,
                min_size=config.chunk_min_size
            )
            
            logger.info(f"[ingest/files] Generated {len(chunks)} chunks for {filename}")
            
            if not chunks:
                logger.warn(f"[ingest/files] No chunks generated for {filename}")
                results.append({
                    "filename": filename,
                    "status": "skipped",
                    "reason": "No chunks generated"
                })
                continue
            
            # 4. Infer metadata
            doc_metadata = infer_doc_metadata(
                clean_text,
                filename,
                source_system,
                doc_family,
                mode
            )
            
            # Infer chunk metadata and merge
            enriched_chunks = []
            for chunk in chunks:
                chunk_meta = infer_chunk_metadata(
                    chunk["chunk_text"],
                    chunk.get("heading_context")
                )
                enriched_chunks.append({**chunk, **chunk_meta})
            
            # 5. Generate embeddings
            embedding_texts = [
                embedding_provider.compose_embedding_text(chunk["chunk_text"], {**doc_metadata, **chunk})
                for chunk in enriched_chunks
            ]
            
            logger.info(f"[ingest/files] Generating embeddings for {len(embedding_texts)} chunks")
            vectors = await embedding_provider.embed_texts(embedding_texts)
            
            # 6. Upsert to Qdrant
            upserted_count = qdrant_store.upsert_chunks(
                doc_id=doc_metadata["doc_id"],
                chunks=enriched_chunks,
                vectors=vectors,
                doc_metadata=doc_metadata
            )
            
            results.append({
                "filename": filename,
                "doc_id": doc_metadata["doc_id"],
                "title": doc_metadata["title"],
                "version": doc_metadata["version"],
                "chunks_count": len(chunks),
                "upserted_count": upserted_count,
                "status": "success"
            })
            
            logger.info(f"[ingest/files] Successfully ingested {filename}: {upserted_count} chunks")
        
        except Exception as e:
            logger.error(f"[ingest/files] Failed to process {upload_file.filename}", exc_info=e)
            results.append({
                "filename": upload_file.filename or "unknown",
                "status": "error",
                "error": str(e)
            })
    
    return {
        "processed": len(files),
        "succeeded": len([r for r in results if r.get("status") == "success"]),
        "failed": len([r for r in results if r.get("status") == "error"]),
        "results": results
    }


@router.post("/search")
async def search_knowledge(
    query: str = Form(...),
    top_k: int = Form(5, ge=1, le=50),
    doc_family: Optional[List[str]] = Form(None),
    mode: Optional[List[str]] = Form(None),
    framework: Optional[List[str]] = Form(None),
    policy_scope: Optional[List[str]] = Form(None)
):
    """
    Semantic search in Qdrant collection.
    
    Args:
        query: Search query text
        top_k: Number of results (1-50)
        doc_family: Filter by doc_family (optional, list)
        mode: Filter by mode (optional, list)
        framework: Filter by framework (optional, list)
        policy_scope: Filter by policy_scope (optional, list)
        
    Returns:
        Search results with score, chunk_id, payload, snippet
    """
    try:
        logger.info(f"[search] Query: {query[:100]}", extra={"top_k": top_k})
        
        # Get services
        embedding_provider = get_embedding_provider()
        qdrant_store = get_qdrant_store()
        
        # Generate query embedding
        query_vector = await embedding_provider.embed_query(query)
        
        # Build filters
        filters = {}
        if doc_family:
            filters["doc_family"] = doc_family
        if mode:
            filters["mode"] = mode
        if framework:
            filters["framework"] = framework
        if policy_scope:
            filters["policy_scope"] = policy_scope
        
        # Search
        results = qdrant_store.search(
            query_vector=query_vector,
            top_k=top_k,
            filters=filters if filters else None
        )
        
        return {
            "query": query,
            "top_k": top_k,
            "filters": filters,
            "results_count": len(results),
            "results": results
        }
    
    except Exception as e:
        logger.error("[search] Search failed", exc_info=e)
        raise HTTPException(status_code=500, detail=str(e))

