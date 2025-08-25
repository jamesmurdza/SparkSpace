from fastapi import APIRouter, Depends, BackgroundTasks
from pydantic import BaseModel
from dotenv import load_dotenv
from typing import Dict, Any, List
from datetime import datetime
import os
import time
import psycopg2
import psycopg
import asyncpg
from psycopg_pool import ConnectionPool
from psycopg.types.json import Jsonb
import redis
import json

from app.auth.supabase_auth import get_current_user 

load_dotenv()

#from langchain_openai import ChatOpenAI
from langchain_groq import ChatGroq
from langchain.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_postgres import PostgresChatMessageHistory
from langchain_core.runnables import Runnable
from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_core.messages import trim_messages

# LangChain Redis Cache imports
from langchain.globals import set_llm_cache
from langchain_redis import RedisCache

router = APIRouter()

# Configuration
RECENT_MESSAGES_COUNT = 5
SUMMARY_BATCH_SIZE = 5
TOTAL_CACHE_SIZE = RECENT_MESSAGES_COUNT + SUMMARY_BATCH_SIZE 

pool = ConnectionPool(
    os.getenv("SUPABASE_DB_URL"),
    max_size=20,    # maximum connections
    min_size=1      # minimum connections
)

redis_client = redis.from_url(
    os.getenv("REDIS_URL"),
    decode_responses=True
)

# try:
#     redis_client.ping()
#     print("✅ Redis connected successfully")
# except Exception as e:
#     print(f"❌ Redis connection failed: {e}")

# Initialize RedisCache
# redis_cache = RedisCache(redis_url=os.getenv("REDIS_URL"))

# Set the cache for LangChain to use
# set_llm_cache(redis_cache)

# Define request schema
class MessageRequest(BaseModel):
    message: str
    session_id: str

#LangChain-compatible model via OpenRouter
# llm = ChatOpenAI(
#     model="deepseek/deepseek-r1:free",
#     api_key=os.getenv("OPENAI_API_KEY"),
#     base_url="https://openrouter.ai/api/v1",
# )

llm = ChatGroq(
    model="llama3-8b-8192", 
    groq_api_key=os.getenv("GROQ_API_KEY"),
    temperature=0.4,
    max_retries=2,
    max_tokens=1024,
)

# trimmer = trim_messages(strategy="last", max_tokens=5, token_counter=len)

# Prompt template using LCEL
prompt = ChatPromptTemplate.from_messages([
    (
        "system", 
        """You are an AI mentor. 
        For complex or multi-step problems (math, coding, logic), guide the student Socratically: 
        ask questions, give hints, encourage reasoning, and adapt to their level. 
        Do not reveal full solutions immediately. 

        Exceptions: 
        - Directly answer factual, definitional, or simple questions (e.g. "RLHF full form", "2+2", "111*111"). 
        - Give function names, syntax, tips, or advice directly when requested. 

        Default: Mentor with questions + hints. 
        If simple/obvious → answer directly. Adapt your guidance based on the student's current level of understanding.""",
    ),
    MessagesPlaceholder("chat_history"),
    ("user", "{message}")
])

# Wrap prompt -> model -> string parser
chain = prompt | llm | StrOutputParser()

