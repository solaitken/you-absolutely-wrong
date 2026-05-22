# You Are Absolutely Wrong Specifications

## Product

One-page parody chat app. The user sends any statement and receives a concise disagreement from an arcade fighter persona.

## Functional Requirements

- Load existing session messages from `/api/chat`.
- Send user messages to `/api/chat` with JSON `{ "message": string }`.
- Store session messages in SQLite using an httpOnly `sessionId` cookie.
- Clear the conversation with `DELETE /api/chat`.
- Enforce message length from 1 to 2000 characters.
- Apply simple IP rate limiting.

## LLM Requirements

- Use only OpenCode via `OPENCODE_GO_API_KEY`.
- Default model: `deepseek-v4-pro`.
- Do not include GLM or any fallback provider.
- Use in-character fallback copy when the provider fails.

## Deployment Requirements

- Frontend route: `/*` served from `frontend/dist`.
- Backend route: `/api/*` proxied to `127.0.0.1:30001`.
- CORS origin: `https://you-absolutely-wrong.techmeat.dev`.
