"""API routes for chat functionality."""
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.db.models import User
from app.api.auth import get_current_user
from app.services.chat_service import chat_service
from app.services.session_service import session_service
from app.utils.logger import logger


router = APIRouter(prefix="/sessions/{session_id}/chat", tags=["chat"])


# ============ Request/Response Models ============

class SendMessageRequest(BaseModel):
    """Request to send a chat message."""
    message: str = Field(..., min_length=1, max_length=2000, description="User message")

class ChatMessageResponse(BaseModel):
    """Response with a chat message."""
    id: str
    role: str
    content: str
    created_at: str

class SendMessageResponse(BaseModel):
    """Response after sending a message."""
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse

class ChatHistoryResponse(BaseModel):
    """Response with chat history."""
    messages: List[ChatMessageResponse]
    has_more: bool = False


# ============ Chat Endpoints ============

@router.post("", response_model=SendMessageResponse)
async def send_message(
    session_id: uuid.UUID,
    request: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Send a message and get AI response (only if session owned by current user)."""
    logger.info(f"[api:chat] Sending message for session {session_id}")
    
    # Verify session exists and belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    try:
        result = await chat_service.send_message(
            db,
            session_id=session_id,
            user_message=request.message
        )
        
        return SendMessageResponse(
            user_message=ChatMessageResponse(**result["user_message"]),
            assistant_message=ChatMessageResponse(**result["assistant_message"])
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"[api:chat] Error sending message: {e}")
        raise HTTPException(status_code=500, detail="Failed to process message")


@router.get("", response_model=ChatHistoryResponse)
async def get_chat_history(
    session_id: uuid.UUID,
    limit: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get chat history for a session (only if owned by current user)."""
    # Verify session exists and belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    messages = await chat_service.get_messages(db, session_id, limit=limit)
    
    return ChatHistoryResponse(
        messages=[
            ChatMessageResponse(
                id=str(msg.id),
                role=msg.role,
                content=msg.content,
                created_at=msg.created_at.isoformat()
            )
            for msg in messages
        ],
        has_more=False  # Could implement pagination later
    )


@router.post("/init", response_model=Optional[ChatMessageResponse])
async def init_chat(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Generate initial AI message if none exists (only if session owned by current user)."""
    # Verify session exists and belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    result = await chat_service.generate_initial_message(db, session_id)
    
    if result:
        return ChatMessageResponse(**result)
    return None

