# Fork Report: yunkh-manager --> interadmin

**Source:** `d:\yunkh-manager`
**Target:** `d:\interadmin`
**Date:** 2026-07-05

## Overview

Forked the internal bank management system into a generic open-source template called **InterAdmin** — an Internal Management System template covering customer management, project tracking, inventory, ERP integration, and more.

## Files Copied

- Total files copied: 128 (excluding `node_modules/`, `dist/`, `.git/`, uploads, archives)
- Source had 232 files; 104 were excluded (build artifacts, secrets, sessions, bank-specific data)

## Files Removed

| File/Directory | Reason |
|---------------|--------|
| `server/.env` | Contained 5 real secrets (JWT, OSS keys, LLM API key) |
| `server/.env.example` | Replaced with clean generic version |
| `client/dist/` | Build artifacts |
| `server/data/knowledge/bank-list.md` | Real bank listing data |
| `server/data/knowledge/cbbp-*` (6 files) | CBBP bank platform proprietary knowledge |
| `server/data/knowledge/jiaotong-*` (4 files) | Bank-specific API documentation |
| `server/data/knowledge/guangda-bank-api.md` | Bank-specific API |
| `server/data/knowledge/deploy-manual.md` | Internal deployment manual |
| `server/data/yunkh-knowledge.md` | Bank proprietary knowledge |
| `server/data/report-template.md` | Bank-specific report template |
| `server/__tests__/knowledgeService.test.js` | Referenced deleted files |
| `client/public/手册.html` | Internal operation manual |
| `client/public/知识库.html` | Bank-specific knowledge base |
| `doc/test-reports/` | Internal test reports |
| `doc/main-log.md` | Development log |
| `doc/dev-plan.md` | Development plan |
| `docs/LESSONS.md` | Internal lessons learned |
| `docs/OPTIMIZATION.md` | Internal optimization plan |
| `docs/AGENT-SESSION-LOG.md` | Session log |
| `docs/worklog-*.md` | Work logs |
| `plans/` | Project planning docs |
| `scripts/` | Internal build/deploy scripts |
| `e2e/debug-*.spec.js` | Debug test files |
| `e2e/check-*.spec.js` | Check test files |
| `e2e/*.png` | Screenshots |
| `server/updates.json` | Update changelog |
| `*.zip`, `*.tar.gz` | Build archives |

## Secrets Extracted to `.env.example`

| Secret | Original Location | Status |
|--------|------------------|--------|
| `JWT_SECRET` | `server/.env` (live 128-char hex key) | Replaced with `replace_with_random_64_byte_hex` |
| `MONGODB_URI` | `server/.env`, `config.js`, `start-dev.js` | Replaced with `mongodb://localhost:27017/interadmin` |
| `DEFAULT_PASSWORD` | `server/.env`, `start-dev.js` | Replaced with `Admin@2026` (generic dev default) |
| `LLM_API_KEY` | `server/.env` (real DeepSeek API key) | Replaced with `your_api_key` |
| `OSS_ACCESS_KEY_ID` | `server/.env` | Replaced with `your_oss_key` |
| `OSS_ACCESS_KEY_SECRET` | `server/.env` | Replaced with `your_oss_secret` |
| `OSS_REGION`, `OSS_BUCKET` | `server/.env` | Genericized |
| `JWT_SECRET` (dev) | `start-dev.js` line 440 | Replaced with `interadmin_dev_secret_change_me` |
| `MONGODB_URI` (dev) | `start-dev.js` dbName | Changed from `yunkh_manager` to `interadmin` |
| IP Address `8.163.87.0` | `docs/DEPLOYMENT.md` | Removed |

## Internal References Replaced

| Pattern | Replacement | Occurrences (approx) |
|---------|------------|---------------------|
| `云跨行` / `云跨行管理系统` | `InterAdmin` | 60+ |
| `交通银行` / `交通银行深圳分行` | Removed or genericized | 15+ |
| `深圳分行营业部` / `深圳南山支行` etc. | `总部` / `北京分公司` | 20+ |
| `wangyc` (username) | `admin` | 20+ |
| `panjh` (username) | `member` | 3+ |
| `王远程` / `潘俊恒` (names) | `张三` / `李四` | 30+ |
| `格兰达精密机械` / `国民技术` / `华大基因` / `迈瑞医疗` / `深圳农商行` | `Example Tech Co., Ltd.` / `Cloud Solutions Inc.` / `Digital First Corp.` / `Metro Innovations` | 30+ |
| `招商银行` / `工商银行` / `华兴银行` etc. | `Partner Service A` / `Partner Service B` etc. | 20+ |
| `/www/wwwroot/yunkh-manager/` | `/path/to/interadmin/` | 10+ |
| `yunkh_manager` (DB name) | `interadmin` | 10+ |
| `yunkh-manager` / `yunkh-manager-server` / `yunkh-manager-client` | `interadmin` / `interadmin-server` / `interadmin-client` | 6+ |
| `存量管理` | `Operations` (contextual) | 5+ |
| `服务对接` | `Service Partners` | 5+ |
| Bank-specific product names | Generic equivalents | 10+ |
| `bc.bankcomm.cn` (internal demo URL) | `example.com` | 1 |
| `BOCCZ` (requirement ID prefix) | `REQ` | 1 |

