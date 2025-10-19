from fastapi import APIRouter
from app.api.ai_mindmap import router as mindmap_router
from app.api.rag import router as rag
from app.api.chat import app as chat_router
router = APIRouter()

@router.get("/health")
async def health_check():
    return {"status": "OK"}

router.include_router(mindmap_router,prefix="/api")

router.include_router(rag, prefix="/api")
router.include_router(chat_router, prefix="/chat", tags=["Chat"])