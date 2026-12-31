# Souq SaaS — Execution Log

**Playbook:** Autonomous Master Playbook v2  
**Path rule:** `docs/SOUQ_CHAT_HANDOFF_PATH_RULE.md` · chat history ≠ source of truth  
**Chats map:** `docs/SOUQ_ACTIVE_CHATS_COORDINATION.md`

---

## LIVE NEXT (update every status change)

| Field | Value |
|-------|--------|
| **NOW** | Owner asked ultra-fast deploy + souq push + test. Live both hosts `index-0LFX3V4P.js`. Onboarding OTP send `delivery:email`. Steps 2–5 need Owner inbox code. NEXT: merchant OTP QA on admin pages. |
| **Branch tip** | `fix/product-discount-types` tracks `souq` · today's slice deploying + commit this turn |
| **PRIMARY chat** | Owner “NEXT” chat · LOG is truth |
| **Other chats** | Do not re-code same P0 id · done kaam mat chhedo |
| **Do NOT** | Parallel same task · `git add .` · locked look · Gitleaks/ultra-fast reopen · deploy bina ask · koi AI done kaam touch bina Owner ijazat |

---

## Session 2026-12-31

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **DEPLOY-T1U** | Owner: ultra-fast deploy, souq push, test today's work + onboarding OTP + wizard steps. Gate pass. `media:upload` login WebP. `deploy:api` 47 PHP both `/api`. `deploy:fast` Flowers 301 / Central 301. JS `index-0LFX3V4P.js` MIME javascript. Health giftshop/mieraf/souq-point 200 `active_live_mysql`. Login WebP 200 all three. `/admin` stays OTP login; flowers `/master` 302 souq-point. Engagement unauth 401. Makkah calculate `matched_zone` fee 25. Bare `/store/register` Send OTP disabled. Invite `/join` opens wizard; Send OTP toast AR; wrong code rejected; redeem without OTP 422. Unused test invite deleted. Owner inbox OTP needed for wizard steps 2–5. | live both hosts · git this turn |
| **CE-01** | Owner: add Customer Engagement with Customer Questions and Customer Reviews. Sidebar expand + two pages, Holst KPI/table/search/filter/export, reply + review publish/hide. Live PHP + Laravel dual path, `store_id` isolation, additive `product_questions` + reviews reply columns. No mock rows. Local coffee admin AR/EN desktop + 390: submenu opens both pages. Session expired on this browser so lists stayed empty. Live `/engagement/*` 401 without session after `deploy:api`. Bleco public reviews still 3 real rows. Build pass. Gitleaks slice clean. Health both 200 `active_live_mysql`. | live both hosts · merchant OTP QA |
| **LOGIN-BG** | Owner: put supplied pack photo on login, optimized. WebP 1920×1080 · 126 KB at `public/images/shared/login-souq-pack.webp`. Default login BG for store + Master. Old default URLs still resolve to this file. Form/OTP look kept. Local store/master desktop + 390 AR/EN. Build pass. Gitleaks slice clean. Health both 200 `active_live_mysql`. Live login still old photo until Owner `media:upload` + `deploy:fast`. | local code · no deploy |
| **PE-STEP-BORDER** | Owner: product editor step-bar border UI. Stronger card edge, 2px circle rings, 2px connectors that meet the circles, active ring. 6 steps + click kept. Fixture EN/AR/dark + 390 scroll. Admin OTP wall. Build pass. Gitleaks slice clean. Health both 200 `active_live_mysql`. Live JS old until Owner deploy. | local code · no deploy |
| **NAV-MOBILE** | Owner: store admin mobile toggle becomes a floating icon; click opens the sidebar with animation. Top-bar hamburger removed on store mobile. FAB bottom start (RTL end). Drawer slides from inline-start, then settles for glass. Close via sidebar X, backdrop, Escape, or nav pick. Desktop 1280 sidebar unchanged, FAB hidden. Local coffee 390 EN+AR, 820 EN, 1280 EN. Build pass. Gitleaks slice clean. Health both 200 `active_live_mysql`. Master hamburger untouched. Live JS old until Owner deploy. | local code · no deploy |
| **PAY-MOBILE** | Owner: Payments page mobile responsive only. Header actions full width; 5 tabs stack with full labels; transactions toolbar/filters stack; KPI labels full; fees/bank/receipts usable; bank modal fits. Desktop 1440 title-row actions + one tab row + 5 KPIs unchanged. Local coffee admin 390 EN+AR, 820 AR, 1440 EN. Build pass. Gitleaks slice clean. Health both 200 `active_live_mysql`. Coffee payments methods 200; shipping calculate Makkah `matched_zone` + fee 35. Live JS old until Owner deploy. | local code · no deploy |
| **EMP-MOBILE** | Owner: Employees page mobile responsive only. KPI labels no longer truncate; Add Employee full width under 1024; phone/tablet list + activity as cards; desktop table/KPI row unchanged. Local coffee admin 390/820/1280 EN+AR. Build pass. Gitleaks slice clean. Health both 200 `active_live_mysql`. Live JS old until Owner deploy. | local code · no deploy |
| **P5-04** | Owner asked to remove unused old files, arrange per-store folders, add lean-code rule. Removed 457 tracked files (~23.5k LOC, ~50 MB), 2 stale `.deploy-snap.tmp-*` (~200 MB), 40 junk/log files; 20 untracked `_tmp_*` scripts archived in `backups/`. Added `stores/<slug>/` + `store-folders-lean-code.mdc`. Build pass, JS output identical. Gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** P5-05 on Owner pick. | `fix/product-discount-types` · this commit |
| **P5-05** | Removed 118 unused code files and 285 dead declarations (~31.9k lines), 74 unused duplicate `src/` images, 4 unused npm packages, stale local deploy snapshots. Compressed 85 `public/` images (33.2 → 12.8 MB). Stronger lean rule + `npm run check:lean`. Build pass. Gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** P5-06 on Owner pick. | `fix/product-discount-types` · this commit |
| **P5-07** | Owner: delete Souq Default + Ahad stores. Live DB: 3,225 rows in 44 tables removed (backup `backups/deleted-stores-souq-default-ahadstore-2026-12-31.sql.gz`); other stores unchanged. Removed their code, scripts, folders, rules, docs. Lazy admin chrome + auth pages, theme preload follows the active theme, delayed editor prefetch. Initial JS 1,798 → 1,556 KB. Build pass, no new type errors. Gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** Owner deploy + Hostinger subdomain removal. | `fix/product-discount-types` · this commit |
| **P5-08** | Owner: permanently delete Hadaya/Flora, 4 Souq Common, Global Foundation themes and the old Page Builder. ~230 files / ~89.6k lines removed. 11 `themes_catalog` rows deleted live; backend purges re-seeded rows. Deleted-stores backup removed. Build pass, type errors 666 → 411. Gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** Owner deploy. | `fix/product-discount-types` · this commit |
| **P5-09** | Owner: delete `souq.mieraf-ksa.com` + `coffee.giftshop-sa.com`. Removed server `/souq`, its local code in `D:\sueman` and `SOUQWEB` (~720 MB), and the `.htaccess` route. `coffee.giftshop-sa.com` is a parked page with no files in FTP, code, or DB. Health both 200 `active_live_mysql`. **NEXT:** Owner removes both website entries in hPanel. | `fix/product-discount-types` · this commit |
| **SP-01** | Owner: marketing site + Master Admin both on souq-point.com. websouq `bb9d908` proxies `/master*` from central, redirects merchant routes, closes production OTP bypass, removes dead code (32.4 → 4.7 MB). Platform: `masterHost.ts` allows souq-point apex; old FTP scripts removed. Both builds pass. Gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** SP-02. | websouq `main` `bb9d908` · platform committed 2026-12-31 |
| **SP-03** | Owner: souq-point.com is Souq's own domain; mieraf-ksa.com belongs to the coffee merchant. Merchant register/login/invites/admin and store previews now stay on souq-point; mieraf is only the hidden backend. Generic login finds the store by email. OAuth return allowlists, email/SMS store links, and store-host Master bounce updated. Both builds pass. **NEXT:** SP-02. | committed 2026-12-31 |
| **P5-10** | Owner: keep images online. Moved 875 `public/` images (98.3 MB, 329 exact duplicates) to hosting with unchanged URLs; 87 optimized; uploaded 90 central / 55 flowers. Live 875/875 central, 298/298 used on flowers. Vite `serveMedia` proxies them locally; `npm run media:upload` moves new ones. Removed 1,167 `.qa-tmp` Flowers images (500 MB) after matching live copies. No live files deleted. Build pass. Gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** Owner commit; rotate secrets that were exposed in stray `/public_html`. | committed 2026-12-31 |
| **P5-11** | Owner: full audit + new-merchant rule. Removed stale `.deploy-snap`, `dist`, `laravel.log` (~490 MB). Added `new-merchant-lean-secure.mdc` and extended `check:lean`. Found unauthenticated writes and uploads in `router.php` and a weak master guard (`SOUQ_OPTIMIZATION_REPORT.md`). **NEXT:** SEC-01 on Owner approval. | committed 2026-12-31 |
| **SEC-01a** | Owner: secure uploads, login, and Master admin locally. Removed open `/upload`, guarded `/media`, retired unverified `/auth/clerk/exchange`, master guards and `PATCH /stores/{id}` need a real session. 11 files, net −170 lines. 296/296 local checks. Gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** Owner deploy, revoke old sessions, then rest of SEC-01. | committed 2026-12-31 |
| **SEC-01b** | Owner: fix remaining security issues locally. Default-deny API gate in `session_lite.php` (401/403/409, master-only routes), verified customer OTP/Google sessions, logout revokes, lean `/health`, SSRF-safe remote fetches, signed webhooks, no hardcoded token keys, validated payment/AI proofs, master-only theme unlock and SMS credit. `api/index.php` now uses the router; debug scripts retired; `.htaccess` blocks private files. 122/122 local checks, browser login/logout, build pass, gitleaks clean. Health both 200 `active_live_mysql`. **NEXT:** Owner `deploy:fast` (UI + API + `.htaccess` together), then SEC-01c. | committed 2026-12-31 |
| **P5-12** | Owner: full cleanup. Verified DB + live image backup in `D:/souq-backups/2026-12-31`. Removed live probe files and ~147k old build/cache/stray files (~8.3 GB) on both hosts; kept nested `public_html/api/.env` (SMTP) and `pptx-studio-pack` (in use). `scripts/deploy/prune-old-builds.mjs` keeps 3 builds after deploy; nested `/public_html` mirror removed. Archived 106 local items (~2.9 GB); removed 14 unused files + 103 unused declarations (~5.9k net code lines). `store_studio_designs` images now live in `/images/uploads/<store>/studio/` via `public/api/studio_design_media.php`: data 101.7 MB → 1.7 MB, table 169.5 → 2.6 MB, 62/62 live responses identical. Build pass, tsc unchanged, gitleaks clean, health both 200 `active_live_mysql`. **NEXT:** commit before any deploy from git (older `live_extensions*.php` cannot read moved images); copy backup off this disk. | committed 2026-12-31 |
| **P5-13** | Owner: rule for new agents. Added `.cursor/rules/scale-speed-backup-recovery.mdc` (scale, deploy, UI, API, DB, images, backup, restore) and linked it from `AGENTS.md`, `GEMINI.md`, and `new-chat-read-rules-first.mdc`. No code changed. **NEXT:** Owner commit; choose an off-site backup location. | committed 2026-12-31 |
| **P5-14** | Owner: removed all Flowers images and Souq Point themes. Deleted 1,279 files on flowers and 1,283 on central (~513 MB each); cleared image links on `store-1` products, categories, variations, order items, theme settings, and 3 media rows. Kept 816 products, one shared image used by coffee, and master design templates. Removed image-refill code. Default theme is now blank `theme-souq-blank`; Selia and flagship themes stay on `store-coffee` and `store-bleco` only. ~727 net lines removed. Deployed to both hosts (340 files each). Health 200 `active_live_mysql`; browser check: flowers and new-store path blank, coffee and car on Selia. Backup: `D:/souq-backups/2026-12-31/flowers-images-removal`. **NEXT:** Owner commit; new lean Souq Point themes. | committed 2026-12-31 |
| **P5-15** | Owner: Selia is the default again for every store; coffee and car also keep their own flagship theme, enforced in UI and live PHP. `theme-souq-blank` is treated as removed. The missing `theme-saudia-transport` catalog row is created on first switch. Extended the one-time browser cache purge so old Flowers images do not return. Local browser check: Flowers home, shop, product, and cart show placeholders only. No live data changed. **NEXT:** Owner `deploy:fast` and commit. | committed 2026-12-31 |
| **P5-16** | Owner: deploy and secure login. `deploy:fast` shipped P5-15, SEC-01a/b, and SP-03 to both hosts (299 files each). Moved `store-1` from the blank theme to Selia and added the car theme row; commerce row counts unchanged. websouq shows only "Coming Soon" for themes and keeps merchant login on souq-point. Replaced Next external rewrites, which dropped ~10% of responses, with a buffered proxy in `src/app/api/[...path]/route.ts`. Added `login-api-high-security.mdc` and pointed login references at souq-point. Health both 200 `active_live_mysql`; no token, fake token, and Master API 401. Backup: `D:/souq-backups/2026-12-31/selia-themes`. **NEXT:** SEC-01c. | websouq `main` `01f0c72` · platform committed 2026-12-31 |
| **P5-17** | Owner: the whole souq-point marketing site is now a blank "Coming Soon" page. Removed the old site (~43k lines, media, customizer, 6 packages); it stays in git history at `01f0c72`. Master and merchant routes stay proxied. **NEXT:** new site when Owner asks. | websouq `main` `9b01f4a` |
| **P5-18** | Owner: put every work rule in one docs file so Cursor, ChatGPT, Gemini, Antigravity can all read it. Added `docs/SOUQ_AI_RULES.md` (63 rules + 5 lock/WhatsApp docs) and `npm run docs:ai-rules`. Boot now points here from `AGENTS.md`, `GEMINI.md`, README, docs index, and new-chat rule. No app code. **NEXT:** Owner commit. | local docs · no deploy |
| **PE-STEPS** | Owner: Products editor 6 steps. Social Publishing & Marketing editor se hide. Page `min-height: 100%` hata kar content hug. List untouched. Fixture: step 3 page 407px / main 1080. Build pass. Gitleaks clean. Admin OTP wall. **NEXT:** Owner hard refresh + login QA. | local code · no deploy |
| **CF-LOCK** | Owner: lock Colors & Fonts. Live `appearance_customize` 1→0 on store-1 / coffee / bleco. Column default 0. Backup `D:/souq-backups/2026-12-31/appearance-customize-before-lock.json`. Localhost bypass removed. Holst paint while locked; chromeBrand kept. **NEXT:** Owner `deploy:fast` so lock banner + Holst paint ship; hard refresh admin. | live DB locked · local code · no deploy |
| **REPORTS-DEAD-REMOVE** | Owner: reports page jo kaam nahi kar raha hatao. Overview se Top Landing Pages (hardcoded empty), Heatmap Preview (fake colors), dead Conversion/Revenue dropdown removed. Behavior tab heatmap + session recordings (API always `[]`) removed. Top products, customer segments, conversion bars kept. Net −260 lines. Build pass. Gitleaks clean. Health local+both hosts `active_live_mysql`. Admin OTP wall. **NEXT:** Owner login QA + commit. | local code · no deploy |
| **REPORTS-DATA-AUDIT** | Owner: reports overview all sections real data? Inspect only, no code. Coffee live DB 30d: orders 8, visits 237, new customers 15, revenue 18753.90 — KPIs/trend/source donut match PHP `/analytics/overview`. Funnel mid-stages still PHP `0` while events exist (product_view 111, add_to_cart 22, begin_checkout 52, shipping 20, payment 26). Behavior/customers/products/campaigns/ai-insights have no live PHP handler (401 without session; 404 after). **NEXT:** Owner pick fix vs leave. No deploy. | inspect only · no deploy |

