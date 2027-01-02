# Souq SaaS — Prioritized Backlog

**Updated:** 2027-01-01 (DEPLOY-T2U live; register OTP HP2 on JS `index-DWxLlqOH.js`)  
**Source:** Autonomous Master Playbook v2 + live probes + dirty-tree / transcript recovery  
**Rules:** One isolated task · no production deploy without Owner · no fake Connected · no rebuild locked surfaces

---

## Gate before any code task

| ID | Gate | Status |
|----|------|--------|
| **G0** | Dirty tree: keep WIP · no discard · classify first · selective commits only | **CLEARED** (Owner “G” + classify doc) |
| **G1** | Commit/push task branches to `souq` allowed this playbook session | **CLEARED** (Owner “G”) |
| **G2** | Never deploy production without explicit Owner ask | Locked |
| **G3** | Fixed look + Gitleaks + live ultra-fast · central/flowers/all hosts — lifetime touch nahi jab tak Owner ijazat | **LOCKED** 2026-12-18 |
| **G4** | Koi AI (ChatGPT/Cursor/Cloud/Gemini · nayi/purani chat) done kaam na chhede | **LOCKED** 2026-12-18 |

See `docs/SOUQ_DIRTY_TREE_CLASSIFICATION.md`.

---

## P0 — Critical / stability / unfinished recovery

