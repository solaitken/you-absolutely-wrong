# You Are Absolutely Wrong Architecture

## Overview

The frontend is a static React/Vite app served by Caddy. The backend is a Hono server that owns sessions, message persistence, rate limiting, and the OpenCode chat call.

```text
Browser
  |  /*
  v
Caddy -> frontend/dist
  |
  |  /api/*
  v
Hono backend :30001
  |
  +-- SQLite data/you-absolutely-wrong.db
  |
  +-- OpenCode chat completions, model deepseek-v4-pro
```

## Backend

- `GET /api/health`: health check.
- `GET /api/chat`: returns current session messages.
- `POST /api/chat`: validates the message, persists it, calls OpenCode, persists the bot reply.
- `DELETE /api/chat`: deletes the session and clears the cookie.

The backend reads `OPENCODE_GO_API_KEY`, `OPENCODE_MODEL`, and `PORT` from `backend/.env` through the systemd service.

## Frontend

The React app keeps only local UI state. API calls are centralized in `src/api.ts`, and the Vite dev server proxies `/api` to port `30001`.

## Operations

- Service: `proj-you-absolutely-wrong-backend.service`
- Public host: `you-absolutely-wrong.techmeat.dev`
- Internal backend port: `30001`
