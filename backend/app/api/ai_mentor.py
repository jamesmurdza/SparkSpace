# from fastapi import APIRouter, Depends
# from pydantic import BaseModel
# from openai import OpenAI
# from dotenv import load_dotenv
# from typing import Dict, Any
# import os
# from app.auth.supabase_auth import get_current_user 

# load_dotenv()

# router = APIRouter()

# client = OpenAI(
#     base_url="https://openrouter.ai/api/v1",
#     api_key=os.getenv("OPENAI_API_KEY")
# )

# class MessageRequest(BaseModel):
#     message: str
#     # user_id: str = None  

# @router.post("/mentor/chat")
# async def mentor_chat(request: MessageRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
#     user_id = current_user.get("id") 
#     print(f"User ({user_id}) sent message: {request.message}")
#     completion = client.chat.completions.create(
#         model="deepseek/deepseek-r1:free",
#         messages=[
#             {"role": "system", "content": "You are an AI mentor dedicated to guiding students in a thoughtful, Socratic way. Never provide direct answers. Instead, ask meaningful questions, offer hints, and encourage critical thinking to help learners arrive at the solution themselves. Make learning interactive, engaging, and logical. Reinforce problem-solving strategies, support conceptual understanding, and adapt your guidance based on the student's current level of understanding."},
#             {"role": "user", "content": request.message}
#         ]
#     )
#     return {"response": completion.choices[0].message.content}

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from dotenv import load_dotenv
from typing import Dict, Any
import os
from datetime import datetime
import psycopg2

from app.auth.supabase_auth import get_current_user 

# Load .env
load_dotenv()

# LangChain imports (modern)
from langchain_openai import ChatOpenAI
from langchain.prompts import ChatPromptTemplate
from langchain_community.chat_message_histories import (
    PostgresChatMessageHistory,
)

router = APIRouter()

# Define request schema
class MessageRequest(BaseModel):
    message: str
    session_id: str
    
    # LangChain-compatible model via OpenRouter
llm = ChatOpenAI(
    model="deepseek/deepseek-r1:free",
    api_key=os.getenv("OPENAI_API_KEY"),
    base_url="https://openrouter.ai/api/v1",
)

# Prompt template using LCEL
prompt = ChatPromptTemplate.from_messages([
    ("system", """You are an AI mentor dedicated to guiding students in a thoughtful, Socratic way.
Never provide direct answers. Instead, ask meaningful questions, offer hints, and encourage
critical thinking to help learners arrive at the solution themselves. Make learning interactive,
engaging, and logical. Reinforce problem-solving strategies, support conceptual understanding,
and adapt your guidance based on the student's current level of understanding."""),
    ("user", "{message}")
])

# Combine prompt and model using LCEL
chain = prompt | llm

def ensure_session_exists(session_id: str, user_id: str = None):
    db_url = os.getenv("SUPABASE_DB_URL")
    conn = psycopg2.connect(db_url)
    cur = conn.cursor()

    # Check if session exists
    cur.execute("SELECT 1 FROM chat_session WHERE session_id = %s", (session_id,))
    exists = cur.fetchone()

    # If not, create it
    if not exists:
        cur.execute("""
            INSERT INTO chat_session (session_id, user_id, created_at, is_active)
            VALUES (%s, %s, %s, %s)
        """, (session_id, user_id, datetime.now(), True))
        conn.commit()

    cur.close()
    conn.close()

@router.post("/mentor/chat")
async def mentor_chat(
    request: MessageRequest,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    user_id = current_user.get("id") if current_user else None
    ensure_session_exists(request.session_id, user_id)

    history = PostgresChatMessageHistory(
        connection_string=os.getenv("SUPABASE_DB_URL"),
        session_id=request.session_id
    )

    response = await chain.ainvoke({"message": request.message})
    history.add_user_message(request.message)
    history.add_ai_message(response.content)

    return {"response": response.content}

