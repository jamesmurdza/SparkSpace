from fastapi import APIRouter, Depends, BackgroundTasks, UploadFile, File, Form, HTTPException
from dotenv import load_dotenv
import time
import psycopg
import asyncpg
from psycopg.types.json import Jsonb
import redis
import os
import tempfile
import hashlib
import mimetypes
import json
from numpy import dot
from numpy.linalg import norm
from fastapi import Query

from pydantic import BaseModel, HttpUrl, validator
from typing import Dict, Any, List, Optional, Union
from datetime import datetime

# Document processing
from langchain_community.document_loaders import (
    PyPDFLoader, TextLoader, WebBaseLoader, 
    UnstructuredWordDocumentLoader
)
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_postgres import PGVector
import bs4

# LangGraph for RAG
from langgraph.graph import StateGraph, START
from typing_extensions import TypedDict
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_groq import ChatGroq
from langchain_core.output_parsers import StrOutputParser

# Your existing imports
from app.auth.supabase_auth import get_current_user 
import psycopg2
from psycopg_pool import ConnectionPool

load_dotenv()

router = APIRouter()

# Configuration
# Configuration Constants
RECENT_MESSAGES_COUNT = 5
SUMMARY_BATCH_SIZE = 5
TOTAL_CACHE_SIZE = RECENT_MESSAGES_COUNT + SUMMARY_BATCH_SIZE 
REDIS_TTL = 3600 * 24 * 7  # 7 days
MAX_RETRIES = 3
CHUNK_SIZE = 1000
CHUNK_OVERLAP = 200

pool = ConnectionPool(
    os.getenv("SUPABASE_DB_URL"),
    max_size=20,    # maximum connections
    min_size=1      # minimum connections
)

# Redis Connection
try:
    redis_client = redis.from_url(
        os.getenv("REDIS_URL"),
        decode_responses=True
    )
    redis_client.ping()
    print("✅ Redis connected successfully")
except Exception as e:
    print(f"❌ Redis connection failed: {e}")
    redis_client = None

# Initialize RedisCache
# redis_cache = RedisCache(redis_url=os.getenv("REDIS_URL"))

# Set the cache for LangChain to use
# set_llm_cache(redis_cache)

#LangChain-compatible model via OpenRouter
# llm = ChatOpenAI(
#     model="deepseek/deepseek-r1:free",
#     api_key=os.getenv("OPENAI_API_KEY"),
#     base_url="https://openrouter.ai/api/v1",
# )

llm = ChatGroq(
    model="llama-3.1-8b-instant", 
    groq_api_key=os.getenv("GROQ_API_KEY"),
    temperature=0.4,
    max_retries=MAX_RETRIES,
    max_tokens=1024,
)

embeddings = HuggingFaceEmbeddings(
    model_name="sentence-transformers/all-mpnet-base-v2",
    model_kwargs={'device': 'cpu'},
    encode_kwargs={'normalize_embeddings': True}
)

document_vector_store = PGVector(
    embeddings=embeddings,
    collection_name="user_documents",
    connection=os.getenv("SUPABASE_DB_URL"),
    use_jsonb=True,
)

# Define request schema
class MessageRequest(BaseModel):
    message: str
    session_id: str
    has_documents: Optional[bool] = False  #indicate if session has documents
    document_id: Optional[str] = None 
    
    @validator('message')
    def validate_message(cls, v):
        if not v or not v.strip():
            raise ValueError('Message cannot be empty')
        if len(v) > 5000:  # Reasonable limit
            raise ValueError('Message too long')
        return v.strip()
    
    @validator('session_id')
    def validate_session_id(cls, v):
        if not v or len(v) < 3:
            raise ValueError('Invalid session ID')
        return v
    
class DocumentUploadRequest(BaseModel):
    session_id: str
    url: Optional[HttpUrl] = None

class DocumentQuestionRequest(BaseModel):
    session_id: str
    question: str
    document_ids: Optional[List[str]] = None
    
    @validator('question')
    def validate_question(cls, v):
        if not v or not v.strip():
            raise ValueError('Question cannot be empty')
        return v.strip()
    
# class RAGState(TypedDict):
#     question: str
#     context: List[Document]
#     answer: str
#     session_id: str
#     document_ids: Optional[List[str]]
    