## Session 2026-12-26

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **CANVA-HOME-SAVE-OPEN** | Owner t0u: edit then Home should keep recent design; Continue cards must open; check all templates + imported. Live health `active_live_mysql`. Coffee 1 saved design, 33 layers, preview JPEG 5142 bytes split/broken. Flowers/bleco/ahad/souq-default each 10 master packs, preview **404**. PPT2 lavender **200**. Local: Home autosave, composite thumbs, no empty-layer open, preview path/data/layer fallback. Build pass. Gitleaks slice clean. Admin OTP. No deploy. | local code · live old until Owner deploy |
| **CANVA-HOME-SAVE-OPEN-DEPLOY** | Owner t2u: local save check then ultra-fast both + look + git. Local Vite `/api` + central POST/PUT/GET throwaway `dsd-local-save-probe-tmp` **201/200**, original coffee `updated_at` unchanged, probe deleted. Gate pass. Gitleaks slice clean. `deploy:api` both. Laravel hotfiles skip (`FTP_*_LARAVEL_DIR` unset; live path PHP). `deploy:fast` Flowers **359** / Central **359**. JS `index-AP_aKJCv.js` · studio `SouqDesignStudio-BBAhUpDR.js` · editor `SouqDesignEditor-cfGiLCNz.js` MIME javascript. Health both `active_live_mysql`. Coffee preview **200 image/jpeg 233406** full design. Master previews **200** (flowers/bleco/ahad/default). PPT2 **200**. `/admin` stays OTP login. Git dirty · no commit/push. | live both hosts · no git push |
| **DEPLOY-T4U** | Owner: ultra-fast deploy, live test, git push. | Gate pass. `deploy:api` both. `deploy:fast` Flowers **418** / Central **418**. Health both `active_live_mysql`. Coffee preview **200 image/jpeg 233406**. PPT2 layer-0 **200 image/webp** mieraf + giftshop. Studio chunk `SouqDesignStudio-Bc2AjO16.js` live. Chrome chunk `storeChrome-DlgbsrNY.js` live with persist guards. `/admin` stays OTP login. MIME javascript. Storefronts 200. Coffee `bgImage` still empty — merchant re-save needed. Admin card click QA OTP. | live both hosts |
| **CANVA-CONTINUE** | Owner: Continue designing blank card. Live coffee design `dsd-e495c2aaa1b89b` is 1080×1349, preview JPEG 233406 bytes. After deploy, list returns preview path and preview route **200**. | live both hosts |
| **CANVA-PPT2-404** | Owner: coffee canva imported designs broken images. Live JS `SouqDesignStudio-Ca4EiR3p.js` references `/souqdesign-ppt2/...`. Those URLs **404** on mieraf and giftshop. Local `public/` + `dist/` have all 58 layer files. Delta allowlist skipped the folder. `deploy-delta.js` now includes `souqdesign-ppt2/`. No deploy. | local script · live 404 until deploy |
| **CHROME-SIDEBAR-BG** | Owner: sidebar BG change not working. Live both hosts health `active_live_mysql`. Coffee chrome `bgImage` empty, wallpaper default, pageBg `#e2e8f0`. Flowers `bgImage` empty, pageBg `#ffffff`. Default wallpaper file 200 both hosts. Coffee uploaded sidebar files today (`chrome-bgImage-store-coffee-1798283351-5eb4ba.webp` 200) but MySQL `bgImage` stayed empty. API PUT of a sidebar URL persists. Local fix: Save refuses silent empty image PUT, load no longer wipes sidebar photo on a stale clear flag, sidebar photo paints over solid sidebar color. `npm run build` OK. Gitleaks slice clean. No deploy. Live admin click QA blocked by login. | local code · live unchanged · no deploy |

