# HELUSIC AI

A lightweight personal AI assistant with a React + Vite frontend and an Express backend. Uses Groq Cloud as the primary cloud model, with a local Ollama fallback and optional Tavily-powered web research.

## Requirements
- Node.js 18 or newer
- npm
- For cloud AI: a GroqCloud API key
- For persistent chat history: a MongoDB Atlas connection string
- For local/offline AI: [Ollama](https://ollama.com/) and a downloaded model
- For web research: a [Tavily API key](https://tavily.com/)

## Deploy the frontend and backend together on Vercel

This repository is configured as a Vercel multi-service project. Import the repository with its root directory set to `./`; Vercel uses the root `vercel.json` to build the `frontend` and `backend` services independently and route requests on one domain.

- The **frontend** is public at `/`.
- The **backend** is public only through `/api/*`; its service root is not exposed as a catch-all website.
- The frontend calls `/api` on the same origin in production. No service binding is needed because these requests come from the visitor's browser through the public rewrite, not from frontend server-side code.
- For local development, the frontend keeps using `http://localhost:4000` by default. Set `VITE_API_URL` only if you want to point it at a different backend.

Add the following environment variables to the **backend service** in Vercel (as applicable): `GROQ_API_KEY`, `MONGO_URI`, `JWT_SECRET`, and `TAVILY_API_KEY`. Set `JWT_SECRET` to a long, random private value. `MONGO_URI` is required for persistent accounts, guest limits and conversation history. You can also configure `OPENAI_BASE_URL`, `OPENAI_MODEL`, `OLLAMA_MODEL`, `SEARCH_TIMEOUT_MS`, and `AI_TIMEOUT_MS`. Do not add provider secrets to frontend variables. The browser-based Tiny Urdu voice model is downloaded separately by the frontend and does not require a speech API key.

## 1. Start the backend
```bash
cd backend
npm install
cp .env.example .env
```

### MongoDB Atlas conversation history

Create a MongoDB Atlas cluster and database user, allow your backend host to connect through Atlas Network Access, and copy the application connection string. Add it to the backend environment as `MONGO_URI` (for example, a URI ending in `/helusic_ai`). Keep the URI private and never put it in a `VITE_*` frontend variable.

When MongoDB connects, HELUSIC AI stores each user/assistant exchange in a conversation document. The backend exposes `GET /api/conversations` and `GET /api/conversations/:id`; the frontend restores the most recently updated conversation on startup. The health endpoint reports the database connection state. If `MONGO_URI` is missing or MongoDB is unavailable, chat can still run, but server-side history will not be saved.

### Groq Cloud AI
Create a key at [GroqCloud API Keys](https://console.groq.com/keys) and set `GROQ_API_KEY` in `backend/.env`.

The default configuration is:
- `OPENAI_BASE_URL=https://api.groq.com/openai/v1`
- `OPENAI_MODEL=openai/gpt-oss-20b`

The backend uses `GROQ_API_KEY` first. The older `OPENAI_API_KEY` variable remains supported as a compatibility fallback. Groq's Free plan currently lists 10 requests per minute and 100 requests per day for GPT-OSS 20B, with additional token limits. Limits can change, so check the [official rate-limit documentation](https://console.groq.com/docs/rate-limits) and your account's Limits page. The API key must stay on the backend and must never be placed in frontend variables.

### Local / offline AI fallback
Install Ollama, then download a small model:
```bash
ollama pull qwen2.5:0.5b
```
Keep Ollama running. Set `OLLAMA_MODEL=qwen2.5:0.5b` in `backend/.env`. If the cloud provider is unavailable, the backend attempts to use Ollama as a fallback.

## 2. Enable live web research
HELUSIC AI's Research mode can search the web before generating an answer. It passes retrieved source extracts to the selected AI model and returns source titles and URLs in the API response.

1. Create an API key at [Tavily](https://tavily.com/).
2. Add it to `backend/.env` as `TAVILY_API_KEY=your_key`.
3. Restart or redeploy the backend.
4. Select **Research** mode in the frontend.

If the key is missing or search fails, the API reports research as unavailable rather than pretending that browsing occurred. Research runs in Research mode or when `research: true` is sent to `POST /api/chat`.

## Voice Studio

In a supported browser such as current Chrome or Edge, open **Voice studio** and press the microphone button to dictate a prompt. Allow microphone permission when asked. HELUSIC AI sends the recognized text through the normal chat endpoint and reads its reply aloud using the browser's speech synthesis. Each assistant response also has a **Listen** control. Voice input depends on browser speech-recognition support and may require an internet connection; spoken output uses voices installed in the browser/operating system.


### Free Pakistani Roman Urdu voice

Voice Studio now includes an experimental on-device Roman Urdu TTS path using [Tiny Urdu TTS](https://github.com/Zafar205/tiny-urdu), an Apache-2.0 model. The browser downloads its small ONNX model from the upstream project's jsDelivr distribution on first use, then runs inference locally through ONNX Runtime Web; no speech API key or HELUSIC backend secret is needed. The model is a single male Urdu voice and accepts Roman Urdu, not Urdu script. Its upstream model card notes that pronunciation can be imperfect and the voice may sound somewhat robotic. For Urdu-script replies, Voice Studio also has an experimental browser-based Piper Fasih voice (`ur_PK`, male, medium quality, 22.05 kHz) using ONNX Runtime Web and the eSpeak Urdu phonemizer. The first use downloads its approximately 65 MB model; the browser can then reuse its cached copy. Mixed Urdu-English pronunciation can still vary, so product names and technical terms may need careful spelling. English-only replies continue to use the browser's installed English voice.

The Voice Studio microphone currently requests Urdu-Pakistan recognition (`ur-PK`) through the browser Speech Recognition API. Recognition support and language availability depend on the browser and its speech service. The first Urdu playback may take longer while the ONNX model is downloaded and initialized; subsequent replies reuse the loaded model.

## Accounts and guest access

HELUSIC AI opens directly into the assistant workspace. Visitors can send one message without an account; after the first answer, the sign-up / log-in dialog appears. Further guest requests are rejected by the API until the visitor signs in or creates an account.

Create an account with a name, email address and password (minimum 8 characters), or sign in with the same email and password. Passwords are stored as salted scrypt hashes; the API issues a signed session token. Authenticated conversations are stored against the account and the history endpoints require authentication. Guest usage is tracked in MongoDB when configured; without MongoDB, the guest counter is only held in backend memory and account creation/history are unavailable.

For deployment, configure `MONGO_URI` and a strong `JWT_SECRET` on the backend service. Never put either value in a `VITE_*` frontend variable.
## 3. Run the backend
```bash
npm run dev
```
Health check: http://localhost:4000/api/health

## 4. Start the frontend (new terminal)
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
- The backend exposes `/api/health` and `/api/models`.

## Important limitations
The core chat requires a configured cloud key or a running local model. Web research requires Tavily. Image generation, speech generation/recognition, document parsing, authentication and multi-device cloud sync are separate integrations and are not falsely presented as enabled.

## Android
For Android, run the backend on a reachable computer/server or use a hosted backend. Set `VITE_API_URL` in `frontend/.env` to that backend URL before building. Ollama desktop is intended for supported computers; a low-memory Android phone is better used as a client to a hosted/local-network backend.

## Native Android voice assistant
The experimental Android companion lives in [android/](android/). See its [setup guide](android/README.md) for the Picovoice wake-word model, local credentials, permissions, and device testing steps. The Android app is a separate native module; it is not the React web page packaged as an APK.
