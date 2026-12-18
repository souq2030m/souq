# Souq SaaS — Prioritized Backlog

**Updated:** 2026-12-18 (Phase 0 audit)  
**Source:** Autonomous Master Playbook v2 + live probes + dirty-tree / transcript recovery  
**Rules:** One isolated task · no production deploy without Owner · no fake Connected · no rebuild locked surfaces

---

## Gate before any code task

| ID | Gate | Status |
|----|------|--------|
| **G0** | Dirty tree: keep WIP · no discard · classify first · selective commits only | **CLEARED** (Owner “G” + classify doc) |
| **G1** | Commit/push task branches to `souq` allowed this playbook session | **CLEARED** (Owner “G”) |
| **G2** | Never deploy production without explicit Owner ask | Locked |

See `docs/SOUQ_DIRTY_TREE_CLASSIFICATION.md`.

---

## P0 — Critical / stability / unfinished recovery

| ID | Task | Why | Risk | Deps |
|----|------|-----|------|------|
| **P0-01** | Dirty tree classify | **DONE** → `SOUQ_DIRTY_TREE_CLASSIFICATION.md` | — | — |
| **P0-02** | Coffee checkout OTP/order | **b+F1 LIVE on central** · real OTP E2E baqi | Medium | Owner inbox |
| **P0-03** | Categories ⋮ menu — browser QA | **CODE OK** body portal `FloatingPopover` · live cats API 200 · **Owner click-confirm** (local Vite down) | Low | Owner UI |
| **P0-04** | Products sync button remove | **CODE OK** — `StoreProducts` mein Sync CTA nahi · live admin login Owner confirm | Low | Owner login |
| **P0-05** | AI media 500 + overlap | **API FIXED** SQLite `datetime()` → MySQL `ORDER BY created_at` · media+quota **200** · UI overlap Owner login baqi | Low | Owner UI |
| **P0-06** | Live DB card off merchant | **CODE DONE** — removed from `StoreSettings` · Master-only · live after UI deploy | Low | deploy ask |
| **P0-07** | Language pill hide | **DONE** — PrefsSwitcher removed from `StoreTopBar` (Settings still has locale) | Low | deploy |
| **P0-08** | 4 discount types | **DONE code** `5a330a4` + `46c6844` + editor panel wire · live save probe after deploy | Low | deploy ask |
| **P0-09** | Flowers vs central same DB name | **DOCUMENTED** — both health → `u393490678_ksa` (see P1-01) | Docs | — |

## P1 — Production commerce / tenant / parity

| ID | Task | Why |
|----|------|-----|
| **P1-01** | Environment parity flowers vs central | **DONE probe** · same SPA `Dz0z9jlq` · same DB name · `SOUQ_P1_01_ENV_PARITY.md` |
| **P1-02** | Coffee live theme Selia vs HiBrew lock — Owner decision (document, do not redesign) | Conflict |
| **P1-03** | souq-default `active_theme_id` foundation vs Selia intent | docs/47 |
| **P1-04** | Dual-path audit shipping/pay/orders | **DONE** · `SOUQ_P1_04_DUAL_PATH_AUDIT.md` · D1 Laravel fallback fixed (uncommitted) |
| **P1-05** | Zero-mock: `INITIAL_*` never live hydrate on API fail | **DONE** · `SOUQ_P1_05_INITIAL_LIVE_HYDRATE.md` · UI deploy ask |

## P2 — UI/UX · AR/EN · responsive

| ID | Task |
|----|------|
| **P2-01** | Dead / non-working buttons audit (Owner Dec 13) | **DONE inventory** · `SOUQ_P2_01_DEAD_BUTTONS_AUDIT.md` · wire only after Owner pick |
| **P2-02** | Chart/KPI real-data audit (`AUD-CHARTS`) | **DONE inventory** · `SOUQ_P2_02_CHARTS_KPI_AUDIT.md` — no invent strip needed |
| **P2-03** | Selia storefront mobile polish only where Owner unlocks |

## P3 — Integrations (implement only with access)

| ID | Task | Blocker type |
|----|------|--------------|
| **P3-01** | Meta social publish E2E verify per store | Credentials / app review |
| **P3-02** | TikTok OAuth E2E | App keys + review |
| **P3-03** | Moyasar/Tabby webhook signature verify sandbox | Store keys |
| **P3-04** | WhatsApp template / opt-in path | Business verification |
| **P3-05** | Google Site Kit connect status real | OAuth client |
| **P3-06** | Gemini/OpenAI quota packages finish (uncommitted migrations) | Keys + billing policy |

## P4 — Subscriptions / AI add-ons / Master

| ID | Task |
|----|------|
| **P4-01** | Plan expire → grace → Free downgrade preserves data (code path verify) |
| **P4-02** | AI add-on pay-then-activate server gate |
| **P4-03** | KYC merchant + Master review (uncommitted) |

## P5 — Optimization (after measure)

| ID | Task |
|----|------|
| **P5-01** | Bundle/large-file baseline → split only with benefit |
| **P5-02** | Image inventory / WebP derivatives |
| **P5-03** | Docs consolidate (archive obsolete, don’t delete blindly) |

## Explicitly deferred (need Owner / provider)

- Production deploy of any WIP  
- Payment/pricing/billing behavior changes  
- Real WhatsApp/SMS/email blast to customers  
- Social publish / ads spend  
- DNS / Hostinger plan changes  
- Calling agents (Retell) production  
- Force-push / history rewrite  

---

## Next automatic task

1. **P0-02 OTP E2E** — Owner real inbox.  
2. **P0-03 / P0-04 / P1-02** — Owner UI / theme intent.  
3. **P2-03** — Selia mobile polish **only** when Owner unlocks.  
4. Owner pick from P2-01 (SOON unlock / AI tile / GlobalModal).
