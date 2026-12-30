# Repository Structure Map

**Updated:** 2026-12-18 · Phase 0  
**Purpose:** Orient agents. Do not delete unknown folders without Owner approval.

| Path | Purpose |
|------|---------|
| `AGENTS.md` | Boot + locks + commands for every new agent |
| `.cursor/rules/` | Always-on project laws (deploy, zero-mock, i18n, locks) |
| `.cursor/skills/` | e.g. release-gate-trio |
| `stores/<slug>/` | Per-store map + new store-only code, scripts, docs (`store-folders-lean-code.mdc`) |
| `src/` | Vite React admin SPA + storefront theme runtime |
| `src/components/master/` | Master Admin screens |
| `src/components/store/` | Merchant dashboard modules |
| `src/components/storefront/` | Shared checkout/customer chrome |
| `src/themes/` | Flagship + Selia + foundation + common themes |
| `src/auth/` | Portal auth, plans, invites, storefront customer |
| `src/i18n/` | AR/EN chrome + autoBilingual helpers |
| `src/data/mockData.ts` | Dev/seed INITIAL_* — **banned as live truth** |
| `apps/api/` | Laravel 11 API |
| `apps/api/app/Http/Controllers/Api/` | ~84 API controllers |
| `apps/api/app/Services/` | Payments, social, growth, courier, AI, provision |
| `apps/api/database/migrations/` | ~89 migrations |
| `public/` | Hostinger web root artifacts |
| `public/api/` | ~39 PHP dual-path handlers (must stay aligned with Laravel) |
| `public/images/` | Static / placeholder media |
| `database/hostinger/` | SQL schema/seed helpers |
| `docs/` | Plans, execution, playbook audit artifacts |
| `designs/` | Pixel UI truth packs |
| `scripts/` | deploy, smoke, gate, FTP helpers |
| `tests/` | Front/unit where present |
| `data/` | Packs (e.g. pptx studio) — not live DB |
| `dist/` | Vite build output (deploy artifact) |
| `.deploy-snap*` / `.deploy-manifests/` | Delta deploy safety |
| `backups/` | Local backups — do not treat as source of truth |
| `node_modules/` | Dependencies (never commit changes casually) |

### Themes under `src/themes/`

| Dir | Role |
|-----|------|
| `souqSelia/` | Default/Selia pack (Flowers + many tenants) |
| `souqGlobalFoundation/` | Foundation / souq-default DB theme |
| `souqCommon/` | Common retail pack helpers |
| `coffeeRoasters/` | Flagship HiBrew (UI lock) |
| `meccaGifts/` / `flowersPremium/` | Flowers legacy paths |
| `saudiaTransport/` | Bleco / car |
| `settings/` · `shared/` | Shared theme settings helpers |

### Docs playbook artifacts (this audit)

- `SOUQ_AUDIT.md`  
- `SOUQ_BACKLOG.md`  
- `SOUQ_EXECUTION_LOG.md`  
- `SOUQ_API_INTEGRATION_MATRIX.md`  
- `SOUQ_LAST_THREE_DAYS_RECOVERY_AUDIT.md`  
- `SOUQ_ENVIRONMENT_PARITY_REPORT.md`  
- `SOUQ_REPOSITORY_STRUCTURE.md`  
- `SOUQ_OPTIMIZATION_REPORT.md`  
