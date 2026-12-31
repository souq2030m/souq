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

## P5-05 cleanup (2026-12-31, Owner ask)

Restore any tracked file with `git checkout a7625a5 -- <path>`.

| Group | Files | Lines removed |
|---|---:|---:|
| Unreferenced `src/` modules (incl. `StoreFrontPreview` + `flowersPremium` views) | 46 | 15,189 |
| Old one-off scripts (`scripts/`, `apps/api/scripts/`, `.deploy-manifests/*.bat`) | 72 | 11,138 |
| 285 unused functions, constants, types + unused imports | 104 | 5,550 |
| Unused duplicate images in `src/themes/*/assets/images/` (identical copy kept in `public/`) | 74 | 0 |
| `public/` images compressed in place, same name and size (33.2 → 12.8 MB) | 85 | 0 |
| Unused npm packages (`@google/genai`, `express`, `@types/express`, `autoprefixer`) | 4 pkgs | 0 |

- Local stale build snapshots from 2026-11-28 removed (`.deploy-hold`, `.deploy-critical-snap`, `.deploy-chunk-proxy`, `.deploy-snap-az`). Old templates found only there moved to `backups/pptx-studio-pack-old-2026-11-28/`.
- `npm run check:lean` checks new files against `store-folders-lean-code.mdc`.
- Build: 369 JS chunks before and after; CSS 2,351 → 2,304 KB. Type errors 711 → 667.

## P5-07 store removal + speed (2026-12-31, Owner ask)

- `store-souq-default` and `store-ahadstore` deleted from the live DB (3,225 rows, 44 tables). Backup permanently deleted in P5-08.
- Their code paths, scripts, `stores/` folders, rules, and docs 41/46/47 removed. `souq_default_*` images stay.
- Admin sidebar, top bar, page header, register, password reset, and social OAuth dialog load on demand. Initial JS 1,798 → 1,556 KB.
- Theme preload follows `?theme=` or the cached active theme, so Selia stores skip legacy theme downloads.
- Editor prefetch waits 5 s after dashboard load and no longer pulls the coffee theme.
- Kept: duplicate Tailwind inside `souqSelia.css` (trimming it can shift admin styles after the customizer loads) and the locked chunk config.

## P5-08 old themes + Page Builder removal (2026-12-31, Owner ask)

- Deleted `src/themes/{meccaGifts,flowersPremium,souqCommon,souqGlobalFoundation}` and `src/components/store/{visualBuilder,themeCustomizer,themeSettings}`: ~230 files, ~89.6k lines.
- Selia Theme Studio is the only editor. Legacy coffee and car themes still render but have no editor.
- 11 rows removed from live `themes_catalog`. `DefaultTheme` and `souq_marketplace.php` purge any re-seeded rows.
- Shared helpers moved to `src/auth/sfCustomerSession.ts` and `src/components/storefront/offers/`.
- Kept: `hadaya_*` images, `themeSettingsStore`, backend `builder-layout` routes, store settings data.
- Initial JS 1,556 → 1,542 KB. Type errors 666 → 411.

## P5-06 candidates (need Owner approval)

- `backups/flowers-old-hostinger-*` (~900 MB), `.qa-tmp/` (used by import scripts), outer `D:\sueman` folders.
- Duplicate `public/` images (root and `public/src/assets/images/`) and images with no code reference. The Flowers database refused remote access, so these were kept.
- `public/api/index.php` and `live_extensions.php` duplicates (still deployed), registered legacy themes, and moving existing code into `stores/`.

---

## Before claiming optimization done

- Record before/after build time + main chunk sizes  
- Regression: health, catalog, checkout calculate, admin login bounce  
- No production deploy without Owner  
