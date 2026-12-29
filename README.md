# HELUSIC AI

<p align="center">
  <img src="https://raw.githubusercontent.com/Hasnainmurtaza265/Helusic-AI/main/frontend/public/favicon.ico" alt="HELUSIC AI logo" width="88" />
</p>

<h3 align="center">Your AI workspace. Built to think, create, and help you move faster.</h3>

<p align="center">
  A modern AI assistant powered by a React + Vite frontend and an Express backend.
  Chat, write code, research the web, and create websites from one workspace.
</p>

<p align="center">
  <a href="https://github.com/Hasnainmurtaza265/Helusic-AI"><img src="https://img.shields.io/badge/Project-HELUSIC%20AI-111827?style=for-the-badge" alt="HELUSIC AI project" /></a>
  <img src="https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React and Vite" />
  <img src="https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js and Express" />
  <img src="https://img.shields.io/badge/Database-MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#environment-variables">Environment</a> ·
  <a href="#android">Android</a>
</p>

---

## Overview

**HELUSIC AI** is a personal AI assistant experience designed around a clean workspace and practical tools. The website provides a normal AI assistant experience: conversations, coding help, web research, website creation, and voice interaction.

The Android app is a separate experience. Experimental Android device-control capabilities belong in the mobile app and are **not part of the website**.

## Features

| Feature | What it does |
| --- | --- |
| AI Assistant | Ask questions and get AI-generated responses. |
| Code assistance | Get help writing, understanding, and improving code. |
| Website Studio | Generate website concepts and code with an interactive preview. |
| Web research | Retrieve web information through the configured Tavily integration. |
| Voice Studio | Dictate prompts and listen to assistant responses in supported browsers. |
| Accounts | Sign up and log in for account-based conversations. |
| Saved conversations | Access conversation history when MongoDB is configured. |
| Local model option | Connect to a locally running Ollama model. |

> **Platform boundary:** The website is a standard AI assistant. Android device actions such as opening apps, tapping, typing, and scrolling are intended for the Android app only and require explicit Android permissions.

## Architecture

```text
HELUSIC-AI/
├── frontend/       # React + Vite web application
├── backend/        # Express API and AI provider integration
├── mobile/         # Expo / React Native application
├── android/        # Experimental native Android companion
├── vercel.json     # Vercel deployment and routing configuration
└── README.md
```

- **Frontend:** React and Vite.
- **Backend:** Node.js and Express.
- **AI provider:** Groq Cloud using an OpenAI-compatible API; Ollama can be configured as a local fallback.
- **Database:** MongoDB Atlas for account and conversation persistence.
- **Research:** Tavily integration, when configured.

## Getting started

### Requirements

- Node.js 18 or newer
- npm
- A Groq Cloud API key for cloud AI
- MongoDB Atlas connection string for persistent accounts and conversation history
- Tavily API key for web research
- Ollama and a downloaded model if you want to use a local model

### 1. Configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Add the environment variables you need to `backend/.env` (see [Environment variables](#environment-variables)).

### 2. Start the backend

From the `backend` directory:

```bash
npm run dev
```

The local health endpoint is:

```text
http://localhost:4000/api/health
```

### 3. Start the frontend

Open a second terminal from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Environment variables

Configure secrets on the **backend only**. Never commit API keys, database credentials, or JWT secrets, and never expose them through `VITE_*` variables.

| Variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` | Primary cloud AI provider key. |
| `MONGO_URI` | MongoDB connection string for accounts and conversation history. |
| `JWT_SECRET` | Long, random secret used to sign session tokens. |
| `TAVILY_API_KEY` | Enables web research integration. |
| `OPENAI_BASE_URL` | Optional OpenAI-compatible provider endpoint. |
| `OPENAI_MODEL` | Optional model name for the configured provider. |
| `OLLAMA_MODEL` | Optional local Ollama model name. |
| `SEARCH_TIMEOUT_MS` | Optional research request timeout. |
| `AI_TIMEOUT_MS` | Optional AI request timeout. |

The backend prioritizes `GROQ_API_KEY`. The legacy `OPENAI_API_KEY` variable is also supported as a compatibility fallback.

### Groq Cloud

1. Create an API key in the [Groq Console](https://console.groq.com/keys).
2. Set `GROQ_API_KEY` in `backend/.env`.
3. The default provider configuration is:

```env
OPENAI_BASE_URL=https://api.groq.com/openai/v1
OPENAI_MODEL=openai/gpt-oss-20b
```

Provider rate limits and model availability can change. Check the [Groq rate-limit documentation](https://console.groq.com/docs/rate-limits) for current limits.

### MongoDB Atlas

Create a MongoDB Atlas cluster and database user, allow your backend host through Atlas Network Access, and set the connection string as `MONGO_URI`. Keep the value private; do not place it in frontend configuration.

When MongoDB is connected, account and conversation data can be persisted. Without a working database connection, some account and history features will be unavailable.

### Optional Ollama fallback

Install [Ollama](https://ollama.com/), download a model, and keep the Ollama service running:

```bash
ollama pull qwen2.5:0.5b
```

Then set the model in `backend/.env`:

```env
OLLAMA_MODEL=qwen2.5:0.5b
```

### Optional web research

1. Create a key at [Tavily](https://tavily.com/).
2. Set `TAVILY_API_KEY` in `backend/.env`.
3. Restart or redeploy the backend.

Research is available only when the integration is configured and the relevant research workflow is used. If the key is missing or the service fails, research may be unavailable.

## Voice Studio

Voice Studio uses browser speech capabilities for dictation and spoken responses. Support depends on the browser, operating system, available voices, and speech-recognition service.

The project also includes experimental browser-based Urdu voice paths:
- Tiny Urdu TTS for Roman Urdu speech.
- Piper Fasih for Urdu-script speech.

These models may download assets on first use. Pronunciation and mixed Urdu-English speech quality can vary.

## Accounts and conversation history

Visitors can try the assistant as a guest. Account registration and sign-in enable account-based conversation history when MongoDB is configured.

- Registration requires a name, email address, and password of at least 8 characters.
- Passwords are stored as salted scrypt hashes.
- Session tokens are signed by the backend using `JWT_SECRET`.
- Conversation history endpoints require authentication.

Do not rely on in-memory guest tracking as persistent storage; configure MongoDB for durable account and conversation data.

## Deployment on Vercel

The repository includes a root `vercel.json` for a multi-service deployment. Import the repository with the project root set to `./`.

- The frontend is served from `/`.
- Backend API routes are exposed under `/api/*`.
- In production, the frontend uses the same-origin API route.
- For local development, the frontend defaults to `http://localhost:4000` for the backend. Set `VITE_API_URL` only when using a different backend URL.

Add the required backend environment variables in the Vercel project settings, then deploy. Keep provider secrets and database credentials on the backend service.

## Android

The repository contains two Android-related codebases:

- **`mobile/`:** the Expo / React Native app.
- **`android/`:** an experimental native Android companion with voice-assistant and Accessibility Service work.

Android device control is intended for the mobile experience, not the website. The experimental native companion requires its own setup, Android permissions, and device testing. See the [native Android setup guide](android/README.md).

No device-control feature should be considered production-ready until it has been built and tested on a real supported Android device.

## Current limitations

- Cloud AI requires a valid provider key or a configured local model.
- Web research requires a working Tavily key.
- Voice recognition and playback vary by browser and device.
- Urdu TTS is experimental and may have pronunciation limitations.
- MongoDB is required for persistent accounts and conversation history.
- The native Android companion is experimental and has not been verified as a production release.

## Security notes

- Keep all API keys and secrets out of source control.
- Use a strong, unique `JWT_SECRET`.
- Restrict database access to trusted backend hosts where possible.
- Review Android permissions before enabling device-control capabilities.
- Never grant accessibility access to an app unless you understand what it can do.

---

<p align="center">
  Made with care by <a href="https://github.com/Hasnainmurtaza265">Hasnain Murtaza</a>
</p>

<p align="center">
  <a href="https://github.com/Hasnainmurtaza265/Helusic-AI/issues">Report an issue</a> ·
  <a href="https://github.com/Hasnainmurtaza265/Helusic-AI">Repository</a>
</p>
