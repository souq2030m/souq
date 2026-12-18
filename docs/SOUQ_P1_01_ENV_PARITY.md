# P1-01 — Flowers vs Central environment parity

**Probed:** 2026-12-18 · agent live HTTP (no deploy)

## UI build (SPA)

| Host | `/admin` index JS | CSS |
|------|-------------------|-----|
| `giftshop-sa.com` (flowers) | `index-Dz0z9jlq.js` | `index-Bzljob0X.css` |
| `mieraf-ksa.com` (central) | `index-Dz0z9jlq.js` | `index-Bzljob0X.css` |

**Verdict:** Live admin SPA hashes **match** on both hosts (post flowers delta + central deploy).

## Health / DB

| Host | health | `database` | `db_name` | stores | products | orders |
|------|--------|------------|-----------|--------|----------|--------|
| flowers | 200 ok | `active_live_mysql` | **`u393490678_ksa`** | 5 | 281 | 42 |
| central | 200 ok | `active_live_mysql` | **`u393490678_ksa`** | 5 | 281 | 42 |

**Verdict (also P0-09):** Both hosts report the **same** MySQL schema name and identical aggregate counts. Isolation still depends on `store_id` queries — not separate DB names. Historical “flowers = giftshop DB” label is **stale** for current `/api/health` output.

## Local tip vs live

| Surface | Local | Live |
|---------|-------|------|
| Git tip | `fix/product-discount-types` @ `6ff2aa0` | SPA ≈ that deploy wave (`Dz0z9jlq`) |
| P0-05 media ORDER BY | fixed in tree + **API hot deploy all** | media/quota **200** |
| P0-06 Live DB off merchant | code in tree (**uncommitted**) | **not** on live until UI deploy |
| P0-08 discount types | code committed earlier | live save probe still needs Owner UI deploy/confirm |

## Do not

- Assume flowers still uses a separate Hostinger DB name without re-probing health
- Claim local WIP (P0-06, dirty tree) is live without deploy ask