class RAGState(BaseModel):
    question: str
    context: List[Document] = []                 
    answer: str = ""                             
    session_id: str
    document_ids: Optional[List[str]] = None   

# Prompt template using LCEL
chat_prompt = ChatPromptTemplate.from_messages([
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

rag_prompt = ChatPromptTemplate.from_messages([
    ("system", """You are a helpful AI assistant that answers questions based on provided documents.
    
    Instructions:
    - Use ONLY the provided context to answer questions
    - If the answer is not in the context, say "I cannot find that information in the uploaded documents"
    - Be specific and cite relevant parts when possible
    - If asked about multiple documents, clarify which document contains what information
    """),
    ("user", """Context from documents:{context}
    Question: {question}
    Please provide a detailed answer based on the context above.""")
])

# Wrap prompt -> model -> string parser
chat_chain = chat_prompt | llm | StrOutputParser()
rag_chain = rag_prompt | llm | StrOutputParser()

# DOCUMENT_INTENT = [
#     "What does my document say about this topic?",
#     "Can you find this information in my uploaded files?", 
#     "Search my PDF for this information",
#     "Look in my documents for the answer",
#     "Based on my uploaded document, what is",
#     "According to my file, how does",
#     "Find this in my documents",
#     "What information is in my document about",
#     "Check my uploaded file for"
# ]

# GENERAL_INTENT = [
#     "Tell me about this topic in general",
#     "What do you think about this?",
#     "Give me general information about",
#     "I want to have a conversation about", 
#     "Not based on my documents, but generally",
#     "Ignore my documents and just tell me",
#     "In your opinion, what is",
#     "Generally speaking, how does",
#     "What's your take on this topic?"
# ]

# document_embeddings = embeddings.embed_documents(DOCUMENT_INTENT)
# general_embeddings = embeddings.embed_documents(GENERAL_INTENT)

# def cosine_sim(a, b):
#     return dot(a, b) / (norm(a) * norm(b))

# def get_intent(user_message: str) -> str:
#     # Precompute embeddings for template phrases
#     user_embedding = embeddings.embed_query(user_message)
#     doc_score = max(cosine_sim(user_embedding, e) for e in document_embeddings)
#     gen_score = max(cosine_sim(user_embedding, e) for e in general_embeddings)
#     intent = "general"
#     if doc_score > gen_score and doc_score > 0.6:  # threshold can be tuned
#         intent = "document"
#     return intent
    

#Utility Functions
def safe_redis_operation(func, *args, **kwargs):
    """Safely execute Redis operations with fallback"""
    if not redis_client:
        return None
    try:
        return func(*args, **kwargs)
    except Exception as e:
        print(f"Redis operation failed: {e}")
        return None
    
def get_file_hash(file_content: bytes) -> str:
    """Generate hash for file deduplication"""
    return hashlib.md5(file_content).hexdigest()

def cache_summary_state(session_id: str, summary_state: Dict) -> None:
    """Cache summary state in both Redis and database"""
    # Cache in Redis (fast access)
    if redis_client:
        redis_key = f"chat:summary_state:{session_id}"
        serializable_state = summary_state.copy() 
        if serializable_state['last_updated']:
            serializable_state['last_updated'] = serializable_state['last_updated'].isoformat()
        
        safe_redis_operation(
            redis_client.setex, 
            redis_key, 
            REDIS_TTL, 
            json.dumps(serializable_state)
        )
        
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
    if redis_client:
        redis_key = f"chat:summary_state:{session_id}"
        cached_state = safe_redis_operation(redis_client.get, redis_key)
        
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
    if not redis_client:
        return
    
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
    if not redis_client:
        return []
    
    redis_key = f"chat:recent_msgs:{session_id}"
    
    try:
        cached_msgs = safe_redis_operation(redis_client.lrange, redis_key, 0, K-1)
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
    if not redis_client:
        return
    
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
        pipe.expire(redis_key, REDIS_TTL)  # Refresh TTL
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
        for row in reversed(rows):
            msg_dict = row[0]
            msg_type = msg_dict.get("type")
            content = msg_dict.get("content", "")  
            
            # print(f"  {i}: ID={row[2]}, type={msg_type}, content='{content[:50]}...'")

            if msg_type == "human":
                messages.append(HumanMessage(content=content))
            elif msg_type == "ai":
                messages.append(AIMessage(content=content))

        # print("Final message order:")
        # for i, m in enumerate(messages):
        #     print(f"  {i}: [{m.type}] {m.content[:50]}...")
            
        # Cache the fetched messages for next time
        if messages:
            cache_recent_messages(session_id, messages, K=limit)

        return messages
    except Exception as e:
        print(f"Error fetching message history: {e}")
        return []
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
    - K Number of recent messages to keep unsummarized
    - SUMMARY_BATCH_SIZE Minimum number of messages before triggering a summary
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
        if redis_client:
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
        raise HTTPException(status_code=500, detail="Failed to create session")
        raise
    finally:
        pool.putconn(conn)
        
def save_messages_to_db(session_id: str, user_message: str, ai_response: str, source: str = None):
    """Save messages with flat, efficient schema"""
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
            # User message (no source needed)
            user_msg = {
                "type": "human",
                "content": user_message,
                "source": "user"
            }
            
            # AI message with source
            ai_msg = {
                "type": "ai",
                "content": ai_response
            }
            
            # Add source to the JSON if provided
            if source:
                ai_msg["source"] = source
            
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
        
        add_message_to_cache(session_id, human_langchain_msg, K=10)
        add_message_to_cache(session_id, ai_langchain_msg, K=10)
        
    except Exception as e:
        print(f"❌ Error saving messages: {e}")
        conn.rollback()
        raise HTTPException(status_code=500, detail="Failed to save messages")
    finally:
        pool.putconn(conn)        

def load_document_by_type(file_path: str, filename: str) -> List[Document]:
    """Load document based on file type"""
    mime_type, _ = mimetypes.guess_type(filename)
    
    try:
        if mime_type == "application/pdf":
            loader = PyPDFLoader(file_path)
        elif mime_type == "text/plain":
            loader = TextLoader(file_path, encoding="utf-8")
        elif mime_type in ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", 
                          "application/msword"]:
            loader = UnstructuredWordDocumentLoader(file_path)
        else:
            # Try as text file for unknown types
            loader = TextLoader(file_path, encoding="utf-8")
            
        return loader.load()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error loading {filename}: {str(e)}")

def load_web_document(url: str) -> List[Document]:
    """Load document from web URL"""
    try:
        loader = WebBaseLoader(
            web_paths=[str(url)],
            bs_kwargs=dict(
                parse_only=bs4.SoupStrainer(
                    class_=("content", "post-content", "article", "main", "body")
                )
            ),
        )
        docs = loader.load()
        
        if not docs or not docs[0].page_content.strip():
            # Fallback: load entire page
            loader = WebBaseLoader(web_paths=[str(url)])
            docs = loader.load()
            
        return docs
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error loading URL: {str(e)}")

def chunk_and_embed_document(
    docs: List[Document], 
    session_id: str, 
    document_id: str,
    filename: str,
    user_id: str
) -> int:
    """Chunk document and add to vector store"""
    
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000, 
        chunk_overlap=200,
        length_function=len,
        separators=["\n\n", "\n", " ", ""]
    )
    
    chunks = text_splitter.split_documents(docs)
    
    # Add metadata to chunks
    for i, chunk in enumerate(chunks):
        chunk.metadata.update({
            "session_id": session_id,
            "document_id": document_id,
            "filename": filename,
            "user_id": user_id,
            "chunk_id": f"{document_id}_chunk_{i}",
            "chunk_index": i,
            "total_chunks": len(chunks),
            "created_at": datetime.now().isoformat()
        })
    
    # Add to vector store
    document_vector_store.add_documents(chunks)
    return len(chunks)