| ID | Task | Why | Risk | Deps |
|----|------|-----|------|------|
| **SEC-01** | Require verified sessions on `public/api` writes, uploads, and master routes | **DEPLOYED** 2026-12-31 (SEC-01a + SEC-01b) · P5-11 in `SOUQ_OPTIMIZATION_REPORT.md` | Critical | — |
| **SEC-01c** | Server-side order pricing, admin session expiry, private theme drafts and receipts, encrypt remaining DB secrets (with Laravel), dedicated `SOUQ_TOKEN_KEY`, Master approval UI for SMS credit | Remaining gaps after SEC-01b | High | Owner approval |
| **P0-01** | Dirty tree classify | **DONE** → `SOUQ_DIRTY_TREE_CLASSIFICATION.md` | — | — |
| **SP-02** | souq-point.com go-live: Master + merchant portal | **LIVE** 2026-12-31. Left: add souq-point to Google/Canva OAuth redirects (`docs/50`), stop `/store/login` preloading the `store-1` catalog | High | Owner |
| **P0-02** | Coffee checkout OTP/order | **LIVE t2u 2026-12-26:** `deploy:fast` both. OTP 200 `delivery:email` all merchants+Master; live mail Souq brand; API cooldown 60s. Git uncommitted. Owner Gmail inbox QA baqi | High | Owner inbox confirm |
| **P0-02d** | Canva Continue designing blank card | **LIVE t2u:** `deploy:api` + `deploy:fast` both. Coffee preview **200 jpeg 233406** full look. Master Continue preview **200** flowers/bleco/ahad/default. Local save roundtrip OK. Git uncommitted. Owner OTP card click QA baqi | High | Owner OTP |
| **P0-02c** | Canva imported PPT2 images 404 | **LIVE t4u:** `/souqdesign-ppt2/lavender-perfume/layer-0.webp` **200** both hosts | High | Owner OTP visual |
| **P0-02b** | Dashboard sidebar BG / wallpaper persist | **LIVE code t4u:** chrome chunk persist guards deployed. Coffee `bgImage` still empty until merchant re-saves sidebar image | High | Owner re-save |
| **P0-03** | Categories ⋮ menu — browser QA | **CODE OK** body portal `FloatingPopover` · live cats API 200 · **Owner click-confirm** (local Vite down) | Low | Owner UI |
| **P0-04** | Products sync button remove | **CODE OK** — `StoreProducts` mein Sync CTA nahi · live admin login Owner confirm | Low | Owner login |
| **P0-05** | AI media 500 + overlap | **API FIXED** SQLite `datetime()` → MySQL `ORDER BY created_at` · media+quota **200** · UI overlap Owner login baqi | Low | Owner UI |
| **P0-06** | Live DB card off merchant | **CODE DONE** — removed from `StoreSettings` · Master-only · live after UI deploy | Low | deploy ask |
| **P0-07** | Language pill hide | **DONE** — PrefsSwitcher removed from `StoreTopBar` (Settings still has locale) | Low | deploy |
| **P0-08** | 3 discount types (no fixed price) | **CODE** panel + qty reward on product unit · local editor QA · live save after deploy | Low | deploy ask |
| **P0-08e** | Products title-row actions | **CODE** list actions on header row · wrap without overlap · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08f** | KYC title-row actions | **CODE** status/save/submit on header row · wrap without overlap · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08g** | Brands title-row add + drop breadcrumb/guide | **CODE** add on header row even on mobile · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08h** | Hide AI product import sidebar button | **CODE** sidebar item removed · More menu + page kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08i** | Rename AI import More-menu label | **CODE** «استيراد المنتجات بـ AI» · page title still old wording · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08j** | Policies page side gaps under title | **CODE** content width matches title row · order kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08k** | Policies title-row buttons | **CODE** reset + create on title row left · card text centered · wrap on phone · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08l** | Inventory title-row tabs + width | **CODE** 7 tabs on title row left · inner title centered · page aligned · wrap center when tight · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08m** | All inventory + transfers header row | **CODE** title/description right · buttons left · same row · wrap on tight widths · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08n** | Remove centered inventory subview titles | **CODE** deleted centered title+description on warehouses/movements/adjustments/settings · panel headers kept · dashboard title kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08o** | Orders title-row new order button | **CODE** «طلب جديد» on title row left · title+description stay right · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08p** | Payments title-row actions | **CODE** 4 actions on title row left · wrap below when tight · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08q** | Payment card on/off toggle shape | **CODE** elongated pill · circle stays inside track · all 7 gateway cards · local coffee QA desktop+390 · live after deploy | Low | deploy ask |
| **P0-08r** | Move customer reply composer to communication tools | **CODE** «مولد صياغة رد العملاء» on communication title row left · compose + history open there · دعم العملاء removed from AI tools · phone wrap left · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08s** | Communication tools channel buttons | **CODE** duplicate title removed · 6 channel buttons · existing WhatsApp/email/chat/SMS/in-app tools kept · AI calling moved from AI tools · Coming Soon unchanged · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08t** | Email channel opens cards directly | **CODE** البريد الإلكتروني skips وكيل البريد · five email cards + back · inner titles hidden on hub · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08u** | Live chat opens inbox directly | **CODE** المحادثة المباشرة skips صندوق محادثات العملاء · inbox opens with back · inner title+description hidden · search/filter/list/refresh kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08v** | Coming soon on three communication buttons | **CODE** الرسائل النصية · الاتصال بالذكاء الاصطناعي · إشعارات داخل التطبيق show «قريبًا» top-left · click does not enter · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08w** | Header visit store + real quota pills | **CODE** store-name button replaced by «زيارة المتجر» · communication left · AI right · dropdown real data · mobile hidden · live WhatsApp overview 404 so communication remaining stays 0 · live after deploy | Low | deploy ask |
| **P0-08x** | Customers title-row actions | **CODE** title+description stay right · existing buttons on the left of the same row · wrap below when tight · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08y** | Shipping sidebar opens hub | **CODE** «الشحن والمدن» lands on hub cards · submenu points kept · point opens sub-page · parent click returns to hub · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08z** | Shipping local point; titles restored | **CODE** sidebar «توصيل محلي» kept · shipping titles, back button, and inner descriptions restored after Owner revert · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08aa** | Match shipping inner headers to zones | **CODE** carriers · methods · local delivery now use icon + title + description like zones · actions kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ab** | Article marketing tools | **CODE** kept real article tools · removed bundles, AI assistant, stock alert, analytics, share count · public `/blog` reads published articles + enabled tools · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ac** | Sample bouquet article | **DATA** coffee article «دليل اختيار باقات الورد» published with colors, SEO, and kept tools · local preview only · no deploy | Low | Owner review |
| **P0-08ad** | Blog title-row actions | **CODE** search, preview, and add article sit on the header row left · duplicate blog title and long description removed · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ae** | Marketing pages drop top tab header | **CODE** coupons · promotions · cashback · gifting · loyalty · repurchase · campaigns · affiliate hide the shared icon/title/description · lower titles kept · loyalty breadcrumb and gifting pink line removed · campaigns back arrow and quick tabs hidden · blog unchanged · repurchase breadcrumb left · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08af** | Social hub column alignment | **CODE** social page content now shares the title row side edges on desktop, tablet, and mobile · card look and connect flow unchanged · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ag** | Social page drop top tab header | **CODE** top icon, title, and short description removed · inner social header, media library, and refresh kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ah** | Design studio sidebar order | **CODE** «استوديو التصميم» now sits under «مستشار نمو المتجر» · studio open and submenu kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ai** | Reports overview KPI one row | **CODE** six overview cards sit in one row on wide screens · phone stays two columns · values and labels readable · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08aj** | Growth advisor column alignment | **CODE** advisor content now shares the title row side edges · inner card look kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ak** | Growth advisor title row tabs | **CODE** icon, title, and description stay right · six section tabs sit left · small breadcrumb removed · desktop, laptop, tablet, and mobile QA · live after deploy | Low | deploy ask |
| **P0-08al** | Coffee hide AI tools button and page | **CODE** coffee only · sidebar «أدوات الذكاء الاصطناعي» removed · `tab=ai-media` returns to dashboard · email AI card hidden · other stores unchanged · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08am** | Design card cover upload | **CODE** after save, «غلاف البطاقة» uploads PNG/JPG/WebP · uploaded image shows on Continue card · later save keeps that cover · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08an** | Design editor header contrast and export | **CODE** header chip text stays dark on light buttons · Export menu opens and PNG saved locally · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ao** | Saved design keeps text color on reopen | **CODE** white text stayed white after save, exit, and reopen · import contrast rewrite stays for raw imports · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08ap** | App market banners, paid apps, field categories | **CODE** app market title removed · 3 designed banners in Souq Point navy/cyan/gold · paid apps from API · field chips · themes market header kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08aq** | Help chat close, drop WhatsApp, drop free labels | **CODE** close button visible and closes chat · WhatsApp mode removed · «مجاني» and «بدون نقاط» removed · chat look kept · local coffee QA desktop+390 · live after deploy | Low | deploy ask |
| **P0-08ar** | Product edit drop bottom save bar, cancel on top | **CODE** edit page bottom save/cancel bar removed · «إلغاء» added beside top «حفظ التغييرات» · create page bottom bar kept · local coffee QA desktop+390 · live after deploy | Low | deploy ask |
| **P0-08as** | Product edit delivery button labels | **CODE** «توصيل محلي» and «شركة الشحن» readable on and off · local coffee QA desktop+390 · live after deploy | Low | deploy ask |
| **P0-08at** | Marketing hub drop title and description | **CODE** hub title «أدوات التسويق» and both descriptions removed · search, pills, and tool cards kept · local coffee QA desktop+390 · live after deploy | Low | deploy ask |
| **P0-08au** | Hide hosting buy custom domain card | **CODE** hosting card with buy custom domain and free subdomain hidden · domain info, store domains, and connect custom domain kept · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08av** | Rename hosting page to store domain | **CODE** Arabic title and settings menu «الاستضافة والنطاق» → «نطاق المتجر» · local coffee QA · live after deploy | Low | deploy ask |
| **P0-08aw** | AI provider tabs preview | **CODE** four tabs on AI tools page: Gemini, ChatGPT, Claude, Grok · Gemini shows real store quota and locks when credit ends · other providers stay locked until a real connection · coffee AI page still closed · local build · no deploy | Low | Owner view |
| **P0-08ax** | Product image AI button | **CODE** «ذكاء» beside «تغيير» opens Design Studio image generator · no auto-generate from description · local coffee QA desktop+390 · no deploy | Low | deploy ask |
| **P0-08ay** | Canva Continue MySQL persist | **CODE** local Continue hydrates live `store_studio_designs` · save writes MySQL · list thumbs/`elements` dual-path · local coffee QA · live after `deploy:api` + `deploy:fast` | Low | deploy ask |
| **P0-08az** | Product editor discount clip + social section | **CODE** Discount Rate `12.5` fully visible · Social Publishing restored at bottom of create/edit · local coffee QA desktop+390 · live after `deploy:fast` | Low | deploy ask |
| **P0-08ba** | GlobalModal white background | **CODE** all GlobalModal popups: white plate gone · Holst glass · invoice print paper stays white · local coffee QA desktop+390 · live after `deploy:fast` | Low | deploy ask |
| **P0-08bb** | Hide social block on Add New Product | **CODE** Add New Product no longer shows Social Publishing & Marketing · Edit Product keeps the section · Social hub untouched · local admin OTP wall · live after `deploy:fast` | Low | deploy ask |
| **P0-08bc** | SouqDesign replace merchant Design Studio | **CODE** Owner unlock B + zip Home/Editor functions · PPTX PNG previews · real `store_id` save/credits/upload/BG remove · local OTP wall · live after `deploy:fast` | Low | Owner login QA + deploy ask |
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
| **P2-04** | Employees list page mobile/tablet responsive | **LIVE** EMP-MOBILE · `deploy:fast` both · Owner login QA |
| **P2-05** | Payments page mobile/tablet responsive | **LIVE** PAY-MOBILE · `deploy:fast` both · Owner login QA |
| **P2-06** | Store admin mobile menu floating icon + sidebar slide | **LIVE** NAV-MOBILE · `deploy:fast` both · Owner login QA |
| **P2-07** | Product editor 6-step bar border UI | **LIVE** PE-STEP-BORDER · `deploy:fast` both · Owner login QA |
| **P2-08** | Store + Master login full-bleed Souq pack photo | **LIVE** LOGIN-BG · WebP 200 souq-point/mieraf/giftshop · browser login photo OK |
| **P2-09** | Login header + panel card contrast over packing photo | **CODE local + gate pass** LOGIN-CARD-READ · live after Owner `deploy:fast` |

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
| **P4-01** | Plan expire → grace → Free downgrade preserves data | **VERIFY DONE** · `SOUQ_P4_01_PLAN_EXPIRE_VERIFY.md` · grace/expire lock OK · **auto Free downgrade NOT built** · data wipe none |
| **P4-02** | AI add-on pay-then-activate server gate | **FIX CODE DONE** · pending + Master approve · Instant card banned · deploy ask |
| **P4-04** | AI model sell list (Lite free · paid Gemini/ChatGPT Master SAR) | **CODE DONE** · Master names/free/SAR · store lock+pay · ChatGPT generate wire baqi · live after deploy ask |
| **P4-05** | One-time Basic + Master price lists (plans/AI/addons/OpenAI margin) | **CODE** · new+old Basic once images+chat · calling/video addons · OpenAI cost+margin pending until Master FX/margin · onboarding+AI read same saved prices · live after `deploy:api` + migrate · ChatGPT generate baqi |
| **P4-03** | KYC merchant + Master review | **K1 CODE DONE** · Laravel dual-path · Instant approve nahi · deploy/migrate ask |

