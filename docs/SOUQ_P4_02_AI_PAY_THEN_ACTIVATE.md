# P4-02 — AI add-on pay-then-activate server gate (verify)

**Date:** 2026-12-18  
**Scope:** Verify only — **billing behavior change needs Owner unlock** (backlog deferred)  
**Rules:** zero-mock · UI hide ≠ security · `store_id` isolation · AR/EN messages OK

---

## What works (server gate present)

| Gate | Path |
|------|------|
| Usage assert | `StoreAiSuiteAccess::assertModule()` — unpaid + trial exhausted → `payment_required` |
| Call sites | `StoreAiSuiteController`, `AiMediaController`, `SocialAiAgentController` |
| Master unlock | `MasterOpenAiController` grant/comp → `paid` / `comped` + `usage_unlocked` |
| Dual path | `public/api/openai_management.php` mirrors unlock flags |
| Catalog / trial | Free trial **5** · packages Basic/Pro/Ultra priced · tests in `StoreAiTrialAndPaymentTest` |
| Auth | Payment submit endpoints require auth (401 without session) |

---

## Gaps (pay-then-activate broken / Instant)

| ID | Issue | Risk |
|----|--------|------|
| **G1** | `StoreAiSuiteController@submitPayment` sets `StoreAiPayment.status = approved` + **`applyPaymentUnlock` immediately** — no Master review | Instant unlock on self-proof (zero-mock / pay-first fail) |
| **G2** | Online card path invents `status=paid` + unlock without real Moyasar/Stripe charge verify | Fake Instant payment |
| **G3** | Comment on submit: “unlocks limits immediately” | Product law conflict with Master-approve flow |

**Data keep:** Unlock does not wipe catalog — only config flags / quotas.

---

## Recommended fix (Owner unlock required)

1. `submitPayment` → status **`pending`** · **do not** call `applyPaymentUnlock`  
2. Master approve AI payment → then `applyPaymentUnlock` + notify  
3. Online card → real gateway `verifyPayment` success only → approved; else pending/fail  
4. Feature test: unpaid generate → 402/403 · pending proof → still gated · Master approve → ok

---

## Fix applied (2026-12-18)

| Gap | Fix |
|-----|-----|
| G1 | `submitPayment` → `status=pending` · **no** `applyPaymentUnlock` · Master approve path unchanged |
| G2 | `onlinePayment` → **no** invent paid/unlock · 422 Not Connected / gateway_required · bank proof + Master |

## Status

**P4-02 FIX CODE DONE** · deploy ask · live smoke after deploy