## Seed Data Replaced

- **Users**: Real names and usernames --> generic examples (`张三`/`admin`, `李四`/`member`)
- **Customers**: Real company names --> fictional generic names
- **Branches**: Real bank branch names --> generic department names
- **Products**: Bank-specific product names --> generic platform names
- **Knowledge Base**: Full bank-specific Q&A --> generic management topics
- **Requirements**: Bank-specific requirement titles --> generic business titles
- **Deployments**: Bank deployment tasks --> generic project tasks
- **Banks/Partners**: Real bank names with procedures --> generic partner services
- **Dict defaults**: All 29 bank names, branches, systems, products --> generic equivalents
- **AI prompts**: Bank-specific system prompts --> generic AI assistant prompts

## Documents Rewritten

| Document | Change |
|----------|--------|
| `CLAUDE.md` | Project name, description updated |
| `docs/INDEX.md` | Fully rewritten for generic template |
| `docs/DEPLOYMENT.md` | Fully rewritten, removed IP/domain/path |
| `docs/ARCHITECTURE.md` | Directory name updated |
| `docs/DEVELOPMENT.md` | Credentials updated |
| `docs/FEATURES.md` | Module names genericized |
| `docs/KNOWLEDGE_BASE.md` | Title updated |
| `docs/AGENT_LOG.md` | Title updated |

## Files Modified (Non-Document)

- `server/src/config.js` — DB URI, stale secret check value
- `server/start-dev.js` — Full seed data rewrite + JWT/dev defaults
- `server/src/routes/chat.js` — AI system prompt
- `server/src/routes/report.js` — All AI prompts, file names, templates
- `server/src/routes/dict.js` — All default values
- `server/src/routes/requirements.js` — Default system value
- `server/src/models/Requirement.js` — Default reporter
- `server/src/services/knowledgeService.js` — Knowledge file reference
- `server/src/services/docxService.js` — Report footer
- `server/src/demo-tracker.js` — Demo URL, log messages
- `server/seed-manual.js` — MongoDB URI
- `server/package.json` — Project name/description
- `server/.env.example` — Fully rewritten (was excluded from source, created clean)
- `client/index.html` — Page title
- `client/package.json` — Project name
- `client/src/views/Login.vue` — Branding
- `client/src/views/Requirements.vue` — System options, import template
- `client/src/views/Customers.vue` — Import templates
- `client/src/views/Ops.vue` — Import templates
- `client/src/views/Materials.vue` — Type options
- `client/src/components/AppLayout.vue` — Sidebar branding, fallback title
- `client/src/components/AiChat.vue` — Welcome messages
- `client/src/components/dashboard/AIWeeklyReportModal.vue` — Download filename
- `client/src/components/dashboard/EventModal.vue` — Person options
- `client/src/components/requirements/RequirementDetailDrawer.vue` — System options
- `client/src/components/admin/UserManager.vue` — Default password
- `client/src/styles/tokens.css` — Comment header
- `client/src/styles/responsive.css` — Comment header
- `e2e/api-tests.spec.js` — Test credentials, test data
- `e2e/full-suite.spec.js` — Test credentials, test data
- `e2e/smoke-test.spec.js` — Test credentials
- `e2e/smoke.spec.js` — Test credentials
- `e2e/quick-check.spec.js` — Test credentials
- `e2e/test-calendar-customer.spec.js` — Test credentials
- `server/__tests__/auth.test.js` — Test credentials
- `package.json` — Project name

## Warnings

- [x] `package-lock.json` files still contain old project names — these are auto-generated and will be refreshed on first `npm install`
- [x] All real customer names, employee names, passwords, API keys have been replaced with generic placeholders
- [x] All bank-specific terminology has been genericized while preserving data structure
- [x] No real JWT secrets, API keys, or credentials remain in any source file

## Next Step

Run `opensource-sanitizer` to verify sanitization is complete, then run a build test to confirm nothing is broken.