## P5 — Optimization (after measure)

| ID | Task |
|----|------|
| **P5-01** | Bundle/large-file baseline → split only with benefit |
| **P5-02** | Image inventory / WebP derivatives |
| **P5-03** | Docs consolidate (archive obsolete, don’t delete blindly) |
| **P5-04** | Repo cleanup + per-store folders + lean-code rule | **DONE** 2026-12-31 |
| **P5-05** | Phase 2 cleanup (unused files, dead code, images, deps, stronger lean rule) | **DONE** 2026-12-31 |
| **P5-06** | Backups, outer `D:\sueman` folders, moving existing code | **OPEN** · Owner pick needed · see `SOUQ_OPTIMIZATION_REPORT.md` |
| **P5-07** | Remove `store-souq-default` + `store-ahadstore` everywhere, safe speed fixes | **DONE** 2026-12-31 · Owner: deploy + delete `ahadstore` subdomain in Hostinger |
| **P5-08** | Remove Hadaya/Flora, Souq Common, Global Foundation themes + old Page Builder (Selia editor only) | **DONE** 2026-12-31 · Owner: deploy |
| **P5-09** | Remove old `souq.mieraf-ksa.com` marketing site (server `/souq`, local code, `SOUQWEB`) | **DONE** 2026-12-31 · Owner: delete both old website entries in hPanel |
| **P5-10** | Move `public/` images online and clear `.qa-tmp` Flowers images | **DONE** 2026-12-31 · Owner: commit + rotate DB, Clerk, Gemini, Google secrets exposed earlier via stray `/public_html` |
| **P5-11** | Full audit + `new-merchant-lean-secure.mdc` | **DONE** 2026-12-31 · fixes wait for Owner (SEC-01 first) |
| **P5-12** | Backup, live cleanup, auto-prune builds, archive, unused code, design images out of DB | **DONE** 2026-12-31 · committed · Owner: copy `D:/souq-backups` off-disk |
| **P5-13** | Scale, speed, backup, and recovery rule | **DONE** 2026-12-31 · committed · Owner: pick off-site backup location |
| **P5-14** | Delete Flowers images; blank default theme (Selia only on coffee and car) | **DONE** 2026-12-31 · deployed · committed · next = new lean themes |
| **P5-15** | Selia default for all stores; coffee and car keep own theme + Selia; Flowers without images | **DONE** 2026-12-31 · deployed · committed |
| **P5-16** | Deploy, souq-point themes "Coming Soon", `login-api-high-security.mdc` | **DONE** 2026-12-31 · deployed · committed |
| **P5-17** | Whole souq-point public site → blank "Coming Soon" | **DONE** 2026-12-31 · deployed · next = new site on Owner ask |
| **P5-18** | One AI rules pack in docs for every AI | **DONE** 2026-12-31 · `docs/SOUQ_AI_RULES.md` · Owner: commit |
| **REPORTS-DEAD-REMOVE** | Remove non-working reports widgets (empty landing pages, fake heatmaps, dead conversion dropdown, empty session recordings) | **CODE local** 2026-12-31 · Owner OTP QA + commit · no deploy |
| **REPORTS-DATA-AUDIT** | Confirm every reports section shows real DB data | **AUDIT** 2026-12-31 · overview KPIs real · funnel mid-stages still 0 on live PHP · other report tabs have no Hostinger handler · Owner pick next |
| **CF-LOCK** | Colors & Fonts Appearance lock (all stores OFF until Master ON) | **LIVE DB** 2026-12-31 · UI Holst paint needs Owner `deploy:fast` |
| **FONT-TAJAWAL** | Tajawal on Master + Store admin + login Arabic chrome only | **CODE local** 2027-01-01 · storefront unchanged · live after Owner `deploy:fast` |
| **FONTS-UNLOCK** | Settings fonts open for now; colors stay Holst/Master Appearance lock | **CODE local** 2027-01-01 · PHP+Laravel font-only chromeBrand while Appearance OFF · live after Owner `deploy:api` + `deploy:fast` · merchant OTP QA |
| **EMAIL-BRAND** | Email header: Souq logo on top, merchant logo or name below | **CODE local** 2027-01-01 · OTP + Email Center · live mail old until Owner `deploy:api` |
| **LOGIN-BG-FIT** | Master login BG change + cover/contain/center/no-repeat | **CODE local** 2027-01-01 · Master Settings Theme & Fonts · live after Owner `deploy:api` + `deploy:fast` |
| **LOGIN-BG-HQ** | Enhance supplied login pack photo; cover + full scene | **CODE local** 2027-01-01 · WebP 1920 · local desktop+390 · live after Owner `media:upload` + `deploy:fast` |
| **LOGIN-BG-HQ2** | Login photo still old on live; match Owner 2nd pack photo, quality + cover | **LIVE** after DEPLOY-T0U · WebP 231600 cover/center |
| **LOGIN-BG-HQ3** | AI HQ login photo like Owner packing screenshot; full-view cover | **CODE local** 2027-01-01 · WebP 1920 · 224098 · `?v=20270101c` · local Master desktop+390 · live after Owner `media:upload` + `deploy:fast` |
| **LOGIN-ICON-ONCE** | Master login header: Q icon only, brand name once, RTL/LTR | **CODE local** 2027-01-01 · local Master AR/EN desktop+390 · live after Owner `deploy:fast` |
| **LOGIN-LOGO-READ** | Login logo text readable on glass header | **CODE local** 2027-01-01 · cyan darkened · `?v=20270101a` · local Master AR/EN desktop+390 · live after Owner `media:upload` + `deploy:fast` |
| **LOGIN-CARD-READ** | Login header + panel card readable over packing photo | **CODE local + gate pass** 2027-01-01 · live still `0.55` until Owner `npm run deploy:fast` |
| **LOGIN-TEST** | Ultra-fast + live testing after today's login fixes | **PROBED** 2027-01-01 · build pass · shipping OK · flowers APIs ~20s · live login old · no deploy |
| **THEME-PACK-01** | Theme pack format + validator + AI Studio prompt + sample ZIP | **CODE local** 2027-01-02 · `docs/51` · NEXT THEME-PACK-02 |
| **THEME-PACK-06** | Theme pack motion, extra shop/product layouts, custom pages | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-24** | theme-pack-modern-living v1.3.3 published free for all stores; deployed to central and flowers. NEXT Owner live sign-in and checkout test, allow souq-point.com in Google Cloud. | deployed |
| **THEME-PACK-23** | Clean preview product photos, brand filter, deeper subcategories | **CODE local** 2027-01-02 · NEXT Owner decision: dashboard Brands list is localStorage only |
| **THEME-PACK-22** | Real Google picker in preview. Google accepts giftshop-sa.com, mieraf-ksa.com, localhost:3011 only | **CODE local** 2027-01-02 · NEXT Owner adds https://www.souq-point.com to Google authorized JavaScript origins |
| **THEME-PACK-21** | Preview checkout asks for sign-in and shows the real form | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-20** | Sign-in required for checkout, account, tracking, coupons; Google + email code; new profile | **CODE local** 2027-01-02 · NEXT deploy on Owner ask, then live sign-in test |
| **THEME-PACK-19** | Product page gallery with side thumbnails and zoom | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-18** | Header icons, menu buttons and countdown setting | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-17** | New themes free for all stores, Google customer login, commerce flow check | **CODE local** 2027-01-02 · NEXT deploy, upload theme in Master, test real Google login |
| **THEME-PACK-16** | Shared product page, add-to-cart animation, product reviews API | **CODE local** 2027-01-02 · NEXT Owner review. Deploy API with UI |
| **THEME-PACK-15** | Payment picture banner, mobile images, animated toggles and buttons | **CODE local** 2027-01-02 · NEXT Owner review. Deploy API schema with UI |
| **THEME-PACK-14** | Customizer audit, global colors, AI tab (Master) | **CODE local** 2027-01-02 · NEXT Owner review. Open: AI for merchants needs a plan limit |
| **THEME-PACK-13** | Richer elevated review cards | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-12** | Theme fonts inside the dashboard preview and larger banner headlines | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-11** | Riyal symbol in theme pack prices | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-10** | Theme pack category carousel, full header and one-pass generation | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-09** | Theme pack header, scrollbar and category circles | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-08** | One-click theme creation, native commerce, standard pages, fuller customizer | **CODE local** 2027-01-02 · NEXT Owner review, commit, deploy. Open: live card/BNPL payment, storefront loyalty balance, paid Gemini key for photos |
| **THEME-PACK-07** | Theme pack reference matching, owned-content import, Master editor | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-05** | Build theme prompt from a website link | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-04** | Theme brief voice typing + AI suggest | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-03** | Master Themes redesign + prompt builder with image/video reference | **CODE local** 2027-01-02 · NEXT Owner review |
| **THEME-PACK-02** | Full theme pack system: engine, customizer, Master upload, audience, paid unlock | **CODE local** 2027-01-02 · `docs/51` · NEXT Owner commit + `npm run deploy:fast` |
| **LOGIN-UNUSED** | Delete unused old login SVG + leftover theme bak | **LOCAL delete** 2027-01-01 · `login-side-general.svg` + `SaudiaTransportThemeView.tsx.bak` · live Hostinger copies stay until Owner hosting cleanup |

