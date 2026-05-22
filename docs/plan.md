# You Are Absolutely Wrong Plan

## Build

- Copy the production `absolutely-wrong` template.
- Remove GLM and keep OpenCode as the only provider.
- Set the backend to port `30001`.
- Redesign the frontend toward an arcade fighting-game style.
- Generate a new pixel fighter bot avatar and favicon.

## Verify

- Backend: `npm install && npx tsc`.
- Frontend: `npm install && npm run build && npm test`.
- Live health: `GET /api/health` returns `200`.
- Live frontend returns built HTML.

## Deploy

- Caddy serves `frontend/dist` and proxies `/api/*`.
- systemd user service runs `node dist/index.js` from `backend`.
- GitHub Actions builds and triggers deployment on pushes to `main`.
