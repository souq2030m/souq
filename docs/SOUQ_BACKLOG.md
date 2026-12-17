# Souq SaaS — Prioritized Backlog

**Updated:** 2026-12-18 (Phase 0 audit)  
**Source:** Autonomous Master Playbook v2 + live probes + dirty-tree / transcript recovery  
**Rules:** One isolated task · no production deploy without Owner · no fake Connected · no rebuild locked surfaces

---

## Gate before any code task

| ID | Gate | Status |
|----|------|--------|
| **G0** | Owner decides how to handle **~473 dirty files** (stash / selective commit / WIP branch / discard with approval) | **BLOCKED: APPROVAL** |
| **G1** | Playbook wants auto commit+push; repo lock `owner-fahad-deploy-push-verify` + user git rules require Owner ask | **BLOCKED: APPROVAL** — ask once for this playbook session |
| **G2** | Never deploy production without explicit Owner ask | Locked |

Until **G0** clears, agent may only add/update audit docs and do read-only probes.

---

## P0 — Critical / stability / unfinished recovery

| ID | Task | Why | Risk | Deps |
|----|------|-----|------|------|
| **P0-01** | Inventory + classify dirty tree into safe WIP commits (no secrets, no `git add .`) | Prevents loss / overwrite | High if wrong files committed | G0 |
| **P0-02** | Recover Dec 13 open list: coffee checkout OTP/order test evidence | Owner-reported unfinished | Medium | G0 |
| **P0-03** | Categories ⋮ menu clip — finish browser verify | Partial fix claimed | Low UI | G0 |
| **P0-04** | Products sync button remove — finish | Partial | Low | G0 |
| **P0-05** | AI image/video pages — `/api/media` 500 + overlap | Broken surface | Medium | G0, credentials if needed |
| **P0-06** | Master Live DB card — hide from merchant path | Security/UX | Medium | G0 |
| **P0-07** | Language pill hide regression | i18n chrome | Low | G0 |
| **P0-08** | Product Edit · 4 discount types — complete or classify incomplete | Partial | Medium | G0 |
| **P0-09** | Confirm flowers vs central DB reality vs docs (health shows same `u393490678_ksa`) | Ops truth | Docs only first | — |

## P1 — Production commerce / tenant / parity

| ID | Task | Why |
|----|------|-----|
| **P1-01** | Environment parity: which commit/build is on flowers vs central live | Local ≠ live |
| **P1-02** | Coffee live theme Selia vs HiBrew lock — Owner decision (document, do not redesign) | Conflict |
| **P1-03** | souq-default `active_theme_id` foundation vs Selia intent | docs/47 |
| **P1-04** | Dual-path audit: Laravel vs `public/api` for shipping/payments/orders | Drift risk |
| **P1-05** | Zero-mock: ensure `INITIAL_*` never used as live hydrate on API fail | Policy |

## P2 — UI/UX · AR/EN · responsive

| ID | Task |
|----|------|
| **P2-01** | Dead / non-working buttons audit (Owner Dec 13) |
| **P2-02** | Chart/KPI real-data audit (`AUD-CHARTS`) |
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

## Next automatic task (when gates clear)

1. Clear **G0** + **G1** with Owner one-liner answers.  
2. Execute **P0-01** on a dedicated branch (docs-only commit of Phase 0 artifacts is lowest risk first).  
3. Then **P0-05** or **P0-02** by severity after reproduce.