## Explicitly deferred (need Owner / provider)

- Production deploy of any WIP  
- Payment/pricing/billing behavior changes  
- Real WhatsApp/SMS/email blast to customers  
- Social publish / ads spend  
- DNS / Hostinger plan changes  
- Calling agents (Retell) production  
- Force-push / history rewrite  

---

## Owner unlock (this chat)

| ID | Task | Status |
|----|------|--------|
| **CE-01** | Customer Engagement: sidebar + Customer Questions + Customer Reviews, real `store_id` data, reply/moderation | **LIVE** `deploy:api` + `deploy:fast` both · unauth `/engagement/*` 401 · merchant OTP QA |
| **EMP-01** | Employees & Permissions module (Settings submenu + hub 5th card + Employees list + Roles matrix) | **LIVE** — `6123ae3` · `deploy:fast` both hosts · `/store/team/roles` 401 without merchant session |
| **EMP-02** | New employee permissions + owner lock + manager no-delete + Master one-time approve + activity log + real email + full sidebar/functions | **LIVE** — `6123ae3` · Owner login QA inner employees |
| **EMP-03** | Employee real email login + OTP (existing staff + new create) | **LIVE** — `6123ae3` · live PHP both hosts |
| **EMP-04** | OTP verify login · isolation · limited permissions · secure session | **LIVE** — `6123ae3` · fake/unauth 401 |
| **EMP-05** | Employees Role dropdown empty + add/edit modal polish | **LIVE** — `6123ae3` · Owner login QA |
| **EMP-MOBILE** | Employees list page phone/tablet responsive only | **LIVE** — `deploy:fast` both · Owner login QA |
| **PAY-MOBILE** | Payments page phone/tablet responsive only | **LIVE** — `deploy:fast` both · Owner login QA |
| **NAV-MOBILE** | Store admin mobile toggle as floating icon; sidebar opens with slide | **LIVE** — `deploy:fast` both · Owner login QA |
| **PE-STEP-BORDER** | Product editor 6-step bar borders | **LIVE** — `deploy:fast` both · Owner login QA |
| **BUNDLE-01** | Isolated bundle.social social workspace (Free 3 · $100 extra/X · Master key · real subpages) | **LIVE** — `6123ae3` + hotfix `3927ab8` · `/social/bundle/status` 401 · official hub lock kept |
| **BUNDLE-P4** | Master Admin bundle.social provider settings (encrypted key, mask, enable, webhook, real test, logs) | **LIVE** — dual-path · Master 401 without SuperAdmin |
| **BUNDLE-P5** | Free / trial / paid entitlements, Master billing, store suspend/activate, analytics+DM gates | **LIVE** — dual-path · Free ≠ trial |
| **BUNDLE-UI** | Prompt merchant social UI/UX: 14 sections, Holst, logos, account cards, calendar views, inbox | **LIVE** — first `deploy:fast` · official hub lock kept |
| **SOCIAL-UI-IMG** | Owner image social UI: Overview, Accounts, Create Post, Posts, Order Tracking | **LIVE** — `3391a74` + margin `6fe10ac` both hosts · later rewrite still uncommitted · Settings image baqi |