| **AUTH-OTP-LIVE-SEND** | Owner t0u: live check OTP fix + deploy everywhere + git. Health both `active_live_mysql`. OTP request **200 `delivery:email`**, no `dev_code`: coffee, bleco, ahad, souq-default, Master, flowers (`p4pakistan098` + `giftshop2030m`), customer coffee + flowers. Fake store/Master stubbed. Bad verify 422. Login pages coffee/bleco/flowers/Master 200; flowers `/master` 302 central. Live JS `index-wIlz_Nzq.js` both hosts with EN/AR OTP toast guard. Deploy manifests: `session_lite.php` / `live_extensions.php` / `otp_brand_mail.php` match local. Git: OTP slice **uncommitted**; branch tracks `souq` @ `f71a83c`. No deploy this turn. Owner inbox code QA baqi. | live both hosts · git dirty · no new deploy |
| **AUTH-OTP-TIMER-BRAND** | Owner t1u: live OTP real email + 1 min timer + Souq brand not merchant. Health both `active_live_mysql`. Flowers `/store/login` EN send+resend **200 `delivery:email`**, `expires_in 300`. UI **Change email after 0:60** counted ~1s/tick to **You can change email or resend now**. Code valid 5 min. Live FTP PHP both hosts: merchant subject/logo (flowers/coffee/bleco/customer/email-agent); Master Souq. Local samples all `سوق بوينت` + `souq-point-logo`. Local API cooldown 60s; live still 45s. Gitleaks OTP slice clean. No deploy. | live probe · local brand uncommitted · no deploy |
| **AUTH-OTP-BRAND-DEPLOY** | Owner t2u: ultra-fast both + test + git look. Gate pass. `deploy:fast` Flowers **100** / Central **100**. JS `index-wIlz_Nzq.js` MIME javascript. Health both `active_live_mysql`. Live PHP both: Souq logo/subject all OTP cases; cooldown **60s**. OTP 200 `delivery:email`: flowers/coffee/bleco/ahad/default/Master + flowers customer. Immediate resend 429 `retry_after 60`. Fake stubbed. Flowers login UI OTP step + `0:51` countdown. `/admin` 200; flowers `/master` 302 central. Git: branch `fix/product-discount-types` @ `f71a83c` tracks `souq`; OTP slice uncommitted. No push. | live both hosts · no git push |

## Session 2026-12-25

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **AUTH-OTP-LIVE-SEND-FAIL** | Owner t0u+t1u: EN UI Arabic OTP toast + kal OTP theek, aaj fail, ALL merchants. Live health both `active_live_mysql`. Runtime path `/api` (Dec 24) ≠ stale `/public_html/api` (Nov 27). Runtime `/api/.env` MAIL user/pass **EMPTY**; `/public_html/api/.env` MAIL **SET**. Public_html keys SMTP AUTH **235**. OTP 503: coffee, bleco, souq-default, Master, flowers, customer. Fake email stubbed. Local EN toast English; AR toast Arabic. Local loader: empty MAIL skip + public_html fallback. Gitleaks slice clean. No deploy / no live MAIL write. | local code · live send still 503 |
| **AUTH-OTP-LIVE-SEND-FAIL-DEPLOY** | Owner t3u: fix test Gitleaks all merchants ultra-fast deploy. MAIL restore both hosts. `deploy:api` + `deploy:fast` Flowers then Central. JS `index-wIlz_Nzq.js` MIME javascript. Health both `active_live_mysql`. Live OTP 200 `delivery:email` no `dev_code`: coffee, flowers `p4pakistan098` + `giftshop2030m`, bleco, ahad, souq-default, Master. Fake stubbed. Live EN coffee + flowers login: English success toast, OTP inbox step, no on-screen code. AR coffee OTP step Arabic chrome. Runtime `/api/.env` MAIL SET after restore. Loader fallback live both hosts. `deploy:fast` still can copy snap `api/.env` — scripts locked. Gitleaks OTP slice clean. No git push. | live both hosts · no git push |

