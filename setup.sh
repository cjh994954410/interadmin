#!/usr/bin/env bash
set -euo pipefail

# InterAdmin — First-time setup
# Usage: ./setup.sh
# This script installs all dependencies and prepares the project for development.

echo "=== InterAdmin Setup ==="
echo ""

# ── Prerequisites ──
echo "[1/5] Checking prerequisites..."

if ! command -v node > /dev/null 2>&1; then
  echo "Error: Node.js is required. Install it from https://nodejs.org/ (version >= 18)"
  exit 1
fi

NODE_VERSION=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
  echo "Error: Node.js >= 18 is required. Current: $(node -v)"
  echo "Install from https://nodejs.org/"
  exit 1
fi

echo "  Node.js $(node -v) ✓"
echo "  npm $(npm -v) ✓"

# ── Environment ──
echo ""
echo "[2/5] Setting up environment..."

if [ ! -f server/.env ]; then
  cp server/.env.example server/.env
  echo "  Created server/.env from .env.example"
  echo "  IMPORTANT: Edit server/.env and set JWT_SECRET before production use!"
else
  echo "  server/.env already exists — skipping"
fi

# ── Install dependencies ──
echo ""
echo "[3/5] Installing server dependencies..."
cd server
npm install
cd ..

echo ""
echo "[4/5] Installing client dependencies..."
cd client
npm install
cd ..

echo ""
echo "[5/5] Installing root dependencies..."
npm install

# ── Done ──
echo ""
echo "=============================================="
echo "  InterAdmin setup complete!"
echo "=============================================="
echo ""
echo "Next steps:"
echo ""
echo "  1. Edit server/.env with your configuration:"
echo "     - Set JWT_SECRET (required):"
echo "       node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\""
echo "     - Set DEFAULT_PASSWORD (required)"
echo ""
echo "  2. Start the development server:"
echo ""
echo "     # Terminal 1 — Backend (in-memory MongoDB, no DB install needed)"
echo "     cd server && node start-dev.js"
echo ""
echo "     # Terminal 2 — Frontend"
echo "     cd client && npx vite --port 5173"
echo ""
echo "  3. Open http://localhost:5173"
echo "     Login: admin / Admin@2026"
echo ""
echo "  4. Using Claude Code? CLAUDE.md has full context:"
echo "     claude"
echo ""
echo "  For detailed docs, see docs/INDEX.md"
echo ""