def save_document_metadata(
    document_id: str,
    session_id: str,
    user_id: str,
    filename: str,
    file_type: str,
    file_size: int,
    chunk_count: int,
    file_hash: str = None,
    url: str = None
):
    """Save document metadata to database"""
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO user_documents 
                (document_id, session_id, user_id, filename, file_type, file_size, 
                 chunk_count, file_hash, url, created_at, is_active)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (document_id) DO UPDATE SET
                    updated_at = CURRENT_TIMESTAMP
            """, (
                document_id, session_id, user_id, filename, file_type, 
                file_size, chunk_count, file_hash, url, datetime.now(), True
            ))
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    finally:
        pool.putconn(conn)

# RAG workflow functions
def retrieve_documents(state: RAGState):
    """Retrieve relevant documents from vector store"""
    session_id = state.session_id
    question = state.question
    document_ids = state.document_ids
    
    # Build filter
    filter_dict = {"session_id": session_id}
    if document_ids:
        print("HEYAHASHBXQUVY")
        filter_dict["document_id"] = {"$in": document_ids}
    
    try:
        retrieved_docs = document_vector_store.similarity_search(
            question,
            k=2,  # Get more chunks for better context
            filter=filter_dict
        )
        return {"context": retrieved_docs}
    except Exception as e:
        print(f"Retrieval error: {e}")
        return {"context": []}

def generate_answer(state: RAGState):
    """Generate answer using retrieved context"""
    context_docs = state.context
    question = state.question
    
    if not context_docs:
        return {"answer": "I cannot find any relevant information in the uploaded documents to answer your question."}
    
    # Format context with source info
    formatted_context = "\n\n".join([
        f"From '{doc.metadata.get('filename', 'Unknown')}' (chunk {doc.metadata.get('chunk_index', 0) + 1}):\n{doc.page_content}"
        for doc in context_docs
    ])
    
    try:
        answer = rag_chain.invoke({
            "context": formatted_context,
            "question": question
        })
        return {"answer": answer}
    except Exception as e:
        return {"answer": f"Error generating answer: {str(e)}"}

# Build RAG graph
rag_graph_builder = StateGraph(RAGState)
rag_graph_builder.add_sequence([retrieve_documents, generate_answer])
rag_graph_builder.add_edge(START, "retrieve_documents")
rag_graph = rag_graph_builder.compile()

def get_user_messages(session_id: str, limit: int = 50, offset: int = 0):
    """Get messages for UI display (not LLM context)"""
    conn = pool.getconn()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT message, created_at 
                FROM ai_chat_history 
                WHERE session_id = %s 
                ORDER BY created_at ASC
                OFFSET %s LIMIT %s
            """, (session_id, offset, limit))
            
            rows = cur.fetchall()
            return [
                {
                    "id": offset + i,  # Add unique ID for React keys
                    "type": row[0]["type"],
                    "content": row[0]["content"],
                    "timestamp": row[1].isoformat() if row[1] else None,
                    "source": row[0].get("source")  # Extract source from JSONB if exists
                } 
                for i, row in enumerate(rows)
            ]
    except Exception as e:
        print(f"❌ Error getting messages: {e}")
        return []
    finally:
        pool.putconn(conn)