## Session 2026-12-24

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **AUTH-NEW-MERCHANT-GATE** | Owner t38u: new merchant Gmail register + OTP + payment/Master approval. Live probe: both health `active_live_mysql`; `/store/register` 200; unknown Gmail lookup `next:onboarding`; unknown OTP `stubbed` no `dev_code`; onboard OTP route 404. Live browser: invite/OTP missing, dummy Gmail advanced to plan step. Local: invite required, register OTP to typed Gmail, redeem needs verified OTP, store `pending` + login off, dashboard blocked until Master Active. Dummy session mint removed. Laravel local invalid invite OTP 404 `invalid`. Gitleaks slice clean. `vite build` pass. No deploy. | uncommitted · live register old until Owner deploy |
| **AUTH-OTP-BRAND-UI** | Owner t0u+t1u: same OTP branding/align for **all** merchants. | Local: store name primary; theme white/store logo per `store_id`; empty/invalid logo → Souq Point plate. Laravel reset/login resolves store even without `store_id`. Reset UI passes store. Preview: coffee/flowers/bleco/ahad/default/new-merchant/master. Live 5 stores probed. Coffee/flowers `name_ar` empty — English DB name kept. Health both `active_live_mysql`. Gitleaks clean. `vite build` pass. No deploy. | uncommitted · live mail old until Owner deploy |
| **AUTH-OTP-FLOWERS-GMAIL** | Owner t37u: `متجر هدايا` + `giftshop2030m@gmail.com`. Live lookup exists/otp both hosts; fake email stubbed, no `dev_code`. Live giftshop login reached OTP inbox step. DB primary remains `p4pakistan098@gmail.com`. Laravel lookup + local DEV middleware aliases so coffee store_id rejects this Gmail. No deploy. | live PHP alias already · Laravel/UI local |
| **AUTH-OTP-GMAIL-MASTER** | Owner t32u: OTP to each registered Gmail; Master = `منصة سوق` / `souq2030m@gmail.com`; car + all stores via Central. Live probe: Master Gmail **stubbed** (not on allowlist); fake Master/store stubbed, no `dev_code`; flowers/coffee/car/ahad/default lookup `next:otp`. Local: Master allowlist + UI gate; unknown Laravel OTP no longer sends; IP 12/10min. Local Master login accepted Gmail and opened OTP step. Car login is `support@tanjeedmakkah.com` (not Gmail). Health `active_live_mysql`. Gitleaks clean. `vite build` pass. No deploy. | uncommitted · live old until Owner deploy |
| **AUTH-OTP-BRAND-UI** | Owner t31u screenshot: coffee OTP header used dark HiBrew logo (HIBREW unreadable on navy) + flowers logo `flower`. Local: `otp_brand_mail.php` + Laravel `OtpBrandMail` use light HiBrew mark on navy; unusable logos fall back to Souq Point plate; real `name_ar` preferred. Coffee/flowers DB `name_ar` empty — English store name kept, no invented Arabic. Local HTML coffee/flowers/master readable. Health both hosts `active_live_mysql`. Gitleaks slice clean. No deploy. | uncommitted · live mail old until Owner `deploy:api` |
| **AUTH-OTP-LIVE** | Owner t24u: full secure OTP + Gmail + ultra-fast both. SMTP live set. `deploy:api` both + `deploy:fast` Flowers **395** / Central **389**. JS `index-BUibLEyl.js`. Live: health `active_live_mysql`; merchant/Master/customer OTP `delivery: email`, no `dev_code`; bad verify 422; flowers login UI inbox step, no on-screen code. `deploy:fast` had wiped live `/api/.env` MAIL — restored from `/public_html/api/.env`; delta no longer copies `api/.env`. Gitleaks slice clean. Gate pass. | live both hosts · no git push |
| **SOUQDESIGN-LOCAL-QA** | Owner t10u: local check/fix. Mobile 390 home+editor, tablet 820, desktop 1440. PPTX PNG open, story 1080×1920, search, EN/AR, favorites, elements, hide/lock, share copy, PNG/JSON export (handles stripped), continue reopen uses saved thumb. Save/BG remove need merchant login. Admin `/admin?tab=canva` still OTP wall. No deploy. | uncommitted · live JS old until Owner deploy |
| **SOUQDESIGN-ZIP-FN** | Owner t9u: zip Home + Editor same-to-same functions. | File/Resize/Editing, undo/redo, Share, Download PNG/JPG/PDF/JSON, templates/elements/text/brand/uploads/tools/projects, adjust sliders, BG remove via this store AI API, fonts/B/I/U/align, pages, zoom/grid. PPTX 18 PNG previews kept. Continue = real `store_studio_designs`. Mock merchants/prices stripped. `vite build` pass. Gitleaks clean. Local admin OTP wall. No deploy. | uncommitted · live JS old until Owner deploy |
| **AUTH-OTP-GMAIL** | Customer email OTP moved from Clerk / no-OTP to Hostinger `portal=customer` + `store_id` key. Selia / coffee / flowers / mecca / saudia email login ask Hostinger code. Verify does not mint merchant token. Google stays Google. Live probe: health both hosts `active_live_mysql`; coffee/flowers/master OTP still `logged` + `has_dev_code` (SMTP empty); live `portal=customer` still 422 until API deploy. Local Laravel customer OTP 503 fail-closed. `vite build` pass. Gitleaks slice clean. No deploy. | uncommitted · live old until SMTP + Owner deploy |
| **AUTH-OTP-BRAND** | Admin/Master/reset/email-agent OTP emails now Arabic RTL + Souq Point / store branding. Code hashed, 5 min, 5 tries, 45s resend. API/UI no longer return or show `dev_code`. Live probe before change: both hosts `delivery: logged` + `has_dev_code: true` (SMTP user/pass empty locally). After SMTP + deploy, inbox-only. Clerk customer OTP still Clerk dashboard. `vite build` pass. Local AR login: unknown email blocked, no on-screen code. No deploy. | uncommitted · live old until SMTP + Owner deploy |
| **SOUQDESIGN-UI** | Owner unlock B: hide merchant Design Studio UI, mount SouqDesign on `tab=canva`. Mock credits/merchants/SAR prices/`yourstore.sa` removed. Save/list via existing `store_studio_designs` per `store_id`. AI credits from `/ai-studio/quota`. Media library pencil opens SouqDesign. Master Canva editor unchanged. `vite build` pass. Local Vite 200. Admin OTP wall — merchant click QA baqi. PPTX exact images not in zip (layout starters). No deploy. | uncommitted · live JS old until Owner deploy |
| **SOUQ-POINT-MERCHANT-DOMAIN** | Owner asked ultra-fast deploy. Central API hotfiles + `deploy:fast:central` (390 files) + souq-point Master SPA. PHP new-merchant default look Selia. Live: health `active_live_mysql`; `ahadstore.souq-point.com` resolve → `store-ahadstore` Selia; mieraf ahad fallback OK; `/platform/login-branding` 200; ahad storefront look intact; admin stays login. DNS `ahadstore.souq-point.com` still NXDOMAIN. Existing ahad public URL remains `ahadstore.mieraf-ksa.com`. | uncommitted · deployed central+souq-point |

## Session 2026-12-21

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **SIDEBAR-DOT-LOGO** | Store sidebar submenu dots now use both Souq Point logo colors (navy + gold; dark sidebar cyan + gold). Create-products chooser: body gray text → near-black; header copy stays contrast-safe on the teal gradient; Close / icon / chevron readable. Local CSS preview OK. Admin OTP wall. No deploy. | uncommitted · live JS old until Owner deploy |
| **ALL-MODAL-CONTRAST** | Owner: same contrast on all modals + all stores. Light GlobalModal `--muted` is now `#0f172a` for store + master; slate/gray helper text near-black; header gradient copy full contrast; Close/Cancel/Save readable. Local preview muted/slate/cancel `#0f172a`, Save/Close white. `vite build` pass. Admin OTP wall. No deploy. | uncommitted · live JS old until Owner deploy |
| **SF-BLANK-NAV-AR-HERO** | Storefront SPA nav requested `https://chunk-c05.php/?souq=c06&f=…` (`ERR_NAME_NOT_RESOLVED`) because Vite helper did `"/"+dep` on rewritten `/chunk-c05.php` paths. PHP rewrite now keeps already-absolute deps. Selia editorial AR copy stays on the left like EN, RTL inside; phone/tablet width capped. Local coffee AR/EN + Brands/Products switch OK. Live coffee AR still overlaps; live helper still `return"/"+a`. `vite build` pass. No deploy. | uncommitted · live old until Owner deploy |
| **APPEARANCE-UNLOCK** | Live MySQL `stores.appearance_customize` column was missing so every store stayed locked. Column added. `store-coffee` set ON. Live GET `/api/stores` coffee `appearance_customize: true`. Other stores still false. No deploy. | live DB · no code deploy |
| **APPEARANCE-SYNC** | All 5 live stores `appearance_customize=1`; column default 1 for new merchants. Admin chrome live-sync (~1.2s poll + same-browser channel) after Save, per `store_id`. PHP PATCH now persists Appearance flag. `vite build` pass. Live instant needs Owner deploy. | uncommitted · unlock live DB · JS local |
| **APPEARANCE-SYNC-DEPLOY** | Owner ask: persist test coffee PUT then restore `#fafbfb`. Gitleaks clean. `gate:predeploy` pass. `deploy:api` both hosts. `deploy:fast` Flowers **359** / Central **359**. JS `index-jKgApfZ-.js` · chrome `storeChrome-35Zq3JxR.js` MIME javascript + sync string both hosts. Health `active_live_mysql`. 5/5 appearance true. `/admin` stays login. Coffee chrome restored. Owner login multi-device QA baqi. | live both hosts · no git push |
| **APPEARANCE-PERSIST** | Live coffee GET: color `#e2e8f0` saved, wallpaper/sidebar image still default/empty. API PUT of uploaded `/images/uploads/store-coffee/…` persisted then restored. Fix: Save uploads idb/blob, verifies GET colors+images, no silent skip, pending chrome wins over stale state, live sync does not restore default over newer local custom. `vite build` pass · chunk `storeChrome-izxCXAaD.js`. Local/live admin OTP wall. No deploy. | uncommitted · live JS old until Owner deploy |
| **APPEARANCE-PERSIST-DEPLOY** | Owner ask ultra-fast + real test. Gitleaks clean · `gate:predeploy` pass · `deploy:fast` Flowers **358** / Central **358**. Live JS `index-CIpH_0AH.js` · chrome `storeChrome-izxCXAaD.js` MIME javascript + persist/upload strings both hosts. Health `active_live_mysql`. Coffee upload+PUT color `#dbeafe` + wallpaper/sidebar URL persisted 2.5s later; flowers isolated; coffee restored `#e2e8f0` + default wallpaper. 5/5 appearance ON. `/admin` stays login. Merchant Save click OTP baqi. | live both hosts · no git push |
| **APPEARANCE-COLOR-INSTANT** | Color was blocked: `#0571ff` auto-undo, picker needed Apply, default wallpaper hid `--bg`, glass paint cleared sidebar token. Now valid color/font paints immediately, page color shows over default photo, sidebar/modal/scroll tokens stick, change auto-saves per `store_id`. Local paint: bg `#0571ff`, shell none, sidebar `#0f172a`, modal `#be2727`, font Amiri 18 bold. Coffee PUT those fields persisted then restored `#e2e8f0` / Tajawal. Flowers settings unchanged. `vite build` pass. Gitleaks clean. Admin OTP wall — merchant click QA baqi. No deploy. | uncommitted · live JS old until Owner deploy |
| **APPEARANCE-COLOR-INSTANT-DEPLOY** | Owner ask ultra-fast deploy + test. Gitleaks slice clean. `gate:predeploy` pass. `deploy:fast` Flowers **358** / Central **358**. Live JS `index-C52vu-Bo.js` · chrome `storeChrome-CWvlEGgk.js` MIME javascript both hosts; chunk has `data-merchant-wallpaper` and no `#0571ff` undo. Health `active_live_mysql`. resolve-domain flowers `store-1` / coffee `store-coffee`. Coffee PUT colors+font persisted then restored `#e2e8f0` / Tajawal. Flowers settings unchanged. `/admin` stays login. Merchant click QA OTP baqi. | live both hosts · no git push |
| **LOOK-FLOWERS-CARS** | Live probe: giftshop + central health `active_live_mysql`. Flowers catalog images live. Cars catalog 428 live. Look JS not updated since 2026-12-20. Local: Arabic default, flowers `/images/gf/` absolutize, shop store-name heading + real category counts, car hero/trust/logo, duplicate Shop nav removed, leftover fashion/Riyadh top-bar lines dropped on `store-1`, giftshop SEO fallback title. No deploy. | uncommitted · live JS old |
| **LOOK-FLOWERS-CARS-DEPLOY** | Owner ask: Gitleaks look slice clean · `gate:predeploy` pass · `deploy:fast` Flowers **374** / Central **374** · JS `index-wzleKmH3.js` · Selia chunk `SouqSeliaThemeView-CoFWJ-VI.js`. Live Flowers: AR, no duplicate Shop, Tabby top bar, shop `زهور مكة الطازجة` **814**, category counts real, `/images/gf/` load, HTML title `زهور مكة الطازجة`. Live `/bleco`: merchant Salla logo, car hero/trust, shop **428**. `/admin` stays login both hosts. Flowers `/master` 302 central. | `5987a0e` · live both hosts · pushed `souq` |
| **PE-HIDE-SOCIAL-CREATE** | Owner ask: hide «Social Publishing & Marketing» on Add New Product. `StoreProductEditorView` renders the section only when `mode !== 'create'`. Edit Product keeps the existing block. Social Publishing hub untouched. Local admin OTP wall. No deploy. | uncommitted · live JS old until Owner deploy |
| **APPEARANCE-IMG-REUPLOAD** | Owner: all stores. Shared Settings Appearance (`storeChrome` per `store_id`) — coffee-only fork nahi. Color ke baad custom wallpaper revert band; photo slider opacity. Live 5/5 `appearance_customize` ON. Coffee MySQL chrome saved; baqi stores chromeBrand empty = default until merchant Save. Customers boot GET skip without merchant token. `vite build` pass. OTP wall. No deploy. | uncommitted · live JS old until Owner deploy |

