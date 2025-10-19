# backend/main.py
from fastapi import FastAPI,APIRouter
import socketio
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import asyncpg
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = "postgresql://postgres.jnakrzfjyhjbgoaueuod:zunairarabia@aws-0-ap-south-1.pooler.supabase.com:6543/postgres"

# ------------------- DB CONNECTION -------------------
pool = None

async def init_db_pool():
    global pool
    pool = await asyncpg.create_pool(DATABASE_URL, ssl="require", min_size=1, max_size=5, statement_cache_size=0)

async def get_db_connection():
    return await pool.acquire()

async def release_db_connection(conn):
    await pool.release(conn)

# ------------------- FastAPI & Socket.IO -------------------
sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")

app = APIRouter()

# ------------------- Pydantic Models -------------------
class CreateRoomRequest(BaseModel):
    is_group: bool
    user_ids: list[str]
    name: str = None

class AddUsersRequest(BaseModel):
    room_id: int
    user_ids: list[str]

# ------------------- REST ENDPOINTS -------------------
@app.on_event("startup")
async def startup_event():
    await init_db_pool()
@app.post("/create_room")
async def create_room(data: CreateRoomRequest):
    conn = await get_db_connection()

    # If 1-to-1, check if a room already exists for these two users
    if not data.is_group and len(data.user_ids) == 2:
        existing_room_id = await conn.fetchval("""
            SELECT r.id
            FROM rooms r
            JOIN room_members rm1 ON r.id = rm1.room_id AND rm1.user_id=$1
            JOIN room_members rm2 ON r.id = rm2.room_id AND rm2.user_id=$2
            WHERE r.is_group = FALSE
        """, data.user_ids[0], data.user_ids[1])

        if existing_room_id:
            await conn.close()
            return {"error": f"1-to-1 room already exists between {data.user_ids[0]} and {data.user_ids[1]}", "room_id": existing_room_id}

    # Insert new room
    room_id = await conn.fetchval(
        "INSERT INTO rooms(name, is_group) VALUES ($1, $2) RETURNING id",
        data.name, data.is_group
    )

    # Add users to room
    for uid in data.user_ids:
        await conn.execute(
            "INSERT INTO room_members(room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            room_id, uid
        )

    await conn.close()
    return {"room_id": room_id, "name": data.name, "is_group": data.is_group}



@app.post("/add_users_to_room")
async def add_users_to_room(data: AddUsersRequest):
    conn = await get_db_connection()

    # Check if room exists and is a group
    room = await conn.fetchrow("SELECT is_group FROM rooms WHERE id=$1", data.room_id)
    if not room:
        await release_db_connection(conn)
        return {"error": "Room does not exist"}
    if not room["is_group"]:
        await release_db_connection(conn)
        return {"error": "Cannot add users to a 1-to-1 room"}

    # Add users
    for uid in data.user_ids:
        await conn.execute(
            "INSERT INTO room_members(room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            data.room_id, uid
        )

    await release_db_connection(conn)
    return {"message": "Users added successfully"}



@app.get("/messages/{room_id}")
async def get_messages(room_id: int):
    conn = await get_db_connection()
    messages = await conn.fetch(
        "SELECT sender_id, text, sent_at FROM message WHERE room_id=$1 ORDER BY sent_at ASC",
        room_id
    )
    await release_db_connection(conn)
    return [{"sender_id": m["sender_id"], "text": m["text"], "sent_at": str(m["sent_at"])} for m in messages]

# ------------------- SOCKET.IO EVENTS -------------------
@sio.event
async def join_room(sid, data):
    room_id = data["room_id"]
    user_id = data["user_id"]
    conn = await get_db_connection()
    await conn.execute(
        "INSERT INTO room_members(room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        int(room_id), user_id
    )
    await release_db_connection(conn)

    await sio.enter_room(sid, str(room_id))
    print(f"{sid} (user {user_id}) joined room {room_id}")


@sio.event
async def send_message(sid, data):
    room_id = int(data["room_id"])
    sender_id = data["sender_id"]
    text = data["text"]

    # Save message in DB
    conn = await get_db_connection()
    await conn.execute(
        "INSERT INTO message (room_id, sender_id, text) VALUES ($1, $2, $3)",
        room_id, sender_id, text
    )
    await conn.close()

    # Broadcast to room including room_id
    await sio.emit(
        "message",
        {"sender_id": sender_id, "text": text, "room_id": room_id},
        room=str(room_id)
    )

@app.get("/user_rooms/{user_id}")
async def get_user_rooms(user_id: str):
    conn = await get_db_connection()
    rooms = await conn.fetch(
        """
        SELECT r.id, r.name, r.is_group
        FROM rooms r
        JOIN room_members rm ON r.id = rm.room_id
        WHERE rm.user_id=$1
        """,
        user_id
    )
    await release_db_connection(conn)
    return [{"room_id": r["id"], "name": r["name"], "is_group": r["is_group"]} for r in rooms]
