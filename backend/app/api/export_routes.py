"""API routes for exporting OKR sessions."""
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.db.models import User
from app.api.auth import get_current_user
from app.services.export_service import export_service
from app.services.session_service import session_service
from app.utils.logger import logger


router = APIRouter(prefix="/sessions/{session_id}/export", tags=["export"])


@router.get("")
async def export_session(
    session_id: uuid.UUID,
    format: str = Query("md", pattern="^(md|pdf)$", description="Export format: md or pdf"),
    include_chat: bool = Query(True, description="Include chat history in export"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Export session as Markdown or PDF (only if owned by current user)."""
    logger.info(f"[api:export] Exporting session {session_id} as {format}")
    
    # Verify session exists and belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    try:
        if format == "md":
            content = await export_service.export_markdown(
                db, session_id, include_chat=include_chat
            )
            
            # Generate filename
            safe_title = "".join(c for c in session.title[:30] if c.isalnum() or c in " -_").strip()
            filename = f"okr_report_{safe_title}.md"
            
            return Response(
                content=content,
                media_type="text/markdown",
                headers={
                    "Content-Disposition": f'attachment; filename="{filename}"'
                }
            )
        
        elif format == "pdf":
            content = await export_service.export_pdf(
                db, session_id, include_chat=include_chat
            )
            
            # Generate filename
            safe_title = "".join(c for c in session.title[:30] if c.isalnum() or c in " -_").strip()
            filename = f"okr_report_{safe_title}.pdf"
            
            return Response(
                content=content,
                media_type="application/pdf",
                headers={
                    "Content-Disposition": f'attachment; filename="{filename}"'
                }
            )
    
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"[api:export] Error exporting session: {e}")
        raise HTTPException(status_code=500, detail="Failed to export session")