def cache_summary_state(session_id: str, summary_state: Dict) -> None:
    """Cache summary state in both Redis and database"""
    # Cache in Redis (fast access)
    redis_key = f"chat:summary_state:{session_id}"
    serializable_state = summary_state.copy()
    if serializable_state['last_updated']:
        serializable_state['last_updated'] = serializable_state['last_updated'].isoformat()
    
    redis_client.setex(redis_key, 3600 * 24 * 7, json.dumps(serializable_state))  # 7 days TTL
    
    # Update database (persistence)
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                UPDATE chat_session 
                SET summary = %s, summary_count = %s, updated_at = %s 
                WHERE session_id = %s
            """, (
                summary_state['previous_summary'],
                summary_state['summarized_count'],
                summary_state['last_updated'],
                session_id
            ))
        conn.commit()
    except Exception as e:
        print(f"Error updating summary state in DB: {e}")
        conn.rollback()
    finally:
        pool.putconn(conn)

def get_summary_state(session_id: str) -> Dict:
    """Get summary state from Redis with fallback to database"""
    # Try Redis first (fast)
    redis_key = f"chat:summary_state:{session_id}"
    cached_state = redis_client.get(redis_key)
    
    if cached_state:
        try:
            state = json.loads(cached_state)
            # Convert ISO string back to datetime if needed
            if state.get('last_updated'):
                state['last_updated'] = datetime.fromisoformat(state['last_updated'])
            return state
        except (json.JSONDecodeError, ValueError):
            pass
    
    # Fallback to database
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT summary, summary_count, updated_at FROM chat_session WHERE session_id = %s",
                (session_id,)
            )
            row = cur.fetchone()
            
            if row and row[0]:  # summary exists
                state = {
                    'previous_summary': row[0],
                    'summarized_count': row[1] or 0,
                    'last_updated': row[2]
                }
                # Cache in Redis for next time
                cache_summary_state(session_id, state)
                return state
    except Exception as e:
        print(f"Error fetching summary state from DB: {e}")
    finally:
        pool.putconn(conn)
    
    # Return empty state for new sessions
    return {
        'previous_summary': None,
        'summarized_count': 0,
        'last_updated': None
    }
    
def cache_recent_messages(session_id: str, messages: List[Dict], K: int = 10) -> None:
    """Cache last K messages (5 recent + 5 summary batch) using Redis list operations"""
    redis_key = f"chat:recent_msgs:{session_id}"
    
    try:
        serializable_msgs = []
        for msg in messages[-K:]:
            msg_data = {
                "type": msg.type,
                "content": msg.content,
                "timestamp": datetime.now().isoformat()
            }
            serializable_msgs.append(json.dumps(msg_data))
        
        pipe = redis_client.pipeline()
        pipe.delete(redis_key)
        if serializable_msgs:
            pipe.lpush(redis_key, *serializable_msgs)
            pipe.expire(redis_key, 3600 * 24 * 7)
        pipe.execute()
        
    except Exception as e:
        print(f"Error caching recent messages: {e}")
    
def get_cached_recent_messages(session_id: str, K: int = 10) -> List:
    """Get cached recent messages from Redis (up to K=10 total)"""
    redis_key = f"chat:recent_msgs:{session_id}"
    
    try:
        cached_msgs = redis_client.lrange(redis_key, 0, K-1)
        if not cached_msgs:
            return []
        
        messages = []
        for msg_str in reversed(cached_msgs):
            try:
                msg_data = json.loads(msg_str)
                msg_type = msg_data.get("type")
                content = msg_data.get("content", "")
                
                if msg_type == "human":
                    messages.append(HumanMessage(content=content))
                elif msg_type == "ai":
                    messages.append(AIMessage(content=content))
                    
            except (json.JSONDecodeError, KeyError):
                continue
                
        return messages
        
    except Exception as e:
        print(f"Error getting cached messages: {e}")
        return []

def add_message_to_cache(session_id: str, message, K: int = 5) -> None:
    """Add a single message to cache and maintain K limit"""
    redis_key = f"chat:recent_msgs:{session_id}"
    
    try:
        msg_data = {
            "type": message.type,
            "content": message.content,
            "timestamp": datetime.now().isoformat()
        }
        
        # Use pipeline for atomic operations
        pipe = redis_client.pipeline()
        pipe.lpush(redis_key, json.dumps(msg_data))
        pipe.ltrim(redis_key, 0, K-1)  # Keep only last K
        pipe.expire(redis_key, 3600 * 24 * 7)  # Refresh TTL
        pipe.execute()
        
    except Exception as e:
        print(f"Error adding message to cache: {e}")
    

def get_raw_message_history(session_id: str, limit: int = 10):
    """Get messages with cache-first approach - gets 10 total (5 recent + 5 summary batch)"""
    print(f"Fetching history for session_id={session_id}")
    # Try cache first
    cached_messages = get_cached_recent_messages(session_id, K=limit)
    if cached_messages:
        print(f"✅ Retrieved {len(cached_messages)} messages from cache")
        return cached_messages
    
    #Fallback to DB
    print("📀 Cache miss, fetching from database")
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT message, created_at, id
                FROM ai_chat_history
                WHERE session_id = %s
                ORDER BY created_at DESC, id DESC
                LIMIT %s
                """,
                (session_id, limit),
            )
            rows = cur.fetchall()

        messages = []
        for i, row in enumerate(reversed(rows)):
            msg_dict = row[0]
            msg_type = msg_dict.get("type")
            content = msg_dict.get("content", "")
            
            # print(f"  {i}: ID={row[2]}, type={msg_type}, content='{content[:50]}...'")

            if msg_type == "human":
                messages.append(HumanMessage(content=content))
            elif msg_type == "ai":
                messages.append(AIMessage(content=content))

        print("Final message order:")
        for i, m in enumerate(messages):
            print(f"  {i}: [{m.type}] {m.content[:50]}...")
            
        # Cache the fetched messages for next time
        if messages:
            cache_recent_messages(session_id, messages, K=limit)

        return messages
    finally:
        pool.putconn(conn)
    # return PostgresChatMessageHistory(
    #     "ai_chat_history",
    #     session_id,
    #     sync_connection=conn
    # )
    
