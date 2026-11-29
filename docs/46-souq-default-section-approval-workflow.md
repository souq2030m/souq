# 46 — Souq Default Theme · Section-by-Section Approval Workflow

**Showcase domain:** `https://souq-default.mieraf-ksa.com/` (`store-souq-default`)  
**Cursor rule:** `.cursor/rules/souq-default-section-top2-global-lifetime.mdc`  
**Source docs (do not re-upload):**
- `docs/_incoming/Store_Themes_English_Edited.docx` (+ extracted `.txt`) — **image refs for every section**
- `docs/_incoming/store-themes-doc.txt` (ثيمات المتجر)
- Master prompt: section approval cycle (Top Bar → Nav → Hero → …)

**Rule:** One section at a time. Owner approval **required** before next phase. Deploy only when Owner asks.

### Admin access (template store)

| | Local | Live (central) |
|--|-------|----------------|
| Login | http://localhost:3011/store/login?store=souq-default | https://mieraf-ksa.com/store/login?store=souq-default |
| Dashboard | http://localhost:3011/admin?store=souq-default&tab=dashboard | https://mieraf-ksa.com/admin?store=souq-default&tab=dashboard |
| Themes / Settings / Builder | http://localhost:3011/admin?store=souq-default&tab=themes | https://mieraf-ksa.com/admin?store=souq-default&tab=themes |
| Storefront | http://localhost:3011/?store=souq-default | https://souq-default.mieraf-ksa.com/ |

**Login email (Master-owned):** `default@souq.mieraf-ksa.com`  
Password = registered store login (Master can change email / Active-Inactive). Local demo client also maps this email in `src/auth/api.ts`.

### Skeleton · speed (Owner rule LOCKED)

Har section loading = **same pill/circle skeleton** look (Top Bar dark pills + Navbar tinted bar + white CTA bone — Owner screenshot ref).  
Full page open target **≤ ~2s** (ultra-fast). Component: `SouqFoundationShellSkeleton`. No heavy splash / hang.

### Design pick memory (every section) — Owner rule LOCKED

From Store Themes **image references**: review all options → **select best 2** → implement.

| | Rule |
|--|------|
| **Navbar** | **Ek design shell** · andar **do tarah** (modes). Do alag stacked navbars **nahi**. |
| **Baqi sab** (Top Bar, Slider, …) | **2 alag designs** · **dono show** compare ke liye · baad mein Owner weak **band** · winner rehta |

Then: desktop+mobile → Customize + Page Builder → Owner kill loser → FIX = lifetime. Fully **dynamic** + `store_id` isolated.

### Global (inherits into every section)

Colors · Font family AR/EN · Icons · Buttons — change once in Themes studio / `global-styles`; all sections follow. Persist: Settings + Themes + Page Builder → MySQL publish.

### New stores

Same Souq common pack + globals model via `ProvisionNewStoreService` (not Flora/coffee/car). Showcase is the living template.

### Lifetime fix look

Approved / FIX / DONE section → **do not redesign**. Only Owner unlock or proven live regression.

### Device · speed · browser · i18n · currency (every section)

| Must support | Notes |
|--------------|--------|
| Mobile (all phones) | Dedicated mobile rules; touch-friendly; zero horizontal scroll |
| Tablet | Portrait + landscape |
| Small laptop · large laptop · desktop | Breakpoints clean; boxed/full width |
| Speed | Ultra-lean; no hang; no heavy unused theme preload |
| All major browsers | Chrome / Edge / Firefox / Safari |
| Multi-language | Arabic RTL + English LTR (no mix) |
| Multi-currency | SAR/ر.س default; store-enabled currencies in chrome |
| Look | Pixel-clean alignment all sizes |

Phase 1 Top Bar already: separate desktop/mobile strips, lang switcher, SAR badge, `overflow-x-clip`, sticky, AR/EN.

**Storefront clean:** public page shows **only** the active build section (Top Bar). Option cards / live tester UI removed from storefront — edit in admin Themes + Page Builder. After Top Bar FIX + look testing final → **Mobile Arabic First** polish, then Navbar.

**Mandatory per section (LOCKED):** every approved section ships with **three** surfaces — not storefront alone:
1. **Storefront** preview on `souq-default.mieraf-ksa.com`
2. **Dashboard · Customize Themes** — full settings form (all elements editable)
3. **Page Builder** — same section selectable; canvas live preview + inspector to change every field

**Code shell:** `theme-souq-global-foundation` → `src/themes/souqGlobalFoundation/` (Top Bar only until Phase 2+)  
**Top Bar component:** `src/themes/souqCommon/components/SouqTopBar.tsx` + `topBarConfig.ts`  
**Customize panel:** `SouqTopBarSettingsForm` via `SouqGlobalColorFontsPanel` (Themes tab)  
**Page Builder:** block `top_bar` + `SouqTopBarBuilderInspector`

---

## Status legend

| Status | Meaning |
|--------|---------|
| Pending | Not started |
| In Progress | Coding / local test |
| Ready for Review | Local (or deployed preview) ready — waiting Owner |
| Approved | Owner said OK |
| Deployed | Live on souq-default after Owner deploy ask |

---

## Implementation sequence (checklist)

### Phase 0 — Organize (this doc)

| ID | Item | Status |
|----|------|--------|
| SDT-WF-00 | Requirements organized from Store Themes English Edited | **Ready for Review** |

### Phase 1 — Top Bar (Header 3.4 + Selia Announcement Bar)

