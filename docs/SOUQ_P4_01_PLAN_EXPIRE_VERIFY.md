# P4-01 — Plan expire → grace → Free downgrade (code path verify)

**Date:** 2026-12-18  
**Scope:** Inspect only — no billing behavior change without Owner unlock  
**Stores:** ALL tenants via `store_id` + `subscriptions` row

---

## Verdict

| Step | Present? | Notes |
|------|----------|--------|
| Trial / active | Yes | `App\Support\Subscriptions` + SPA mirror `src/auth/subscriptions.ts` |
| Grace (7 days) | Yes | After `ends_at`; **writable = true** during grace |
| Expired | Yes | After grace; **writable = false** — commerce writes 403 via `subscription.writable` |
| Suspended | Yes | Master can suspend; writable false |
| Auto **Free** plan downgrade | **No** | Expire does **not** set `stores.plan` / `plan_id` → `free` |
| Catalog / orders wipe on expire | **No** (good) | Middleware blocks writes only — no delete/reseed on expire |

**Data keep:** Implicitly OK — expire soft-locks edits; products/orders/customers stay.  
**Gap vs backlog wording:** “Free downgrade” job **not implemented** — only expire lock. Feature matrix still follows whatever `store.plan` already is until Master/billing updates it.

---

## Code map

| Layer | Path |
|-------|------|
| Resolve lifecycle | `apps/api/app/Support/Subscriptions.php` (`GRACE_DAYS = 7`) |
| Write gate | `apps/api/app/Http/Middleware/EnsureSubscriptionWritable.php` |
| Routes | `api.php` → middleware `subscription.writable` on write groups |
| SPA soft mirror | `src/auth/subscriptions.ts` (localStorage; API enforces) |
| Unit smoke | `apps/api/tests/Unit/SubscriptionsStatusesTest.php` (statuses + grace days only) |

---

## Recommended NEXT (Owner pick)

1. **Keep as-is** — expire = read-only until renew (document as product truth).  
2. **Implement** scheduled Free downgrade: set plan → `free`, keep all commerce rows, tighten feature flags via `Plans.php` (needs Owner unlock + billing rules).  
3. Add Feature test: grace writable · expired 403 · assert product count unchanged.

---

## Status

**P4-01 VERIFY DONE** · implement Free downgrade = **PENDING Owner unlock**
