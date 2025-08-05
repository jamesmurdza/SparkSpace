from fastapi import APIRouter
from pydantic import BaseModel
from openai import OpenAI
from dotenv import load_dotenv
import os

load_dotenv()

router = APIRouter()

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=os.getenv("OPENAI_API_KEY")
)

class MessageRequest(BaseModel):
    message: str
    # user_id: str = None  

@router.post("/mentor/chat")
async def mentor_chat(request: MessageRequest):
    completion = client.chat.completions.create(
        model="deepseek/deepseek-r1:free",
        messages=[
            {"role": "system", "content": "You are an AI mentor dedicated to guiding students in a thoughtful, Socratic way. Never provide direct answers. Instead, ask meaningful questions, offer hints, and encourage critical thinking to help learners arrive at the solution themselves. Make learning interactive, engaging, and logical. Reinforce problem-solving strategies, support conceptual understanding, and adapt your guidance based on the student's current level of understanding."},
            {"role": "user", "content": request.message}
        ]
    )
    return {"response": completion.choices[0].message.content}
