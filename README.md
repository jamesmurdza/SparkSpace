# SparkSpace

A collaborative learning platform with mind map generation, real-time chat with auto-translation, and AI tutoring assistance.

## What It Does

### Mind Map Generator
Generates visual mind maps from uploaded content:
- Accepts PDF files, documents, and other file uploads
- Supports URL input (web pages, YouTube videos)
- Backend uses AI to extract key concepts and relationships
- Returns a PNG image of the generated mind map
- Users can download the result

### Study Chat
Group and direct messaging with automatic translation:
- Users can create study groups or chat with friends
- Auto-translate toggle converts incoming messages to the user's language
- Supports emoji picker and file attachments
- Messages display sender info, timestamps, and translation status

### AI Mentor
Chat interface for asking questions with AI assistance:
- Sends user questions to backend AI service
- Uses RAG (Retrieval-Augmented Generation) for context-aware responses
- Supports multiple AI providers (OpenAI, Gemini, Groq)

## Tech Stack

### Frontend
- Next.js 15 / React 19
- TypeScript
- Tailwind CSS 4
- Supabase Auth for user authentication
- React Flow for mind map visualization
- html2canvas / jsPDF for exports

### Backend
- FastAPI (Python)
- PostgreSQL via Supabase
- MongoDB for document storage
- Redis + Celery for background tasks
- OpenAI, Google Gemini, Groq APIs for AI features

## Setup

### Prerequisites
- Node.js 18+
- Python 3.11+
- Redis
- MongoDB
- Supabase account

### Environment Variables

Backend (`.env` in `backend/`):

```env
OPENAI_API_KEY=your_openai_api_key
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
SUPABASE_DB_URL=your_supabase_db_url
MONGO_URI=your_mongodb_uri
REDIS_URL=your_redis_url
```

Frontend (`.env.local` in `frontend/`):

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Running Locally

Backend:
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:3000`, backend API on `http://localhost:8000`.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Health check |
| `/health` | GET | API health status |
| `/api/generate-mindmap` | POST | Accepts file or URL, returns mind map PNG |
| `/api/*` | - | RAG endpoints for AI mentor |
| `/chat/*` | - | Chat messaging endpoints |

## Project Structure

```
SparkSpace/
├── frontend/
│   ├── app/
│   │   ├── ai-mentor/       # AI chat page
│   │   ├── chat/            # Study chat page
│   │   ├── mindmaps/        # Mind map generator page
│   │   ├── signup/          # Registration page
│   │   └── components/      # Shared React components
│   ├── lib/                 # Supabase client, utilities
│   └── public/              # Static assets (icons, images)
├── backend/
│   ├── app/
│   │   ├── api/             # Route handlers
│   │   ├── auth/            # Auth logic
│   │   ├── core/            # Config
│   │   ├── services/        # Business logic
│   │   └── tasks/           # Celery tasks
│   └── temp_images/         # Temp storage for generated images
└── README.md
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit changes (`git commit -m 'Add your feature'`)
4. Push to branch (`git push origin feature/your-feature`)
5. Open a Pull Request

## License

ISC License