| ID | Item | Status |
|----|------|--------|
| SDT-WF-01 | Two design options presented | **Ready for Review** |
| SDT-WF-01a | **Option 1 (selected):** Conversion promo + countdown + utility strip | **Ready for Review** |
| SDT-WF-01b | Option 2: Minimal dark continuous marquee | Available for live compare |
| SDT-WF-01c | Desktop + mobile + AR RTL / EN LTR | **Ready for Review** |
| SDT-WF-01g | Customize Themes — full Top Bar form | **Ready for Review** |
| SDT-WF-01h | Page Builder — Top Bar block + inspector | **Ready for Review** |
| SDT-WF-01d | Local check by Owner | **Pending** Owner |
| SDT-WF-01e | Deploy to souq-default | **Pending** Owner ask |
| SDT-WF-01f | Owner approval → unlock Phase 2 | **Pending** |

**Doc mapping:** Header Settings → Top Bar (hide / important links / social / dark) + Selia Announcement Bar (messages, bg, animation, sticky, close, countdown, mobile).

### Phase 2 — Navigation Bar / Header chrome

| ID | Item | Status |
|----|------|--------|
| SDT-WF-02 | Logo, main nav, sticky, more-categories, cart icon, header colors | **In Progress** (Owner unlocked) |
| SDT-WF-02a | **Top-2 designs:** (1) Classic inline · (2) Centered logo + sidebar | **Ready for Review** |
| SDT-WF-02b | Default = Option 1 Classic inline | **Ready for Review** |
| SDT-WF-02c | Customize Themes — `SouqNavbarSettingsForm` + globals | **Ready for Review** |
| SDT-WF-02d | Page Builder — `header` block + `SouqNavbarBuilderInspector` | **Ready for Review** |
| SDT-WF-02e | Storefront foundation Phase 2 (Top Bar + Navbar only) | **Ready for Review** |
| SDT-WF-02f | Single-input auto bilingual nav labels | **Ready for Review** |
| SDT-WF-02g | Owner local check + FIX | **Pending** Owner |

**Doc:** Header Settings 3.1–3.3, 3.5–3.6

### Phase 3 — Main Slider / Hero

| ID | Item | Status |
|----|------|--------|
| SDT-WF-03 | Present 4–5 hero/slider options → pick strongest | **Pending** |
| SDT-WF-03a | Advanced Slider (image/video), arrows, buttons, merge-header option | **Pending** |

**Doc:** Advanced Slider / Header & Slider Integration

### Phase 4 — Product sections

| ID | Item | Status |
|----|------|--------|
| SDT-WF-04a | Top Products (Grid + Slider Top-2) · Customize + Builder + storefront | **Ready for Owner review** (2026-11-29) |
| SDT-WF-04b | Upcoming Products (Grid + Slider Top-2) · same 3 surfaces | **Ready for Owner review** (2026-11-29) |
| SDT-WF-04c | Advanced Product (Detailed + Highlight/Grid Top-2) · same 3 surfaces | **Ready for Owner review** (2026-11-29) |
| SDT-WF-04d | Product Videos | **Pending** |

### Phase 5 — Remaining storefront sections (document order)

| ID | Item | Status |
|----|------|--------|
| SDT-WF-05 | Featured Categories | **Pending** |
| SDT-WF-06 | Custom Links / Campaign banners | **Pending** |
| SDT-WF-07 | Animated Banners | **Pending** |
| SDT-WF-08 | Image Grid / galleries | **Pending** |
| SDT-WF-09 | Special Offer Countdown | **Pending** |
| SDT-WF-10 | Store Features Pro | **Pending** |
| SDT-WF-11 | Store Statistics Pro | **Pending** |
| SDT-WF-12 | Customer Reviews Pro | **Pending** |
| SDT-WF-13 | Animated Brand Logos | **Pending** |
| SDT-WF-14 | Blog (enhanced) | **Pending** |
| SDT-WF-15 | FAQ | **Pending** |
| SDT-WF-16 | Floating WhatsApp button | **Pending** |
| SDT-WF-17 | Footer (logo, links, colors, contact, social) | **Pending** |
| SDT-WF-18 | Product details / mini card / PDP extras | **Pending** |
| SDT-WF-19 | Category pages + cart page banners | **Pending** |
| SDT-WF-20 | Global settings (General, Colors, Dark Mode, Typography, Background, Product Card globals) | **Pending** (tokens may land early; panels per approval) |

---

## Phase 1 — Top Bar design choice (locked recommendation)

| Option | Look | Strength |
|--------|------|----------|
| **1 — Conversion + Utility (SELECTED)** | Promo row (rotate/fade/slide/typing) + countdown + CTA + dismiss + utility row (phone/email, links, social, SAR, lang, dark) | Matches Header Top Bar **and** Announcement Bar; best for KSA retail conversion |
| **2 — Minimal Marquee** | Single dark ticker + end controls | Cleaner; fewer conversion tools |

Default published setting: `designOption: option-1-conversion-utility`

---

## Local preview (Owner)

```bash
npm run dev:vite
# then open storefront for souq-default, e.g.:
# http://localhost:3011/store/souq-default
```

Phase 2 Navbar unlocked by Owner — Hero / Products still wait for Navbar FIX.

## Deploy (only after Owner ask)

```bash
npm run deploy:fast:central
```

Never touch flowers/coffee/bleco storefronts for this workflow.
