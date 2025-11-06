# Talk2Doc.AI — Full-Stack MVP

Turn patient speech into a doctor-ready report.

## Stack
- **Backend:** Flask, OpenAI (Whisper + GPT), Gunicorn, Render (free)
- **Frontend:** React (Vite), TailwindCSS, Vercel (free)

## Quick start (local)

### Backend
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# Create .env locally with your key:
# OPENAI_API_KEY=sk-...
python app.py
# visit http://127.0.0.1:8000/api/health
```

### Frontend
```bash
cd frontend
npm install
npx tailwindcss init -p   # if not already present
npm run dev
# visit printed URL (e.g., http://127.0.0.1:5173)
```

### Connect frontend → backend (local)
Create `frontend/.env.local`:
```
VITE_API_BASE=http://127.0.0.1:8000
```

## Deploy (free)
- **Backend:** Render
  - Build: `pip install -r requirements.txt`
  - Start: `gunicorn app:app`
  - Env Var: `OPENAI_API_KEY` (paste your key in Render dashboard)
- **Frontend:** Vercel
  - Root: `frontend`
  - Framework: Vite
  - Env Var: `VITE_API_BASE = https://<your-render>.onrender.com`
