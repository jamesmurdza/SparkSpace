from fastapi import APIRouter
from app.api.ai_mindmap import router as mindmap_router
from app.api.rag import router as rag
router = APIRouter()

@router.get("/health")
async def health_check():
    return {"status": "OK"}

router.include_router(mindmap_router,prefix="/api")

router.include_router(rag, prefix="/api")