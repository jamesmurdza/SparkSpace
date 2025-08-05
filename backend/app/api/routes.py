from fastapi import APIRouter
from app.api.ai_mentor import router as mentor_router

router = APIRouter()

@router.get("/health")
async def health_check():
    return {"status": "OK"}

router.include_router(mentor_router, prefix="/api")
