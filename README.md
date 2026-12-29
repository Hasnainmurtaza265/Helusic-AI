# HELUSIC AI

A lightweight personal AI assistant with a React + Vite frontend and an Express backend. Uses Groq Cloud (OpenAI-compatible API) as the primary cloud model, with a local Ollama fallback.

## Requirements
- Node.js 18 or newer
- npm
- For cloud AI: a GroqCloud API key (free tier has model-specific rate limits)
- For local/offline AI: [Ollama](https://ollama.com/) and a downloaded model

## 1. Start the backend
```bash
cd backend
npm install
cp .env.example .env
```
Open `backend/.env` and configure Groq, Ollama, or both:

### Cloud AI
Set `OPENAI_API_KEY`, and optionally change `OPENAI_BASE_URL` and `OPENAI_MODEL` to the provider/model you use. The API key stays on the server and must never be placed in frontend variables.

### Local / offline AI (no API key)
Install Ollama, then download a small model:
```bash
ollama pull qwen2.5:0.5b
```
Keep Ollama running. Set `OLLAMA_MODEL=qwen2.5:0.5b` in `backend/.env`.

Start the API:
```bash
npm run dev
```
Health check: http://localhost:4000/api/health

## 2. Enable live web research
HELUSIC AI's Research mode can search the web before generating an answer. It passes retrieved source extracts to the selected AI model and returns source titles and URLs in the API response.\n\n1. Create an API key at [Tavily](https://tavily.com/).\n2. Add it to `backend/.env` as `TAVILY_API_KEY=your_key`.\n3. Restart or redeploy the backend.\n4. Select **Research** mode in the frontend.\n\nIf the key is missing or search fails, the API reports research as unavailable rather than pretending that browsing occurred. The client should render the returned `research.sources` links. Sources help users verify claims, but search and citations do not guarantee correctness. Research currently runs in Research mode or when `research: true` is sent to `POST /api/chat`.\n\n## 3. Start the frontend (new terminal)
```bash
cd frontend
npm install
npm run dev
```
Open the local URL printed by Vite (normally http://localhost:5173).

## How provider selection works
- Model selector **HELUSIC Core** uses Groq Cloud when `GROQ_API_KEY` (or the legacy `OPENAI_API_KEY`) exists; otherwise it falls back to Ollama.
- Select **Local model** in the app to send requests to Ollama.
- Conversation history is saved in this browser's local storage.
- The backend accepts recent conversation context and exposes `/api/health` and `/api/models`.

## Important limitations
The core chat is real when a cloud key or local model is configured. Web browsing, image generation, speech generation/recognition, document parsing, authentication and multi-device cloud sync are separate integrations and are not falsely presented as enabled. A model cannot browse the live web unless a search tool is connected.

## Android
For Android, run the backend on a reachable computer/server or use a hosted backend. Set `VITE_API_URL` in `frontend/.env` to that backend URL before building. Ollama desktop is intended for supported computers; a low-memory Android phone is better used as a client to a hosted/local-network backend.


## Native Android voice assistant

The experimental Android companion now lives in [android/](android/). See its [setup guide](android/README.md) for the Picovoice wake-word model, local credentials, permissions, and device testing steps. The Android app is a separate native module; it is not the React web page packaged as an APK.