@router.post("/documents/upload")
async def upload_document(
    background_tasks: BackgroundTasks,
    session_id: str = Form(...),
    file: Optional[UploadFile] = File(None),
    url: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Upload and process document (file or URL)"""
    
    if not file and not url:
        raise HTTPException(status_code=400, detail="Either file or URL must be provided")
    
    user_id = current_user.get("id")
    
    try:
        if file:
            # Handle file upload
            file_content = await file.read()
            file_hash = get_file_hash(file_content)
            
            # Check for duplicates
            conn = pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "SELECT document_id, filename, file_type, file_size, chunk_count, url FROM user_documents WHERE file_hash = %s AND user_id = %s AND is_active = true",
                        (file_hash, user_id)
                    )
                    existing = cur.fetchone()
                    if existing:
                        return {"document": {
                            "message": "Document already exists",
                            "document_id": existing[0],
                            "filename": existing[1],
                            "file_type": existing[2],
                            "file_size": existing[3],
                            "chunk_count": existing[4],
                            "url": existing[5],
                            "is_web_page": bool(existing[5])
                        }}
            finally:
                pool.putconn(conn)
            
            # Save to temp file
            with tempfile.NamedTemporaryFile(delete=False, suffix=f"_{file.filename}") as tmp_file:
                tmp_file.write(file_content)
                tmp_path = tmp_file.name
            
            document_id = f"doc_{session_id}_{int(datetime.now().timestamp())}"
            filename = file.filename
            file_type = file.content_type or "application/octet-stream"
            file_size = len(file_content)
            
            try:
                # Process document
                docs = load_document_by_type(tmp_path, filename)
                chunk_count = chunk_and_embed_document(docs, session_id, document_id, filename, user_id)
                
                # Save metadata
                save_document_metadata(
                    document_id, session_id, user_id, filename, 
                    file_type, file_size, chunk_count, file_hash
                )
                
            finally:
                # Cleanup temp file
                os.unlink(tmp_path)
                
        else:
            # Handle URL
            document_id = f"url_{session_id}_{int(datetime.now().timestamp())}"
            
            docs = load_web_document(url)
            filename = f"Web Page: {url}"
            chunk_count = chunk_and_embed_document(docs, session_id, document_id, filename, user_id)
            
            # Estimate content size
            file_size = sum(len(doc.page_content) for doc in docs)
            
            save_document_metadata(
                document_id, session_id, user_id, filename,
                "text/html", file_size, chunk_count, url=url
            )
        
        return {"document": {
            "message": "Document processed successfully",
            "document_id": document_id,
            "filename": filename,
            "file_type": file.content_type if file else "text/html",
            "file_size": file_size,
            "chunk_count": chunk_count,
            "url": url if url else None,
            "is_web_page": bool(url)
        }}
        
    except Exception as e:
        print(f"Document upload error: {e}")
        raise HTTPException(status_code=500, detail="Document processing failed")

@router.post("/documents/question")
async def ask_document_question(
    request: DocumentQuestionRequest,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Ask question about uploaded documents"""
    
    try:
        # Run RAG pipeline
        response = rag_graph.invoke({
            "question": request.question,
            "session_id": request.session_id,
            "document_ids": request.document_ids
        })
        
        return {
            "answer": response["answer"],
            "sources": [
                {
                    "filename": doc.metadata.get("filename"),
                    "chunk": doc.metadata.get("chunk_index", 0) + 1
                }
                for doc in response.get("context", [])
            ]
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing question: {str(e)}")

# @router.get("/documents/list/{session_id}")
# async def list_documents(
#     session_id: str,
#     document_id: Optional[str] = Query(None),  # Use query parameter instead
#     current_user: Dict[str, Any] = Depends(get_current_user)
# ):
#     """List all documents for a session"""
    
#     user_id = current_user.get("id")
#     conn = pool.getconn()
#     print(f"document_id + {document_id}")
    
#     try:
#         with conn.cursor() as cur:
#             if document_id:
#                 print("HOOOOOOOOOOOOOHO")
#                 cur.execute("""
#                     SELECT document_id, filename, file_type, file_size, 
#                            chunk_count, created_at, url
#                     FROM user_documents 
#                     WHERE session_id = %s AND user_id = %s 
#                           AND document_id = %s AND is_active = true
#                     LIMIT 1
#                 """, (session_id, user_id, document_id))
#             else:
#                 print("HEYAAAAAAAAAAAAAAAAA")
#                 cur.execute("""
#                     SELECT document_id, filename, file_type, file_size, 
#                            chunk_count, created_at, url
#                     FROM user_documents 
#                     WHERE session_id = %s AND user_id = %s AND is_active = true
#                     ORDER BY created_at DESC
#                     LIMIT 1
#                 """, (session_id, user_id))
            
#             row = cur.fetchone()
            
#             if not row:
#                 return {"documents": None}
            
#             return {"documents": {
#                 "document_id": row[0],
#                 "filename": row[1],
#                 "file_type": row[2],
#                 "file_size": row[3],
#                 "chunk_count": row[4],
#                 "created_at": row[5].isoformat() if row[5] else None,
#                 "url": row[6],
#                 "is_web_page": bool(row[6])     
#             }}
#     except Exception as e:
#         print(f"Document list error: {e}")
#         # raise HTTPException(status_code=500, detail="Failed to retrieve documents")
#         return {"documents": None}
#     finally:
#         pool.putconn(conn)

# @router.delete("/documents/{document_id}")
# async def delete_document(
#     document_id: str,
#     current_user: Dict[str, Any] = Depends(get_current_user)
# ):
#     """Delete a document and its embeddings"""
    
#     user_id = current_user.get("id")
    
#     # Soft delete in database
#     conn = pool.getconn()
#     try:
#         with conn.cursor() as cur:
#             # 1. Delete the document row
#             cur.execute(
#                 """
#                 DELETE FROM user_documents
#                 WHERE document_id = %s AND user_id = %s
#                 """,
#                 (document_id, user_id)
#             )
#             if cur.rowcount == 0:
#                 raise HTTPException(status_code=404, detail="Document not found")
#             # First delete embeddings from vector store
#             # 2. Delete embeddings linked to that document
#             cur.execute(
#                 """
#                 DELETE FROM langchain_pg_embedding
#                 WHERE cmetadata->>'document_id' = %s
#                 """,
#                 (document_id,)
#             )
            
#             # cur.execute("""
#             #     UPDATE user_documents 
#             #     SET is_active = false, updated_at = CURRENT_TIMESTAMP
#             #     WHERE document_id = %s AND user_id = %s
#             # """, (document_id, user_id))
            
#             if cur.rowcount == 0:
#                 raise HTTPException(status_code=404, detail="Document not found")
                
#         conn.commit()
        
#         return {"message": "Document deleted successfully"}
        
#     except HTTPException:
#         raise
#     except Exception as e:
#         conn.rollback()
#         raise HTTPException(status_code=500, detail=str(e))
#     finally:
#         pool.putconn(conn)

# Enhanced chat endpoint that handles both regular chat and document questions
@router.post("/mentor/enhanced-chat")
async def enhanced_chat(
    request: MessageRequest,  # Your existing MessageRequest
    background_tasks: BackgroundTasks,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Enhanced chat that can handle both regular conversation and document questions"""
    try:
        user_id = current_user.get("id")
        session_id = request.session_id
        message = request.message
        
        #Get has_documents flag from frontend instead of checking database
        has_documents = request.has_documents
        print(has_documents)
    
        # Check if user has documents in this session
        # conn = pool.getconn()
        # has_documents = False
        # try:
        #     with conn.cursor() as cur:
        #         cur.execute(
        #             "SELECT COUNT(*) FROM user_documents WHERE session_id = %s AND user_id = %s AND is_active = true",
        #             (session_id, user_id)
        #         )
        #         doc_count = cur.fetchone()[0]
        #         has_documents = doc_count > 0
        # finally:
        #     pool.putconn(conn)
    
        # If user has documents, try document Q&A first
        document_answer = None
        if has_documents:
            try:
                rag_response = rag_graph.invoke({
                    "question": message,
                    "session_id": session_id,
                    "document_ids": [request.document_id]
                })
                
                # Check if we found relevant context
                if rag_response.get("context") and len(rag_response["context"]) > 0:
                    document_answer = rag_response["answer"]
                    
            except Exception as e:
                print(f"Document Q&A failed: {e}")
                
        print(document_answer)
    
        # If document Q&A found an answer, use it. Otherwise, use regular chat
        if document_answer and "cannot find" not in document_answer.lower():
            response_text = f"📄 **Based on your uploaded documents:**\n\n{document_answer}"
            
            # Save to regular chat history with document context indicator
            save_messages_to_db(session_id, message, response_text, source="documents")
            
            return {"response": response_text, "source": "documents"}
        else:
            ensure_session_exists(request.session_id, user_id)

            final_history = get_conversation_context(request.session_id, K=5, SUMMARY_BATCH_SIZE=5)
        
            # Time measurement
            start = time.perf_counter()
            
            response = await chat_chain.ainvoke({
                "message": message,
                "chat_history": final_history
            })
            
            # response = chain_with_history.invoke(
            #     {"message": request.message},
            #     config={"configurable": {"session_id": request.session_id}}
            # )
            
            duration = time.perf_counter() - start
            print(f"Time duration: {round(duration, 3)}s")
            
            save_messages_to_db(request.session_id, request.message, response, source="general")
            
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

            return {"response": response, "source": "general"}
    except Exception as e:
        print(f"Enhanced chat error: {e}")
        raise HTTPException(status_code=500, detail="Chat service temporarily unavailable")
    
@router.get("/messages/{session_id}")
async def get_messages(session_id: str, limit: int = 50, offset: int = 0):
    messages = get_user_messages(session_id, limit, offset)
    return messages or []