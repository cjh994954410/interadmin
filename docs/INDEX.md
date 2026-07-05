# InterAdmin — Document Index

> Internal Management System Template
> Stack: Vue 3 + Ant Design Vue 4 + Pinia + Express + MongoDB
> License: MIT
> Last Updated: 2026-07-05

## Quick Start

```bash
./setup.sh              # One-command setup
cd server && node start-dev.js    # Backend (in-memory MongoDB)
cd client && npx vite --port 5173 # Frontend
# Open http://localhost:5173 — login admin / Admin@2026
```

## Document Navigation

| Document                        | Content                         | Audience        |
| ------------------------------- | ------------------------------- | --------------- |
| [README.md](../README.md)       | Project overview, quick start   | Everyone        |
| [Architecture](ARCHITECTURE.md) | Project structure, data flow    | Developers      |
| [Development](DEVELOPMENT.md)   | Setup, coding standards, local  | Developers      |
| [Features](FEATURES.md)         | Module feature details          | Product/Dev     |
| [Deployment](DEPLOYMENT.md)     | PM2, Backup, SSL                | DevOps          |
| [API](API.md)                   | API endpoints, request/response | Frontend Devs   |
| [CLAUDE.md](../CLAUDE.md)       | Claude Code AI agent guide      | AI-assisted dev |

## Development Commands

```bash
# Local dev (no MongoDB install needed)
cd server && node start-dev.js    # In-memory MongoDB + seed data + :3000
cd client && npx vite --port 5173 # Vite HMR on :5173

# Production build
cd client && npm run build       # Output: dist/

# Testing
cd server && npm test            # Backend unit tests
npx playwright test e2e/smoke-test.spec.js  # Frontend E2E (11 pages)
```

## Configuration

```bash
cp server/.env.example server/.env
# Edit JWT_SECRET and DEFAULT_PASSWORD before production
```

## External Links

- **GitHub**: https://github.com/wang-yuancheng133/interadmin
- **Issues**: https://github.com/wang-yuancheng133/interadmin/issues
