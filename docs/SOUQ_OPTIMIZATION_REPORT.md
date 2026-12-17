# Optimization Report (Baseline)

**Updated:** 2026-12-18 · Phase 0  
**Rule:** Measure → optimize → compare. No mass rewrite. Preserve behavior. No blind deletes.

---

## Baseline (this pass)

| Metric | Value | Notes |
|--------|-------|-------|
| Dirty paths | ~473 | Optimization unsafe until G0 |
| API controllers | ~84 | |
| Migrations | ~89 | |
| Public dual-path PHP | ~39 | Drift risk with Laravel |
| Theme packs | 9 dirs under `src/themes` | |
| Bundle size / Lighthouse | **Not measured this pass** | Schedule P5 after stability |
| Large files | Not fully inventoried | `mockData.ts` known large; Selia views large |

---

## Known optimization opportunities (not started)

1. **Lazy routes** — keep Master/store tabs lazy; avoid eager theme preload on wrong tenants.  
2. **Dual API** — long-term reduce duplicate logic between Laravel and `public/api` (surgical, not rewrite).  
3. **Images** — souq placeholders OK; compress merchant uploads; WebP when pipeline exists.  
4. **mockData.ts** — shrink live-path imports; keep for tests/dev only.  
5. **Deploy snaps** — multiple `.deploy-snap.tmp-*` folders — candidate cleanup **after** Owner approval.  
6. **tmp-*.html / media-body.json** — disposable candidates after confirm unused.

---

## Changes made this session

None (audit only).

---

## Before claiming optimization done

- Record before/after build time + main chunk sizes  
- Regression: health, catalog, checkout calculate, admin login bounce  
- No production deploy without Owner  
