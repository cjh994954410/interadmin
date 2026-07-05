# Deployment Guide

## Server Setup

| Item        | Value                       |
| ----------- | --------------------------- |
| OS          | Ubuntu / Debian             |
| Web Server  | Nginx                       |
| Process Mgr | PM2 (`pm2 list`)            |
| Database    | MongoDB                     |

## Initial Deployment

```bash
# 1. Install dependencies
cd /path/to/interadmin/client && npm install --production
cd /path/to/interadmin/server && npm install --production

# 2. Create .env (see .env.example)
cp server/.env.example server/.env
# Edit server/.env with your actual values

# 3. Build frontend
cd client && npm run build

# 4. Start
pm2 start /path/to/interadmin/server/src/app.js --name interadmin

# 5. Seed knowledge base (optional)
cd server
MONGODB_URI=mongodb://localhost:27017/interadmin node seed-manual.js
```

## Update Deployment

```bash
cd /path/to/interadmin
git pull
cd client && npm install --production && npm run build
cd ../server && npm install --production
pm2 restart all
nginx -s reload
```

## Environment Variables (server/.env)

| Variable           | Description           | Required          |
| ------------------ | --------------------- | ----------------- |
| `JWT_SECRET`       | JWT signing key       | Yes               |
| `DEFAULT_PASSWORD` | New user default pw   | Yes               |
| `MONGODB_URI`      | MongoDB connection    | Default localhost |
| `PORT`             | Server port           | Default 3000      |
| `LLM_API_KEY`      | AI API key            | AI features only  |
| `CORS_ORIGIN`      | CORS origin           | Default localhost |

## Nginx Config

- Reverse proxy: `http://127.0.0.1:3000`
- Static files: point root to `client/dist`
- SSL: configure via Let's Encrypt

## PM2 Commands

```bash
pm2 list                                    # List processes
pm2 logs interadmin --lines 20              # View logs
pm2 restart all                             # Restart
pm2 delete all                              # Stop and remove
pm2 start /path/to/interadmin/server/src/app.js --name interadmin  # Start
```

## Backup

### MongoDB (daily at 3am)

```bash
mongodump --db=interadmin --out=/backup/mongo/$(date +%Y%m%d)
find /backup/mongo -type d -mtime +7 -exec rm -rf {} \;
```

## Troubleshooting

| Issue         | Check                                                |
| ------------- | ---------------------------------------------------- |
| Login 500     | Verify JWT_SECRET and DEFAULT_PASSWORD in server/.env |
| Page 429      | Rate limit hit; restart PM2, clear cache             |
| Frontend stale| Check dist/ timestamps, run `nginx -s reload`       |
| Load failure  | `pm2 logs interadmin --lines 5` for backend errors   |
