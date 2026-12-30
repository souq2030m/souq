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

## P5-04 cleanup (2026-12-31, Owner ask)

Removed only files last changed before 2026-12-10 with no references from kept code, scripts, rules, or tests. Restore any tracked file with `git checkout f8ff27a -- <path>`.

| Group | Files | Lines |
|---|---:|---:|
| Unreferenced `src/` modules | 34 | 9,769 |
| October one-off scripts and scrape output | 115 | 7,248 |
| One-off `scripts/_*` probes and hotfixes | 71 | 5,173 |
| One-off `apps/api/scripts/` | 21 | 1,340 |
| Old `data/` logs | 3 | 0 |
| Duplicate images in `src/assets/images/` (identical copy kept in `public/src/assets/images/`) | 159 | 0 |
| Duplicate `public/coffee-theme-refs/` (never deployed; identical copy kept in `designs/`) | 54 | 0 |

Build: 3,638 modules before and after, JS output identical, main CSS 1,298 KB → 1,257 KB (dropped classes unused in source).

## P5-05 candidates (need Owner approval)

- 52 unreferenced `src/` files (~20.7k lines), mostly edited since 2026-12-18 or in locked themes. Includes `StoreFrontPreview.tsx` + `flowersPremium` views (21 files, ~9.4k lines).
- `backups/flowers-old-hostinger-*` (~940 MB), `.deploy-snap-az/` (370 MB), `.qa-tmp/` (568 MB, used by flowers import scripts).
- `public/` images with no code reference may still be used by live database rows.

---

## Before claiming optimization done

- Record before/after build time + main chunk sizes  
- Regression: health, catalog, checkout calculate, admin login bounce  
- No production deploy without Owner  