## Session 2026-12-20

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **DEPLOY-FAST-4** | Owner ask: local test then ultra-fast both hosts. First `deploy:fast` Flowers **390** / Central **390**. Live WA/SMS/Email still 404 because Hostinger `router.php` loads `live_extensions_r2.php` (dispatch missing). Wired r2 + router hard-wire · SMS/Email URI `/api` strip · `deploy:api` both hosts. Selia shop price cap no longer hides items over 500 SAR after empty catalog boot. Second `deploy:fast` Flowers **357** / Central **357** · JS `index-DMkAw1nW.js`. Live: health `active_live_mysql` both · flowers 215 · coffee 16 · bleco **428** · Selia `/bleco/products` **428 curated pieces** · Saudia **428** · WA/SMS/Email center **401** without session · protection **200** · MIME javascript · `/admin` stays login · Master login 200 · Flowers `/master` 302 central. Social chunk `StoreSocialWorkspace-D_y39cg0.js` has no `yTop`. | uncommitted · live both hosts |
| **CAR-TANJEED-CATALOG** | Real Salla catalog from tanjeedmakkah.com imported to `store-bleco` only: **428** products · **215** live categories · leftover 12 products + 8 cats archived. Live Selia `/bleco/products` **428** + Toyota **115**. Live Saudia **جميع المنتجات (428)**. Public DNS still Salla. Admin OTP not completed. | uncommitted · live after DEPLOY-FAST-4 |
| **CAR-THEME-YTOP** | Live social overview crashed `yTop is not defined` (`StoreSocialWorkspace-BS2blINb.js`). Local source already uses `yTicks`. Car Themes: admin now hydrates MySQL `theme_id`; car store no longer forced to `theme-saudia-transport` after Selia switch. Live `/bleco` API theme `theme-souq-selia-default`. Live JS crash remains until Owner deploy. Local admin OTP login not completed this turn. | uncommitted · no deploy |
| **WA-METER-CRASH** | WhatsApp Center no longer crashes on missing `usage`. Local PHP `/whatsapp/protection/status` now returns Laravel-shaped `usage`+`thresholds` from real `store_id` events. Banner guards incomplete payloads. Paid Message Center overview now maps real `metrics`/`categories`. Local coffee QA: banner Hourly 1/30 · Daily 1/100. Live Hostinger still 404 until Owner deploy. | uncommitted · no deploy |
| **WA-FREE-PHONE** | Free Center local 404 on `/api/whatsapp-center/*` fixed (URI `/api` strip). Parallel GETs on php `:8015` were aborting at 12s so customers/orders stayed empty. DEV sequential load + 30s messaging timeout. Coffee QA: Orders 8 · customers listed · Create Message opened `https://wa.me/966550000013?text=...` with manual Send. Paid compose no longer shows Direct/Free; paid send requires Meta Cloud API. bundle.social billing has no WhatsApp API. Live until Owner deploy. | uncommitted · no deploy |
| **WA-TPL-PREVIEW** | Paid Templates no longer 500 when API returns `body`. Free + Paid coffee QA: real template «تأكيد الطلب عبر واتساب» lists, Arabic RTL card/preview, sample سارة/#12458. Mockup 6 dummy templates not seeded. Live until Owner deploy. | uncommitted · no deploy |
| **CAR-SELIA-SWITCH** | Car `store-bleco` Themes: leftover 18 Design Screens pack removed from Installed Themes. Admin hydrates MySQL `theme_id`; Activate PUT no longer skipped on stale `hasLiveApiAuth`. Failed persist reverts. Local Selia `/?store=car`: categories/products/hero/trust from this store catalog; real 3 reviews + 1 published blog; pack fake reviews/blog gone. Preview `?theme=theme-saudia-transport` shows Saudia. MySQL remains `theme-souq-selia-default`. Admin OTP click not completed. Live Hostinger still old bundle until Owner deploy. 52 products still empty image in DB. | uncommitted · no deploy |
| **CAR-CATALOG-PATH** | Car `store-bleco` products rebound from tanjeedmakkah.com Salla paths: **428/428** remapped · Civic `سيفيك` **2** under Honda + subcategory `2026-2018` · Avalon no longer sits on Dodge `2013-2017`. Local PDP Civic leather: 5 real gallery images, Arabic description, no fake reviews. Catalog still **52** empty images and **38** empty brands where Salla source is empty. Live Hostinger JS/hero still old until Owner deploy. Health central `active_live_mysql`. | uncommitted · no deploy |
| **CAR-IMG-FIX** | `store-bleco` only. Salla missing-image placeholders removed from catalog. Real gallery photos kept/recovered. **119** products still empty because tanjeed pages only have placeholder + brand logo. Selia hero/trust use local car photos and Customize hero slides read the same config. Saudia slider defaults use the same car photos; empty/failed product images show `/images/souq-placeholder-product.svg` instead of a broken icon. AI image tool failed, so existing car photos were used. Admin Customize visual check needs merchant login. No deploy. | uncommitted · DB image_url live · JS local |
| **CAR-LOGO-SWITCH** | Selia car header was keeping pack `/images/souq-point-logo.png` because hydrate only filled an empty `logoUrl`. Now pack Souq mark is replaced by `store-bleco` merchant logo; a Customize upload stays. Storefront no longer keeps stale MySQL Selia after Activate in the same tab. Laravel unlocks native `theme-saudia-transport` on `store-bleco`. Local `/?store=car` header logo is the Salla car mark. Simulated Activate showed Saudia without `?theme=`. MySQL remains `theme-souq-selia-default`. Admin Themes is on login. Live GET theme-settings **200**. No deploy. | uncommitted · no deploy |
| **CAR-SLASH-IMG** | Salla slash “no image” graphic was still saved on car Selia offer banners 1+3 and video posters 1+3. Those slots now use the neutral Souq placeholder so the merchant can upload the real file in Customize. Catalog/products API: **428** products · **119** empty images · **0** slash URLs. Local Selia shop **119** product placeholders · Saudia shop **0** slash. No fake product photos written. No deploy. | uncommitted · no deploy |

