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

## P5-10 images online

- 875 raster images (98.3 MB) removed from `public/`; they are served from hosting at the same URLs. 87 were optimized in place (98.3 → 78.8 MB).
- Local dev and preview load missing images from central (`serveMedia` in `vite.config.ts`). New images go online with `npm run media:upload`.
- Kept locally: SVG, logos, payment/shipping icons, Design Studio test files, and ~5 MB of coffee theme images in `src/`.
- `.qa-tmp` Flowers images (500 MB) removed; the import data files stay.

## P5-11 full audit (2026-12-31)

Rule added: `.cursor/rules/new-merchant-lean-secure.mdc`, partly enforced by `npm run check:lean`. SEC-01a below fixes part of this list locally.

### Security (fix first)

1. `POST /upload` in `public/api/router.php` needs no session and keeps any file extension. A live probe with an empty body reached the handler.
2. `/auth/clerk/exchange` (`session_lite.php`) does not verify the token signature before issuing master or store sessions.
3. `souq_require_master_bearer*` accepts unknown tokens, and `master_control_center_ops.php` has no guard. Both confirmed on live read routes.
4. No session check on catalog, blog, theme, and page writes (`router.php`), order delete and payment gateway writes (`commerce.php`), `PATCH /stores/{id}`, `/media`, `/store-settings`, `/store/kyc`, and WhatsApp paid settings.
5. Customer orders and gift cards open by email or phone. Public `GET /stores` returns owner email, revenue, and settings.
6. `souq_require_merchant_bearer` checks a different `store_id` than the router may use. Sessions never expire.
7. Payment, courier, OAuth, and SMTP secrets are stored unencrypted; some encryption helpers have hardcoded fallback keys.
8. Remote image fetch follows unchecked URLs. `public/.htaccess` has no deny rules for private files, and debug scripts are public. `platform.sqlite` is tracked in git.

### SEC-01a fixed locally (not deployed)

- Removed the unused `POST /upload` from `router.php` and `index.php`.
- `POST /media` and `DELETE /media/{id}` need that store's session or a master session. Type comes from file content, 35 MB limit, SVG is cleaned. Bank proof uploads reject unsafe `store_id` paths.
- Retired `/auth/clerk/exchange` on the live gateway (422). Email OTP is the only admin login. Laravel's own exchange already verifies with Clerk.
- `souq_require_master_bearer*` accepts only real master sessions. The control center and all of `PATCH /stores/{id}` now require one. `/config/sync` stays open for merchants.
- Shared helpers live in `session_lite.php` because `deploy:api` uploads a fixed file list.
- 296/296 checks passed on both entry points against a local SQLite copy. After deploy, revoke older sessions, since any issued through the old exchange stay valid.

### Size

- ~640k lines in 1,456 code files: `src` 456k, `public` 76k, Laravel app 74k. 154 files exceed 1,000 lines.
- Duplicates: `index.php` ≈ `router.php`, `live_extensions.php` ≈ `live_extensions_r2.php` (~12k lines). Laravel (610 routes) runs parallel to the live PHP API.
- ~1,000 hardcoded flagship `store_id` references. Substring matching in `storefrontLinks.ts` and `invoiceService.ts` can assign a new merchant to a flagship store.
- 11.7k lines of mock data in `src/data`; unused `StoreSocialPublisher.tsx` (2.8k lines); 46 of 54 `coffeeRoasters` images are not imported.
- 60 rules (2,076 lines), 15 without frontmatter. Several repeat the same lock or describe removed themes.
- DB: 208 tables, 210 MB, 91 empty, 16 without an index on `store_id`, 96 orphan rows. `store_studio_designs` held ~99 MB of base64, with the same templates copied per store.
- Live `/store-settings` saves into `stores.data` (rechecked 2026-12-31: keys persist), while blog settings use `store_settings`. Live onboarding creates fewer rows than Laravel.

## P5-06 candidates (need Owner approval)

- Duplicate images on hosting (URLs were kept so nothing breaks).
- `public/api/index.php` and `live_extensions.php` duplicates (still deployed), registered legacy themes, and moving existing code into `stores/`.

---

## Before claiming optimization done

- Record before/after build time + main chunk sizes  
- Regression: health, catalog, checkout calculate, admin login bounce  
- No production deploy without Owner  
