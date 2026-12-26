# 50 — Three Host Architecture · Master · Central · Flowers (LIFETIME)

**Owner:** Fahad · **Updated:** 2026-12-18  
**Audience:** Har naya AI / Cursor agent — chat history nahi aati; yeh file = truth.  
**Related:** `AGENTS.md` · `master-admin-security-control.mdc` · `src/auth/masterHost.ts` · `src/api/client.ts`

---

## 0) 30-second map

| Role | Domain | Hostinger account | Kya rakho |
|------|--------|-------------------|-----------|
| **Master + Souq public UI** | `https://www.souq-point.com` | **Alag** (`u794385512…`) | SPA only (Master dashboard + public marketing/UI). **No** Laravel API / MySQL here. |
| **Central API + DB + store tenants** | `https://mieraf-ksa.com` | **Alag** (`u393490678…`) | Laravel `/api` · Hostinger MySQL · coffee/bleco/new stores storefront+admin SPA |
| **Flowers flagship** | `https://giftshop-sa.com` | **Alag** (`u920689430…`) | Flowers storefront + `/admin` only. **Master banned** (bounce → souq-point). |

**Absolute:** API + database = **central only**. Souq Point browser hamesha `https://mieraf-ksa.com/api` call karta hai (`getApiBase()` / `CENTRAL_LIVE_API`).

---

## 1) Master Admin (Souq Point)

| Item | Value |
|------|--------|
| Public domain | `https://www.souq-point.com` |
| Login | `https://www.souq-point.com/master/login` |
| Dashboard | `https://www.souq-point.com/master` (tabs e.g. `?tab=ai-providers`) |
| Email | `info@souq-point.com` |
| Code lock | `src/auth/masterHost.ts` · `.cursor/rules/master-admin-security-control.mdc` |
| FTP (local `.env` only — never git) | `FTP_SOUQ_POINT_HOST` / `USER` / `PASSWORD` / `DIR` |
| Deploy script | `node scripts/deploy-souq-point-master.mjs` (`--skip-build` after vite build) |

**Ban:** Serve Master UI as the *canonical* public URL on `mieraf-ksa.com/master` forever — cutover = bounce mieraf `/master*` → souq-point (after SPA live on souq-point). Flowers already bounces.

---

## 2) Central (mieraf) — API · DB · tenant stores

| Item | Value |
|------|--------|
| Host | `https://mieraf-ksa.com` |
| API | `https://mieraf-ksa.com/api` |
| Health | `GET /api/health` → `active_live_mysql` |
| DB | Hostinger MySQL (`store_id` isolation) |
| Stores | `store-coffee`, `store-bleco`, `store-souq-default`; new merchants `{slug}.souq-point.com` on Cloud hosting |
| FTP | `FTP_CENTRAL_*` in local `.env` |
| Deploy | `npm run deploy:fast:central` / `deploy:api` (Owner ask only) |

CORS / Sanctum must include `https://www.souq-point.com` + `https://souq-point.com` so Master SPA may call central API.

---

## 3) Flowers (giftshop)

| Item | Value |
|------|--------|
| Host | `https://giftshop-sa.com` |
| Store | `store-1` |
| Master | **Banned** — `.htaccess` → `https://www.souq-point.com/master/login` |
| FTP | `FTP_FLOWERS_*` |
| Deploy | `npm run deploy:fast:flowers` (Owner ask only) |

---

## 4) Deploy kab / kahan (agents)

| Change type | Deploy target |
|-------------|----------------|
| Master UI / Souq Point SPA only | **souq-point** only (`deploy-souq-point-master.mjs`) |
| API / Laravel / AI packages / DB migrations | **central** (`deploy:api` / Laravel hotfiles) |
| Coffee / bleco / souq-default storefront+admin | **central** SPA |
| Flowers storefront+admin | **flowers** |
| Same UI on Master + central admin | Often **souq-point + central** (2) — not always flowers |

**Har baar 3 jagah nahi.** Owner explicitly bole tab hi `deploy:*` / FTP.

---

## 5) Security (locked)

1. **Secrets** — FTP, DB, `GEMINI_API_KEY`, `OPENAI_API_KEY`, Clerk secret → `apps/api/.env` / root `.env` only · **never** Vite `VITE_*` · never commit.
2. **Master session** — `portal: master` + server `super_admin` gate on Master APIs.
3. **Tenant isolation** — har commerce / AI usage / payment row = `store_id`. Store A ≠ Store B.
4. **Payments / AI packages** — server enforce plan + purchase + gates (`AiApiPackageCatalog`, `ai_api_store_gates`). UI hide ≠ security.
5. **Souq Point host** — no production MySQL credentials required on that Web App; SPA talks to central API only.

---

## 6) Master AI usage · packages · KPIs (platform law — build order)

**One central API** serves **all merchants** (isolated by `store_id`). Master Admin must eventually show (real DB — zero mock):

| KPI / flow | Meaning |
|------------|---------|
| Per-store usage | Images · chat · video · voice counts |
| Model | Which provider/model used |
| Payments | Packages bought · SAR · remaining credits |
| Expiry | Packages / offers nearing end → notification |
| Reminders | Payment due / flow-back reminder |
| After pay | Upgrade subscription · unlock single or multi features |
| Packages | Single feature SKU **or** multi-feature bundles |

**Existing code anchors (extend — do not rebuild):**  
`AiApiPackage` · `AiApiPackageCatalog` · `MasterAiSubscriptionController` · `StoreAiSuiteAccess` · Master tabs `ai-providers` / Gemini / OpenAI.

**Ban:** Invent usage KPIs · cross-tenant decorate · Instant Connected · fake remaining credits.

---

## 7) Agent boot checklist (this surface)

1. Read this file + `AGENTS.md` §1 hosts table.  
2. Confirm Master URL = souq-point (not giftshop; mieraf only as API origin / cutover).  
3. Deploy only if Owner asks; pick **one** FTP target.  
4. Live probe: `https://www.souq-point.com/master/login` + `https://mieraf-ksa.com/api/health`.  
5. End turn: **Ho gaya** / **Baqi**.

---

## 8) Status (2026-12-18)

| Item | Status |
|------|--------|
| Architecture decision (3 hosts) | **LOCKED** |
| FTP_SOUQ_POINT_* in local `.env` | Set (gitignored) |
| Deploy script | `scripts/deploy-souq-point-master.mjs` |
| Live Master on souq-point | Probe after Owner deploy finishes |
| Mieraf `/master` → souq-point bounce | Pending Owner confirm after SPA live |
| Master AI usage KPI cards full | **BACKLOG** — extend existing AI package APIs |