## Session 2026-12-19

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **EMP-05** | Add/Edit Employee is a Holst modal · Role list always shows assignable roles + icons · validation alert popup · success check animation · owner OTP session id no longer empty | `6123ae3` · live both hosts · team roles 401 without session |
| **EMP-04** | Register + OTP verify then login · store-bound session · any store isolated · permission matrix stays limited · employee cannot change team · fake Bearer 401 | `6123ae3` · live both hosts · Owner login QA inner pages |
| **EMP-03** | Employee emails registered at create · owner or same-store staff can request OTP · pending still blocked after OTP until Master approve · existing active coffee staff can login | `6123ae3` · live both hosts |
| **EMP-02** | Employees: new staff below owner · manager no delete · Master one-time approve before login · full sidebar/function matrix · real email · activity device/location · local coffee QA | `6123ae3` · live both hosts |
| **P0-08ba** | GlobalModal: full-width white panel plate removed; all store/master dialogs use Holst glass instead of hard white; invoice print paper stays white | `6123ae3` · live both hosts |
| **P0-08az** | Product editor Discount Rate `12.5` no longer clipped by spinner · bottom Social Publishing section restored on create/edit | `6123ae3` · live both hosts |
| **P0-08ay** | Canva Continue hydrates Hostinger `store_studio_designs`; save writes MySQL + preview; list API `elements` + capped `data:image` thumb | `6123ae3` · live both hosts |
| **P4-04** | AI model sell: Gemini Flash Lite free/open · other Gemini + ChatGPT Master SAR extra · pay-then-Master unlock · ChatGPT locked until key+wire | `6123ae3` · live quota 200 coffee+flowers |
| **P4-05** | One-time AI Basic (images+chat) for new+old merchants · calling/video separate Master-priced addons · OpenAI cost+margin separate · Master save drives onboarding + AI lists | `6123ae3` · live quota catalog both hosts |
| **BUNDLE-01** | Isolated bundle.social: Master key · per-store team · Free 3 stores · extra/$X unlock $100 + Master approve · 15 channels · posts/schedule/comments/chat/auto-reply/analytics/ads/settings · official hub untouched | `6123ae3` + hotfix `3927ab8` · live `/social/bundle/status` 401 not 500 |
| **BUNDLE-P4** | Master provider settings: encrypted key · masked secrets · enable/disable · webhook HTTPS · real test GET organization/ · latency/logs · dual-path Laravel+PHP · official hub untouched | `6123ae3` · live master bundle 401 SuperAdmin session |
| **BUNDLE-P5** | Free / trial / paid: official catalog · Free is not trial · SAR vs provider USD split · analytics/DMs/automations gated until provider confirm · Master billing + suspend/activate · dual-path Laravel+PHP · official hub untouched | `6123ae3` · live dual-path |
| **BUNDLE-UI** | Prompt UI/UX on merchant social workspace: 14 nav · Holst fonts/tokens · official logos · account cards · composer · day/week/month calendar · 3-pane inbox · AR/EN · official hub untouched | `6123ae3` · first `deploy:fast` live |
| **SOCIAL-UI-IMG** | Owner image layout: Overview · Accounts · Create/Product · Posts · Order Tracking · real bundle/catalog/UTM · zero mock KPIs · official hub kept under More · Settings image still pending | `3391a74` · live chunk `StoreSocialWorkspace-BOQaO-sY.js` both hosts · Owner login QA |
| **DEPLOY-FAST-2** | Second ultra-fast delta after SOCIAL-UI-IMG · Flowers **359** files / 510.3s · Central **359** files / 330.1s · JS `index-DHMJw-qM.js` · CSS `index-DLOKbbP9.css` | live health 200 `active_live_mysql` both hosts |
| **SOCIAL-UI-IMG-LAYOUT** | Layout/responsive vs Owner screenshots: chart fill · 10 account cards · product picker stepper · posts/tracking grids · 1280/390 AR/EN · dummy data refused | uncommitted · local coffee QA · `npm run build` pass · no deploy |
| **SOCIAL-UI-IMG-MARGIN** | Both-side margin on every social workspace page · desktop ~26px · mobile ~15px · official hub nested padding not doubled | `6fe10ac` · live CSS `StoreSocialWorkspace-7h22U8V7.css` both hosts · JS `index-C7ddHvge.js` |
| **DEPLOY-FAST-3** | Third ultra-fast delta after margin CSS · Flowers **347** files / 732.7s · Central **347** files / 392.6s | live health 200 `active_live_mysql` · social CSS margin live |
| **LIVE-HOTFIX** | MariaDB `SHOW COLUMNS` prepare + Gemini package INSERT placeholder count | `3927ab8` · live 401/403 gates restored |

---

