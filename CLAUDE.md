# InterAdmin — AI Agent Guide

> Internal Management System Template
> Vue 3 + Ant Design Vue 4 + Pinia + Express + MongoDB
> Full navigation: [docs/INDEX.md](docs/INDEX.md)

## Project Overview

- **Name**: InterAdmin — Internal Management System Template
- **Stack**: Vue 3 (Composition API) + Ant Design Vue 4 + Pinia + Express + MongoDB
- **Port**: 3000 (API) + 5173 (Vite dev)
- **Modules**: 11 business modules (see docs/FEATURES.md)
- **License**: MIT

## Quick Start

```bash
./setup.sh              # First-time setup (installs dependencies, creates .env)

# Terminal 1 — Backend (in-memory MongoDB, no DB install needed)
cd server && node start-dev.js    # Express API on :3000

# Terminal 2 — Frontend
cd client && npx vite --port 5173 # Vite HMR on :5173

# Open: http://localhost:5173 — Login: admin / Admin@2026
```

## Development Commands

```bash
# Backend
cd server
npm run dev             # Start with nodemon (requires external MongoDB)
node start-dev.js       # Quick start: in-memory MongoDB + seed data + Express
npm test                # Run Vitest tests

# Frontend
cd client
npx vite --port 5173    # Dev server with HMR
npm run build           # Production build → dist/

# E2E Tests
npx playwright test e2e/smoke-test.spec.js  # 11-page smoke test

# Docker-like setup (optional)
cp server/.env.example server/.env  # Edit with your values
cd server && npm run dev            # Use with external MongoDB
```

## Architecture

```
Browser → Vite (5173) → proxy /api → Express (3000) → MongoDB
         └─ Static: Vite dev server / client/dist
```

- **Routing**: Express → `/api/*` prefix, Vue Router → SPA pages
- **Auth**: JWT `Authorization: Bearer <token>`, middleware `auth` + `requirePermission`
- **Pagination**: `server/src/utils/paginate.js`, limit cap 1000
- **State**: Pinia stores — `useAuth.js` (auth state), `useDict.js` (dictionary cache)
- **Components**: combobox (select + input) / tags (multi-select) / DatePicker (must use dayjs objects)
- **Mobile**: `responsive.css`, 768px breakpoint accordion boards

## Key Files

```
client/src/styles/tokens.css     — Design tokens (colors/spacing/fonts/shadows)
client/src/styles/global.css     — Ant Design overrides + drawer layout
client/src/styles/responsive.css — Mobile responsive styles
client/src/api/client.js         — Axios instance (baseURL: /api)
server/src/middleware/auth.js    — JWT verification + permission check
server/src/utils/paginate.js     — Server-side pagination + search + filter
server/src/routes/deployments.js — Deploy → go-live → Ops customer core logic
server/src/config.js             — Centralized config (env vars with defaults)
server/start-dev.js              — Dev start script (in-memory MongoDB + seed data)
test-full.js                     — Full API test suite (116 items)
e2e/smoke-test.spec.js           — Playwright frontend smoke test (11 pages)
```

## Key Conventions

1. **Adding a field requires 4 changes**: Model → Route → Template → Script (see docs/DEVELOPMENT.md)
2. **Boolean fields**: Frontend uses `value="1"/"0"`, openDetail converts, Mongoose auto-converts
3. **Fixed drawer footer**: Wrap content in `.drawer-scroll` class, footer is last child of drawer-body
4. **Server-side pagination**: Tables use `{ total, current, pageSize }`, `@change` updates pageSize
5. **No transactions**: Production MongoDB is standalone, no `session.withTransaction()`

## Code Review Rules

Code reviews are enforced via the `review-gating` rule. All changes must be reviewed by an entity different from the author.

| Change Scope                          | Review Method                         |
| ------------------------------------- | ------------------------------------- |
| Security-sensitive (auth/permissions) | `security-reviewer` agent (required)  |
| Core business logic (3+ files)        | `code-reviewer` agent (required)      |
| Single file change                    | `code-reviewer` or main conversation |
| Config/docs/styles (no logic)         | Self-review acceptable                |

## CSS Modification Rules

After modifying `.css` files:
1. Run `npm run build` to verify compilation
2. List changed selectors and properties in the response for visual confirmation

## Configuration

All configuration via environment variables. See `server/.env.example`:

| Variable           | Required | Description              | Default                            |
| ------------------ | -------- | ------------------------ | ---------------------------------- |
| `JWT_SECRET`       | Yes      | JWT signing key          | -                                  |
| `DEFAULT_PASSWORD` | Yes      | New user default password | -                                  |
| `MONGODB_URI`      | No       | MongoDB connection       | `mongodb://localhost:27017/interadmin` |
| `PORT`             | No       | Server port              | `3000`                             |
| `NODE_ENV`         | No       | Runtime environment      | `development`                      |
| `CORS_ORIGIN`      | No       | CORS origin              | `http://localhost:5173`            |
| `LLM_API_KEY`      | No       | AI features (DeepSeek)   | -                                  |
