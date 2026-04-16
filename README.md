# SparkSpace

Your Shortcut to Smarter, Faster Learning - An AI-powered collaborative learning platform that transforms study materials into interactive mindmaps, provides AI mentorship, and connects learners worldwide.

## Features

### Mind Map Generator
Transform your study materials into visual, interactive mind maps:
- Upload PDFs, documents, or files
- Paste URLs to web content or YouTube videos
- AI-powered content extraction and visualization
- Export mind maps as PNG images

### Study Chat
Connect with learners worldwide without language barriers:
- Real-time messaging with study groups and friends
- **Auto-translate feature** - Messages are automatically translated to your preferred language
- Create and join study groups
- Emoji picker and file sharing support

### AI Mentor
Get personalized guidance, not just answers:
- AI-powered tutoring with multiple learning modes
- Guide-only mode for hints and direction
- Full answer mode for comprehensive explanations
- Learning mode for step-by-step understanding

## Tech Stack

### Frontend
- **Framework:** Next.js 15 with React 19
- **Styling:** Tailwind CSS 4
- **Language:** TypeScript
- **UI Components:** Lucide React icons
- **Authentication:** Supabase Auth
- **Mind Map Visualization:** React Flow
- **Export:** html2canvas, jsPDF

### Backend
- **Framework:** FastAPI
- **Database:** PostgreSQL (via Supabase), MongoDB
- **Cache/Queue:** Redis, Celery
- **AI Integration:** OpenAI, Google Gemini, Groq
- **Authentication:** Supabase, FastAPI Users

## Getting Started

### Prerequisites
- Node.js 18+
- Python 3.11+
- Redis (for background tasks)
- MongoDB (for data storage)
- Supabase account (for auth and database)

### Environment Variables

Create a `.env` file in the `backend` directory:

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

Create a `.env.local` file in the `frontend` directory:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Installation

#### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:3000` and the backend API at `http://localhost:8000`.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Health check |
| `/health` | GET | API health status |
| `/api/generate-mindmap` | POST | Generate mind map from file or URL |
| `/api/*` | - | RAG (Retrieval-Augmented Generation) endpoints |
| `/chat/*` | - | Real-time chat endpoints |

## Project Structure

```
SparkSpace/
├── frontend/                 # Next.js frontend application
│   ├── app/
│   │   ├── ai-mentor/       # AI Mentor chat interface
│   │   ├── chat/            # Study chat with auto-translate
│   │   ├── mindmaps/        # Mind map generator
│   │   ├── signup/          # User registration
│   │   └── components/      # Reusable React components
│   ├── lib/                 # Utility libraries
│   └── public/              # Static assets
├── backend/                  # FastAPI backend application
│   ├── app/
│   │   ├── api/             # API route handlers
│   │   ├── auth/            # Authentication logic
│   │   ├── core/            # Core configuration
│   │   ├── services/        # Business logic services
│   │   └── tasks/           # Celery background tasks
│   └── temp_images/         # Temporary image storage
└── README.md
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the ISC License.