## Next automatic task

0. **FONTS-UNLOCK** — **LIVE** after DEPLOY-T0U `deploy:api` + `deploy:fast`. Settings fonts open; colors stay Holst. Owner OTP: Settings → Colors & Fonts, change font, Save.
0a. **FONT-TAJAWAL** — **LIVE** after DEPLOY-T0U. Admin/login Arabic Tajawal. Storefront unchanged. Owner hard refresh.
0b. **HOME-ORDER-FILTER** — **LIVE** JS/PHP after DEPLOY-T0U. Merchant OTP click QA Owner only.
0c. **CAT-BI** — **LIVE** JS after DEPLOY-T0U. Merchant click QA Owner only.
0d. **SOUQ-POINT DNS/Cloud** — API live `{slug}.souq-point.com` resolve. Owner: Cloud Hostinger pe merchant site/wildcard + souq-point DNS Cloud IP pe. Phir naya merchant URL open. Merchant Hosting tab OTP click QA.
1. **APPEARANCE-IMG-REUPLOAD** — **CODE local · ALL stores**. Shared Settings Appearance per `store_id` (flowers/coffee/bleco/ahad/souq-default/new). Image hata kar color OK; dubara image revert band. Live JS purana. Owner `deploy:fast` + OTP click QA.
2. **ALL-MODAL-CONTRAST** — **CODE local**. All store + master GlobalModals: light gray text near-black; header/Close/Save readable. Sidebar logo dots already all stores. Live JS old until Owner `deploy:fast`. Merchant OTP click QA Owner only.
3. **SIDEBAR-DOT-LOGO** — **CODE local**. Store submenu dots = Souq Point navy + gold. Create-products modal gray text near-black; Close readable. Live JS old until Owner `deploy:fast`. Merchant OTP click QA Owner only.
4. **PE-HIDE-SOCIAL-CREATE** — **CODE local**. Add New Product hides Social Publishing & Marketing; Edit Product keeps it. Live JS old until Owner `deploy:fast`. Merchant OTP click QA Owner only.
5. **APPEARANCE-COLOR-INSTANT** — **LIVE** both hosts after Owner `deploy:fast`. Chunk `storeChrome-CWvlEGgk.js`. Coffee API `#0571ff` + font persist then restore `#e2e8f0`. Merchant click OTP Owner only.
6. **SF-BLANK-NAV-AR-HERO** — **CODE local**. Live coffee AR hero still text-on-machine; live helper still `https://chunk-c05.php` until Owner `deploy:fast` (UI + PHP). Local Brands/Products switch OK.
7. **LOOK-FLOWERS-CARS** — **LIVE** both hosts after Owner `deploy:fast`. Flowers shop heading/counts/nav/images OK. Cars `/bleco` logo/hero/trust + shop **428**. Leftover: Cars generic hero titles · shop EN chrome `2 Columns` / `Editorial List View`.
8. **CAR-CATALOG-PATH local QA** — Owner open `http://localhost:3011/?store=car` → Products → search `سيفيك` (2 products, images, details). Honda **15** · Civic **2** · `2026-2018` **2**.
9. **DNS hang `tanjeedmakkah.com`** — Hostinger car storefront still `/bleco` until Owner DNS; public domain still Salla.
10. **Owner login QA** — store employees / WhatsApp / SMS / Email / social inner pages after merchant OTP session.
11. **Leftover SOCIAL-UI-IMG rewrite** — uncommitted `StoreSocialWorkspace.tsx` + CSS · Settings image baqi.
12. **P0-02 OTP E2E** — **LIVE re-probe 2026-12-26:** coffee/bleco/ahad/default/Master/flowers + customer coffee/flowers OTP 200 `delivery:email`, no `dev_code`. Git uncommitted. Owner Gmail inbox + code QA baqi. Next `deploy:fast` can wipe `/api/.env` MAIL unless restore + loader fallback.
13. **AUTH-OTP-GMAIL** — **LIVE LOCKED** both hosts. Merchant + Master + customer Hostinger SMTP. No `dev_code`. Customer portal 200. `deploy:fast` must never upload `api/.env`.
14. **AUTH-OTP-BRAND** — **LIVE LOCKED**. Arabic branded OTP mail + fail-closed. Screen pe code nahi.
14a. **OTP-MAIL-SAUDI** — **CODE local**. Owner: OTP email se «منصة المتاجر السعودية» hatao. PHP + Laravel dual path. Live Gmail old until Owner `deploy:api`.
15. **AUTH-OTP-BRAND-UI** — **CODE local**. ALL merchants old+new: store name primary, per-`store_id` logo, RTL align. Live Gmail old until Owner `deploy:api` + `deploy:fast`.
16. **AUTH-OTP-GMAIL-MASTER** — **CODE local**. ALL stores new+old. Master `souq2030m@gmail.com` + merchant/customer OTP to that store’s registered inbox via Central. Live Master Gmail stubbed until Owner `deploy:api` + `deploy:fast`.
17. **AUTH-OTP-FLOWERS-GMAIL** — live giftshop login OTP step for `giftshop2030m@gmail.com`. Purana `p4pakistan098@gmail.com` bhi. Owner Gmail inbox + code. Laravel/UI alias local until deploy.
18. **AUTH-NEW-MERCHANT-GATE** — superseded by **AUTH-PUBLIC-REGISTER**. Invite path still works.
19. **AUTH-PUBLIC-REGISTER** — **LIVE** after DEPLOY-T0U. Bare `/store/register` opens wizard; Gmail enables Send OTP. Bad email 422. Inbox OTP + wizard steps Owner only.
20. **REG-OTP-HP** — **LIVE** after DEPLOY-T6U. Hidden `sp_hp` next to email caused false «blocked for security».
21. **REG-OTP-HP2** — **LIVE** after DEPLOY-T2U. Readonly `sp_trap` on live `/store/register`. Empty trap no longer security-blocks. Owner: hard refresh, Send OTP with a new real email (inbox OTP Owner).