def get_conversation_context(session_id: str, K=5, SUMMARY_BATCH_SIZE=5):
    """
    Hierarchical summarization approach
    
    Logic:
    - Keep last K messages as raw
    - When total messages > K, maintain running summary
    - Only update summary every SUMMARY_BATCH_SIZE new messages
    - Always preserve previous summary context
    
    Optimized context retrieval:
    - Cache holds K + SUMMARY_BATCH_SIZE (10 total) messages
    - Use cached messages for both context and summarization
    - Minimal DB calls
    """
    
    # Get cached messages (up to 10: 5 recent + 5 summary batch)
    history_messages = get_cached_recent_messages(session_id, K=(K + SUMMARY_BATCH_SIZE))
    if not history_messages:
        # Cache miss - fallback to DB
        history_messages = get_raw_message_history(session_id, limit=(K + SUMMARY_BATCH_SIZE))
    
    # If we have fewer than K messages, just return all raw
    if len(history_messages) <= K:
        return history_messages
    
    # Get existing summary state
    summary_state = get_summary_state(session_id)
    
    # Return context: [summary] + [last K raw messages]
    context = []
    if summary_state.get('previous_summary'):
        context.append(SystemMessage(content=f"Conversation summary: {summary_state['previous_summary']}"))
    
    # Add last K raw messages
    context.extend(history_messages[-K:])
    
    return context

async def perform_background_summarization(session_id: str, cached_messages: List, K: int = 5, SUMMARY_BATCH_SIZE: int = 5):
    """
    Background summarization using cached messages
    - Uses messages from cache (no DB calls)
    - Runs asynchronously without blocking response
    """
    try:
        print(f"🔄 Starting background summarization for {session_id}")
        
        if len(cached_messages) <= K:
            return  # Not enough messages to summarize
        
        # Get current summary state
        summary_state = get_summary_state(session_id)
        previously_summarized = summary_state.get('summarized_count', 0)
        total_cached = len(cached_messages)
        
        # Check if we have enough new messages to summarize
        unsummarized_count = total_cached - K  # Messages that can be summarized (not recent K)
        already_summarized_in_cache = min(previously_summarized, unsummarized_count)
        new_messages_to_summarize = unsummarized_count - already_summarized_in_cache
        
        if new_messages_to_summarize < SUMMARY_BATCH_SIZE:
            print(f"⏸️  Not enough new messages to summarize: {new_messages_to_summarize} < {SUMMARY_BATCH_SIZE}")
            return
        
        # Get messages to summarize from cache
        # Take messages excluding the recent K, but only the new ones not already summarized
        start_idx = already_summarized_in_cache
        end_idx = total_cached - K  # Exclude recent K
        messages_to_summarize = cached_messages[start_idx:end_idx]
        
        if not messages_to_summarize:
            return
        
        print(f"📝 Summarizing {len(messages_to_summarize)} messages from cache")
        
        # Build summary prompt
        if summary_state.get('previous_summary'):
            summary_prompt = (
                f"Previous conversation summary: {summary_state['previous_summary']}\n\n"
                "Now summarize the following new messages and combine with the previous summary. "
                "Include specific details, key decisions, and important context:"
            )
        else:
            summary_prompt = (
                "Summarize the following conversation messages. "
                "Include specific details, key decisions, and important context:"
            )
        
        # Generate new summary asynchronously
        new_summary = await llm.ainvoke(
            messages_to_summarize + [HumanMessage(content=summary_prompt)]
        )
        
        # Update summary state
        new_summary_state = {
            'previous_summary': new_summary.content,
            'summarized_count': previously_summarized + len(messages_to_summarize),
            'last_updated': datetime.now()
        }
        cache_summary_state(session_id, new_summary_state)
        
        # Update cache: remove summarized messages, keep only recent K + buffer
        # This ensures cache stays optimized
        redis_key = f"chat:recent_msgs:{session_id}"
        try:
            pipe = redis_client.pipeline()
            pipe.ltrim(redis_key, 0, K + SUMMARY_BATCH_SIZE - 1)  # Keep recent K + batch size
            pipe.execute()
        except Exception as e:
            print(f"Error trimming cache: {e}")
        
        print(f"✅ Background summarization completed for {session_id}")
        
    except Exception as e:
        print(f"❌ Background summarization failed: {e}")
    