## Session 2026-12-18

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
| **RULE-ANY-AI** | Lifetime: koi AI / nayi-purani chat done kaam na chhede | local rule+docs (commit/push Owner ask) |
| **WIP-SNAP** | Remaining store/master/API/theme work committed + pushed `souq` | `8b0fdb1` |
| **P0-02c** | OTP re-probe 422 alive · hotfiles + KYC Laravel paths · E2E Owner inbox | `SOUQ_P0_02_COFFEE_CHECKOUT_OTP_EVIDENCE.md` |
| **P4-03** | KYC verify + **K1 Laravel dual-path** (`StoreKycController` + migration) | `docs/SOUQ_P4_03_KYC_VERIFY.md` |
| **P4-02** | AI pay-then-activate FIX — pending proof · Instant card banned | `docs/SOUQ_P4_02_AI_PAY_THEN_ACTIVATE.md` |
| **P4-01** | Plan expire/grace verify — writable grace · expired 403 · no catalog wipe · no auto Free downgrade | `docs/SOUQ_P4_01_PLAN_EXPIRE_VERIFY.md` |
| **GA-UI-10** | Growth Advisor multi-view (Home·Opportunities·Detail·Chat·Action Center·Action Detail·Execution·Reports·Settings·Activity) + overview `kpis` dual-path | uncommitted (Owner UI review / deploy ask) |
| **EMP-01** | Employees & Permissions — Settings submenu + hub card + StoreEmployees + StoreRolesPermissions + Laravel `/store/team` | uncommitted (Owner ask push/deploy) |
| **AUD-00…03** | Phase 0 audit artifacts | `docs/souq-phase0-audit` · `745614d` |
| **RULE-LOOK** | Look·UI·old-files READ FIRST | `b7c573b` |
| **P0-01** | Dirty tree classify | `7568e01` |
| **P0-08a** | Discount helpers + panel + storefront flatten | `5a330a4` |
| **RULE-PATH** | Chat handoff path rule | `3801c09` |
| **P0-08b** | API persistDiscountMeta + map + TenantContext | `46c6844` |
| **P0-08c** | Editor → ProductDiscountPricingPanel wire | `e40391e` |
| **P0-08ab** | Article tools: keep real blocks, drop unavailable ones, show on `/blog` | uncommitted · local coffee QA · no deploy |
| **P0-08ac** | Sample bouquet article on coffee blog with colors, SEO, and kept commerce tools | uncommitted · local `/blog/art-120554dd?store=coffee` · no deploy |
| **P0-08ad** | Blog header: search, preview, and add article on the title row; duplicate title block removed | uncommitted · local coffee QA · no deploy |
| **P0-08ae** | Marketing pages: hide shared top header on the eight sent pages; remove loyalty breadcrumb, gifting pink line, campaigns back arrow and quick tabs; blog unchanged | uncommitted · local coffee QA · no deploy |
| **P0-08af** | Social publishing: align page content with the title row; keep card look and real connect flow | uncommitted · local coffee QA · no deploy |
| **P0-08ag** | Social publishing: remove the top icon, title, and short description; keep the inner header | uncommitted · local coffee QA · no deploy |
| **P0-08ah** | Store sidebar: move Design Studio below Store Growth Advisor | uncommitted · local coffee QA · no deploy |
| **P0-08ai** | Reports overview: six KPI cards in one row on wide screens | uncommitted · local coffee QA · no deploy |
| **P0-08aj** | Growth advisor: align page content with the title row | uncommitted · local coffee QA · no deploy |
| **P0-08ak** | Growth advisor: title stays right, section tabs move left, small breadcrumb removed | uncommitted · local coffee QA · no deploy |
| **P0-08al** | Coffee only: hide AI tools sidebar button and block the page from direct links | uncommitted · local coffee QA · no deploy |
| **P0-08am** | Design Studio: upload a card cover after save; the image shows on the outside card | uncommitted · local coffee QA · no deploy |
| **P0-08an** | Design Studio header: dark readable button text; Export opens and saves the image to the device | uncommitted · local coffee QA · no deploy |
| **P0-08ao** | Design Studio: saved text color, including white, stays after save, exit, and reopen | uncommitted · local coffee QA · no deploy |
| **P0-08ap** | App market: remove title, 3 designed banners recolored to Souq Point navy/cyan/gold, paid apps, field categories | uncommitted · local coffee QA · no deploy |
| **P0-08aq** | Help chat: visible close button, WhatsApp mode removed, free AI labels removed | uncommitted · local coffee QA · no deploy |
| **P0-08ar** | Product edit: bottom save/cancel bar removed; Cancel added on the top action row | uncommitted · local coffee QA · no deploy |
| **P0-08as** | Product edit: local delivery and shipping company button labels made readable | uncommitted · local coffee QA · no deploy |
| **P0-08at** | Marketing hub: title and description removed; search, pills, and tool cards kept | uncommitted · local coffee QA · no deploy |
| **P0-08au** | Hosting page: buy custom domain and free subdomain card hidden | uncommitted · local coffee QA · no deploy |
| **P0-08av** | Hosting page Arabic title and settings menu renamed to «نطاق المتجر» | uncommitted · local coffee QA · no deploy |
| **P0-08aw** | AI tools page: four provider tabs preview; Gemini real quota; unwired providers locked | uncommitted · coffee AI page still closed so browser view pending · no deploy |
| **P0-08ax** | Product edit image: AI button beside Change opens image generator | uncommitted · local coffee QA desktop+390 · no deploy |
| **RULE-FIX-LOCK** | Owner lifetime: jo fix hua — look + Gitleaks + live ultra-fast · central/flowers/har jagah — touch nahi jab tak ijazat | `owner-fixed-look-gitleaks-ultrafast-lifetime-lock.mdc` |
| **COORD-3** | 3-chat map + PRIMARY | `SOUQ_ACTIVE_CHATS_COORDINATION.md` |
| **P0-03a** | Categories ⋮ code verify (body portal) + live cats API 200 | Code review (Owner click QA baqi) |
| **P0-02a** | Coffee OTP/order **evidence** (live Selia) | See probes + `SOUQ_P0_02_COFFEE_CHECKOUT_OTP_EVIDENCE.md` |
| **P0-02b** | Selia bag hydrate from HiBrew `unityteck_coffee_cart_*` + Selia cart persist | `2f38414` |
| **P0-02 F1** | Guest CTA after Continue as Guest → Place Guest Order (not Sign In) | this commit |
| **P0-06** | Live DB card off merchant — remove from `StoreSettings` · keep Master | uncommitted (ask push) |
| **P0-07** | Lang pill — PrefsSwitcher still on `StoreTopBar` (L565/L638) · **Owner intent** hide vs keep | blocked |
| **P1-01** | Flowers vs central parity probe | `docs/SOUQ_P1_01_ENV_PARITY.md` |
| **P1-04** | Dual-path audit shipping/pay/orders + Laravel D1 zone fallback fix | `docs/SOUQ_P1_04_DUAL_PATH_AUDIT.md` |
| **P1-05** | Zero-mock: no INITIAL_* live hydrate — stores/coupons/extras | `docs/SOUQ_P1_05_INITIAL_LIVE_HYDRATE.md` |
| **P2-01** | Dead buttons audit (inventory only) | `docs/SOUQ_P2_01_DEAD_BUTTONS_AUDIT.md` |
| **P0-09** | Same `db_name` both hosts (`u393490678_ksa`) documented with P1-01 | docs |
| **RULE-LOOK QA** | Live coffee EN+AR visual + no-language-mix probe | browser smoke (no code touch) |
| **RULE-LOOK mobile** | Live coffee 390px EN+AR · no H-overflow · burger | browser smoke (no code touch) |
| **RULE-LOOK Flowers** | Live giftshop Selia EN+AR desktop · theme isolate | browser smoke (no code touch) |
| **RULE-LOOK souq-default** | Central `?store=souq-default` EN+AR · foundation theme | browser smoke (no code touch) |
| **RULE-LOOK Flowers mobile** | giftshop 390px EN+AR · burger + overflow | browser smoke (no code touch) |
| **DEPLOY central** | `deploy:fast` build + delta · **394 files** · index `BTAQ_dqx` | live mieraf 200 |
| **P0-02b+F1 live** | bag hydrate + Confirm & Place Guest Order | browser post-deploy |
| **P0-08d** | Editor discounts: 3 types · qty offer on product unit · reward free/amount/percent · no preview cards | uncommitted · local coffee editor QA · deploy ask |
| **CAT-HDR** | Categories: Add button on title row · extra empty row removed · mobile stack | uncommitted · local coffee QA · deploy ask |
| **PROD-HDR** | Products list: title-row actions (add/search/filters/more) · wrap on tight widths · editor/filters keep own chrome | uncommitted · local coffee QA 1920/1366/1024/768/640/390 · deploy ask |
| **KYC-HDR** | Store KYC: status + save draft + submit on title row · wrap on tight widths | uncommitted · local coffee QA · deploy ask |
| **BRAND-HDR** | Brands: add button on title row · breadcrumb + illustrated guide row removed · one row including mobile | uncommitted · local coffee QA · deploy ask |
| **AI-IMP-NAV** | Remove sidebar item «استيراد المنتجات بالذكاء» only · More menu + page kept | uncommitted · local coffee QA · deploy ask |
| **AI-IMP-LABEL** | Products More menu label → «استيراد المنتجات بـ AI» · page title unchanged | uncommitted · local coffee QA · deploy ask |
| **PAGES-WIDTH** | Policies page content aligned to title row · side gaps removed · order unchanged | uncommitted · local coffee QA 1920/1366/1024/768/390 · deploy ask |
| **PAGES-HDR** | Policies: two header buttons on title row left · white card text centered without buttons · wrap on tight widths | uncommitted · local coffee QA 1920/1366/1024/768/390/360 · deploy ask |
| **INV-HDR** | Inventory: 7 view tabs on title row left · inner title kept centered · page widened · wrap+center when tight | uncommitted · local coffee QA 1920/1366/1024/768/390 · deploy ask |
| **INV-SUBHDR** | كل المخزون + نقل المخزون: title/description right · buttons left · same row · wrap left on tight widths | uncommitted · local coffee QA 1920/1366/1024/768/390 · deploy ask |
| **INV-CENTER-DEL** | Removed duplicate centered titles+descriptions on warehouses/movements/adjustments/settings · panel headers kept · dashboard centered title kept | uncommitted · local coffee QA desktop+390 · deploy ask |
| **ORD-HDR** | Orders: «طلب جديد» on title row left · title+description stay right · local coffee QA 1920+390 · deploy ask | uncommitted |
| **PAY-HDR** | Payments: 4 header actions on title row left · title+description stay right · wrap below when tight · local coffee QA 1920/1366/1024/390 · deploy ask | uncommitted |
| **PAY-TOGGLE** | Gateway card toggles: shape restored to elongated pill with circle inside track · all 7 cards · desktop+390 · no gateway state saved · deploy ask | uncommitted |
| **SUP-MOVE** | Moved support reply composer + history from AI tools to Communication Tools · header button «مولد صياغة رد العملاء» left · removed «دعم العملاء» + support card from AI hub · phone wrap left · local coffee QA 1920/768/390 · deploy ask | uncommitted |
| **COMM-HUB** | Communication hub: removed duplicate title row · 6 channel buttons · WhatsApp/email/live-chat/SMS/in-app keep existing tools · AI calling moved from AI tools and still Coming Soon · local coffee QA 1920+390 · deploy ask | uncommitted |
| **COMM-EMAIL** | البريد الإلكتروني opens email cards directly · removed intermediate وكيل البريد · hub hides inner email titles · back «كل أقسام التواصل» · local coffee QA 1920+390 · deploy ask | uncommitted |
| **COMM-CHAT** | المحادثة المباشرة opens customer inbox directly · removed intermediate صندوق محادثات العملاء · hid inner title+description · kept search/filter/list/refresh/waiting · back «كل أقسام التواصل» · local coffee QA 1920+390 · deploy ask | uncommitted |
| **COMM-SOON** | SMS · AI calling · in-app buttons show «قريبًا» top-left and do not open inner pages · local coffee QA 1920+390 · deploy ask | uncommitted |
| **TOP-QUOTA** | Removed store-name header button · «زيارة المتجر» opens this store · communication pill left + AI pill right with real dropdown · mobile hidden · coffee AI 1614/1623 · WhatsApp overview live 404 so communication shows 0 · deploy ask | uncommitted |
| **CUS-HDR** | Customers: title+description stay right · loyalty/cashback/create group/full view/more/add customer on the left of the same row · wrap below when tight · more menu still opens export/import · local coffee QA 1920/1366/1024/390 · deploy ask | uncommitted |
| **SHIP-HUB** | Sidebar «الشحن والمدن» opens shipping hub cards · submenu points unchanged and still open sub-pages · parent click returns to hub · local coffee QA desktop+390 · deploy ask | uncommitted |
| **SHIP-CLEAN** | Added sidebar point «توصيل محلي» · title deletion reverted · back button, second row, and inner titles restored on the 7 shipping pages · «توصيل محلي» kept · local coffee QA desktop+390 · deploy ask | uncommitted |
| **SHIP-ICON** | Carriers, methods, and local delivery inner headers now match zones: icon + title + description · action buttons kept · local coffee QA desktop+390 · deploy ask | uncommitted |

