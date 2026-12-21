# Souq SaaS — Execution Log

**Playbook:** Autonomous Master Playbook v2  
**Path rule:** `docs/SOUQ_CHAT_HANDOFF_PATH_RULE.md` · chat history ≠ source of truth  
**Chats map:** `docs/SOUQ_ACTIVE_CHATS_COORDINATION.md`

---

## LIVE NEXT (update every status change)

| Field | Value |
|-------|--------|
| **NOW** | APPEARANCE-COLOR-INSTANT live both hosts after Owner deploy: `storeChrome-CWvlEGgk.js`. Coffee `#0571ff` persist then restore `#e2e8f0`. `deploy:fast` shipped the current UI tree. Merchant OTP click QA baqi. PE-HIDE-SOCIAL-CREATE local row stays with that chat. |
| **Branch tip** | `fix/product-discount-types` @ **`5987a0e`** pushed `souq` · `main` abhi `e135ba3` |
| **PRIMARY chat** | Owner “NEXT” chat · LOG is truth |
| **Other chats** | Do not re-code same P0 id · done kaam mat chhedo |
| **Do NOT** | Parallel same task · `git add .` · locked look · Gitleaks/ultra-fast reopen · deploy bina ask · koi AI done kaam touch bina Owner ijazat |

---

## Session 2026-12-21

### Completed

| Task ID | Action | Branch / commit |
|---------|--------|-----------------|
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
