"""API routes for OKR Agent."""
from fastapi import APIRouter, HTTPException, Query, UploadFile, File
from typing import Optional
from app.api.schemas import (
    BuildRequest, ValidateRequest, SubmitRequest, EscalateRequest, KnowledgeIngestRequest,
    PipelineValidateRequest, PipelineValidateResponse
)
from app.core.orchestrator import handle_build, handle_validate, handle_submit, handle_escalate
from app.core.pipeline import get_pipeline
from app.services.qdrant_service import (
    ingest_knowledge_docs, delete_knowledge_doc, delete_all_knowledge_docs, test_collection, search_knowledge
)
from app.utils.logger import logger

router = APIRouter()


@router.post("/build")
async def build_okr(request: BuildRequest):
    """Generate OKR draft."""
    try:
        logger.info("[api:build] request")
        result = await handle_build(request.model_dump())
        return result
    except ValueError as e:
        logger.error("[api:build] validation error", exc_info=e)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("[api:build] error", exc_info=e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/validate")
async def validate_okr(request: ValidateRequest):
    """Validate OKR draft."""
    try:
        logger.info("[api:validate] request received", extra={
            "hasKnowledgeBase": bool(request.knowledgeBase and len(request.knowledgeBase) > 0),
            "knowledgeBaseCount": len(request.knowledgeBase) if request.knowledgeBase else 0,
            "hasExistingDraftText": bool(request.existingDraftText),
            "hasPrompt": bool(request.prompt)
        })
        
        result = await handle_validate(request.model_dump())
        
        logger.info("[api:validate] request completed successfully", extra={
            "validationStatus": result.get("validationStatus"),
            "okrsCount": len(result.get("okrs", []))
        })
        
        return result
    except ValueError as e:
        logger.error("[api:validate] validation error", exc_info=e)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("[api:validate] error", exc_info=e)
        status_code = 503 if "Qdrant" in str(e) or "connect" in str(e).lower() else 500
        raise HTTPException(status_code=status_code, detail=str(e))


@router.post("/validate/pipeline", response_model=PipelineValidateResponse)
async def validate_okr_pipeline(request: PipelineValidateRequest):
    """Validate OKR using the full 6-subagent governance pipeline.
    
    This endpoint runs OKR text through all 6 specialized validation subagents:
    1. Parser & Normalizer - Extracts and structures OKR data
    2. OKR Level Classifier - Determines Strategic/Tactical/Operational level
    3. Objective Validator - Validates objectives against Coop Bank rules
    4. Key Result Validator - Validates KRs against Coop Bank rules
    5. Relationship Validator - Validates O↔KR relationships
    6. Final Verdict Reporter - Generates human-readable report with guided rewrites
    
    Returns:
        - verdict: PASSED, NEEDS FIX, or FAILED
        - report: Human-readable validation report with guided rewrites
        - intermediate: (optional) Detailed outputs from each subagent
    """
    try:
        logger.info("[api:validate/pipeline] Request received", extra={
            "okrTextLength": len(request.okr_text),
            "includeIntermediate": request.include_intermediate
        })
        
        # Get the pipeline singleton and run validation
        pipeline = get_pipeline()
        result = await pipeline.run(
            raw_okr_text=request.okr_text,
            include_intermediate=request.include_intermediate
        )
        
        logger.info("[api:validate/pipeline] Completed", extra={
            "status": result.get("status"),
            "verdict": result.get("verdict")
        })
        
        return result
        
    except ValueError as e:
        logger.error("[api:validate/pipeline] Validation error", exc_info=e)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("[api:validate/pipeline] Error", exc_info=e)
        error_msg = str(e)
        status_code = 503 if "openai" in error_msg.lower() or "api" in error_msg.lower() else 500
        raise HTTPException(status_code=status_code, detail=error_msg)


@router.post("/submit")
async def submit_okr(request: SubmitRequest):
    """Submit validated OKR."""
    try:
        result = await handle_submit(request.model_dump())
        status_code = 200 if result.get("status") == "accepted" else (
            409 if result.get("status") == "blocked" else 404
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("[api:submit] error", exc_info=e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/escalate")
async def escalate_okr(request: EscalateRequest):
    """Escalate validation issue."""
    try:
        logger.info("[api:escalate] request")
        result = await handle_escalate(request.model_dump())
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("[api:escalate] error", exc_info=e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/knowledge")
async def ingest_knowledge(request: KnowledgeIngestRequest):
    """Ingest knowledge documents into Qdrant."""
    try:
        logger.info("[api:knowledge] POST request received", extra={
            "documentCount": len(request.documents)
        })
        
        result = await ingest_knowledge_docs(request.documents)
        
        logger.info("[api:knowledge] POST request completed successfully", extra={
            "inserted": result.get("inserted", 0)
        })
        
        return result
    except Exception as e:
        logger.error("[api:knowledge] POST error", exc_info=e)
        status_code = 503 if "Qdrant" in str(e) or "connect" in str(e).lower() else 500
        raise HTTPException(
            status_code=status_code,
            detail=str(e) or "Failed to ingest knowledge."
        )


@router.post("/knowledge/upload-file")
async def upload_knowledge_file(file: UploadFile = File(...)):
    """Upload a single file, embed it, and store in Qdrant."""
    try:
        content_bytes = await file.read()
        if not content_bytes:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        try:
            content_text = content_bytes.decode("utf-8", errors="replace").strip()
        except Exception:
            raise HTTPException(status_code=400, detail="Unable to decode file as text (utf-8).")
        if not content_text:
            raise HTTPException(status_code=400, detail="Uploaded file contained no text content.")

        docs = [
            {
                "title": file.filename or "uploaded_file",
                "content": content_text,
                "source": "upload",
            }
        ]

        # Avoid reserved LogRecord keys; use a custom key name
        logger.info("[api:knowledge] upload-file request received", extra={"uploadFilename": file.filename})
        result = await ingest_knowledge_docs(docs)
        logger.info("[api:knowledge] upload-file completed successfully", extra={"inserted": result.get("inserted", 0)})
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error("[api:knowledge] upload-file error", exc_info=e)
        status_code = 503 if "Qdrant" in str(e) or "connect" in str(e).lower() else 500
        raise HTTPException(
            status_code=status_code,
            detail=str(e) or "Failed to ingest uploaded knowledge file."
        )


@router.delete("/knowledge/{doc_id}")
async def delete_knowledge(doc_id: str):
    """Delete a specific knowledge document."""
    try:
        logger.info(f"[api:knowledge] DELETE request received for {doc_id}")
        result = await delete_knowledge_doc(doc_id)
        logger.info(f"[api:knowledge] DELETE request completed successfully for {doc_id}")
        return result
    except Exception as e:
        logger.error(f"[api:knowledge] DELETE error for {doc_id}", exc_info=e)
        status_code = 503 if "Qdrant" in str(e) or "connect" in str(e).lower() else 500
        raise HTTPException(
            status_code=status_code,
            detail=str(e) or "Failed to delete knowledge document."
        )


@router.delete("/knowledge")
async def delete_all_knowledge():
    """Delete all knowledge documents."""
    try:
        logger.info("[api:knowledge] DELETE all request received")
        result = await delete_all_knowledge_docs()
        logger.info("[api:knowledge] DELETE all request completed successfully")
        return result
    except Exception as e:
        logger.error("[api:knowledge] DELETE all error", exc_info=e)
        status_code = 503 if "Qdrant" in str(e) or "connect" in str(e).lower() else 500
        raise HTTPException(
            status_code=status_code,
            detail=str(e) or "Failed to delete knowledge documents."
        )


@router.get("/knowledge/test")
async def test_knowledge_collection(collection: Optional[str] = Query(None, alias="collection")):
    """Test Qdrant collection connection."""
    try:
        collection_name = collection or "okragent"
        logger.info(f"[api:knowledge] TEST connection request received for {collection_name}")
        result = await test_collection(collection_name)
        logger.info(f"[api:knowledge] TEST connection completed successfully for {collection_name}")
        return result
    except Exception as e:
        logger.error("[api:knowledge] TEST connection error", exc_info=e)
        status_code = 503 if "Qdrant" in str(e) or "connect" in str(e).lower() else 500
        raise HTTPException(
            status_code=status_code,
            detail=str(e) or "Failed to test Qdrant connection."
        )


@router.get("/knowledge/search")
async def search_knowledge_api(
    query: str = Query(..., description="Search query text"),
    limit: int = Query(5, ge=1, le=50, description="Max results to return"),
):
    """Semantic search knowledge documents in Qdrant."""
    try:
        logger.info("[api:knowledge] SEARCH request received", extra={"queryLen": len(query or ""), "limit": limit})
        results = await search_knowledge(query=query, limit=limit)
        return {"results": results, "count": len(results)}
    except Exception as e:
        logger.error("[api:knowledge] SEARCH error", exc_info=e)
        status_code = 503 if "Qdrant" in str(e) or "connect" in str(e).lower() else 500
        raise HTTPException(
            status_code=status_code,
            detail=str(e) or "Failed to search knowledge."
        )