### Live probes (same day)

| Probe | Result |
|-------|--------|
| Health flowers + central | 200 · `active_live_mysql` |
| `/api/media` · `/api/ai-media/quota` | 200 |
| Shipping Makkah store-1 | `matched_zone` + fee 25 |
| `/api/categories?store_id=store-1` | 200 · data present |
| Local Vite `:3011` / `:5173` / `:8010` | **Down** |
| Coffee resolve-domain | `store-coffee` · **`theme-souq-selia-default`** (not HiBrew) |
| Coffee products / home | 200 · catalog + Selia storefront paint OK |
| Payments methods `store-coffee` | 200 · Moyasar/Tabby/Tamara/COD/bank real rows |
| `POST /api/auth/otp/request` | **200** · `delivery: stubbed` (no real inbox code) |
| Selia bag UI (pre-deploy) | Count **0** · then **post-deploy LIVE**: bag **3** + `selia_saas_cart_v9` after coffee-cart bridge |
| **Post-deploy F1** | Checkout: Continue as Guest → CTA **Confirm & Place Guest Order** (Sign In to Place Order gone) · central OK |
| Sign In dialog | Opens · phone+email · Secure Sign In with `example.com` **did not** advance to OTP (no visible error; disposable likely) |
| **Trio retest (F1 commit `e7ae605`)** | Secrets: clean on F1 paths · Live: health MySQL · coffee resolve Selia · products 200 · ship Makkah **`matched_zone` + fee 35** · pay methods 200 · OTP 200 stubbed · `StorefrontPages` tsc **0 errors** · full `npm run lint` still has **pre-existing** dirty-WIP errors (not F1) · **F1/P0-02b live UI = deploy baqi** |
| **RULE-LOOK visual QA (live coffee)** | EN home: Top Bar + nav + hero paint OK · AR flip: `dir=rtl` `lang=ar` · chrome Arabic-only (`المتجر`/`التصنيفات`/`دخول`…) · `hasEnNav=false` · no locked-look redesign · F1 guest banner = theme tokens (not rose) — **live F1 UI still needs deploy** |
| **RULE-LOOK mobile QA (live coffee 390)** | `overflow=false` (sw=cw=390) · burger `Open menu` · EN mobile hero/CTAs OK · AR flip: `rtl`/`ar` · `arChrome=true` `enChrome=false` · CTAs `استكشف المطاحن`/`تسوق الكل` · locked look **untouched** (no code) |
| **RULE-LOOK Flowers Selia (giftshop)** | resolve `store-1` · `theme-souq-selia-default` · health MySQL · EN home paint (Shop/Bouquets/hero) · AR flip: `rtl` · nav `المتجر`/`الباقات`/`الأقسام`/`دخول` · `enNav=false` · overflow none · note: EN category rail mixes AR catalog names (merchant fields) · brief blank `#root` before SPA mount · locked look **untouched** |
| **RULE-LOOK souq-default** | DNS `souq-default.mieraf-ksa.com` **ERR_NAME_NOT_RESOLVED** · fallback `mieraf-ksa.com/?store=souq-default` OK · resolve `store-souq-default` · live theme **`theme-souq-global-foundation`** (not Selia) · AR chrome Arabic-only · EN flip `ltr` Home/Shop/Categories · `arNav=false` · overflow none · Top-2 stacked sections visible · note: placeholder phone `+966 50 123 4567` · locked look **untouched** |
| **RULE-LOOK Flowers mobile (390)** | `theme-souq-selia-default` · EN: burger Open menu · hero/CTAs OK · `overflow=false` · AR via menu `العربية`: `rtl` · drawer `الرئيسية`/`المتجر الكامل`/`تتبع الطلب` · `enChrome=false` · locked look **untouched** |

### Blockers / open

| ID | Note |
|----|------|
| **P0-08** | Editor 3 types + qty reward on this product unit — local QA done · live save after Owner deploy |
| **P0-03** | Code OK (FloatingPopover `createPortal` body) — Owner ⋮ click confirm |
| **P0-02a** | Evidence gathered — **full order+OTP E2E not closed** |
| **P0-02b** | **LIVE OK** central — bag badge hydrated from coffee cart (count 3) |
| **P0-02 F1** | **LIVE OK** central — Continue as Guest → **Confirm & Place Guest Order** |
| **Deploy flowers** | **DONE** rebuild + 85 files · `index-Dz0z9jlq` · giftshop 200 |
| **Git push souq** | **DONE** `957039d..6ff2aa0` → `souq/fix/product-discount-types` |
| **P0-04** | `StoreProducts` Sync CTA **nahi** · live admin login wall | code confirm |
| **P0-05** | media GET SQLite `datetime()` → MySQL `created_at` · API hot deploy all · coffee+flowers **200** | `live_extensions.php` + `_r2` |
| **P0-06** | **CODE DONE** — `DbSyncSettingsCard` removed from `StoreSettings` · Master-only · live after UI deploy | |
| **P0-07** | PrefsSwitcher on store admin topbar — **Owner intent** (hide vs keep) | Owner |
| **P1-01** | **DONE probe** — both hosts `index-Dz0z9jlq.js` · same `db_name=u393490678_ksa` · see `SOUQ_P1_01_ENV_PARITY.md` | |
| **P1-04** | **DONE audit** — live = `commerce.php` · D1 Laravel `?? $zones->first()` removed · probe Makkah fee 25/35 both hosts | uncommitted Laravel |
| **P1-05** | **DONE** — API_MODE stores no INITIAL merge · coupons `{}` · extras skip seed · see P1-05 doc | uncommitted UI |
| **P1-02** | Owner: keep Selia on coffee vs restore HiBrew for OTP path |
| **Dirty WIP** | ~470 files — no mass commit |
| **Deploy** | **Central DONE** 394 files · Flowers delta interrupted — optional re-run |

### Gates

| Gate | Status |
|------|--------|
| G0 dirty keep / classify | CLEARED (Owner G) |
| G1 commit/push souq | CLEARED (Owner G) this playbook session |
| G2 production deploy | Locked — ask |

---

## Completed task manifest

| Task ID | Branch | Commit | Date |
|---------|--------|--------|------|
| AUD-00 | `docs/souq-phase0-audit` | `745614d` | 2026-12-18 |
| RULE-LOOK | `docs/souq-phase0-audit` | `b7c573b` | 2026-12-18 |
| P0-01 | `docs/souq-phase0-audit` | `7568e01` | 2026-12-18 |
| P0-08a | `fix/product-discount-types` | `5a330a4` | 2026-12-18 |
| RULE-PATH | `fix/product-discount-types` | `3801c09` | 2026-12-18 |
| P0-08b | `fix/product-discount-types` | `46c6844` | 2026-12-18 |
| P0-08c | `fix/product-discount-types` | `e40391e` | 2026-12-18 |
| WIP-SNAP | `fix/product-discount-types` | `8b0fdb1` | 2026-12-18 |
| RULE-ANY-AI | `fix/product-discount-types` | local (uncommitted) | 2026-12-18 |