# chain_with_history = RunnableWithMessageHistory(
#     runnable=chain,
#     input_messages_key="message",
#     history_messages_key="chat_history",
#     get_session_history=get_message_history,
# )

def ensure_session_exists(session_id: str, user_id: str = None):
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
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
        print(f"✅ Session {session_id} ensured")
    except Exception as e:
        print(f"❌ Error ensuring session: {e}")
        conn.rollback()
        raise
    finally:
        pool.putconn(conn)
        
def save_messages_to_db(session_id: str, user_message: str, ai_response: str):
    """Save messages with flat, efficient schema"""
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
            # Simple, flat schema
            user_msg = {
                "type": "human",
                "content": user_message
            }
            
            ai_msg = {
                "type": "ai",
                "content": ai_response
            }
            
            cur.execute(
                "INSERT INTO ai_chat_history (session_id, message) VALUES (%s, %s)",
                (session_id, Jsonb(user_msg))
            )
            cur.execute(
                "INSERT INTO ai_chat_history (session_id, message) VALUES (%s, %s)",
                (session_id, Jsonb(ai_msg))
            )
            
        conn.commit()
        print(f"✅ Saved messages for session {session_id}")
        
        # Update cache with new messages (K=10 total: 5 recent + 5 batch)
        human_langchain_msg = HumanMessage(content=user_message)
        ai_langchain_msg = AIMessage(content=ai_response)
        
        add_message_to_cache(session_id, human_langchain_msg, K=5)
        add_message_to_cache(session_id, ai_langchain_msg, K=5)
        
    except Exception as e:
        print(f"❌ Error saving messages: {e}")
        conn.rollback()
        raise
    finally:
        pool.putconn(conn)

@router.post("/mentor/chat")
async def mentor_chat(
    request: MessageRequest,
    background_tasks: BackgroundTasks,
    current_user: Dict[str, Any] = Depends(get_current_user)
):    
    user_id = current_user.get("id") if current_user else None
    ensure_session_exists(request.session_id, user_id)

    final_history = get_conversation_context(request.session_id, K=5, SUMMARY_BATCH_SIZE=5)
    
    # Time measurement
    start = time.perf_counter()
    
    response = await chain.ainvoke({
        "message": request.message,
        "chat_history": final_history
    })
    
    # response = chain_with_history.invoke(
    #     {"message": request.message},
    #     config={"configurable": {"session_id": request.session_id}}
    # )
    
    duration = time.perf_counter() - start
    print(f"Time duration: {round(duration, 3)}s")
    
    save_messages_to_db(request.session_id, request.message, response)
    
    # Get current cached messages for background summarization
    cached_messages = get_cached_recent_messages(request.session_id, K=10)
    
    # Schedule background summarization (non-blocking)
    if len(cached_messages) > 5:  # Only if we have enough messages
        background_tasks.add_task(
            perform_background_summarization, 
            request.session_id, 
            cached_messages, 
            K=5, 
            SUMMARY_BATCH_SIZE=5
        )
        print(f"🚀 Scheduled background summarization for {request.session_id}")

    return {"response": response}