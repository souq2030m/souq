# 47 — Souq Default · AI Agent Handoff · NEXT PATH (CLOUD INTEGRITY)

**Audience:** Har naya Cursor / AI agent / dusri chat / cloud agent  
**Law:** Chat history transfer **nahi** hoti. Yeh file + `.cursor/rules/` + `AGENTS.md` = source of truth.  
**Owner:** Fahad · Showcase: `store-souq-default` · `https://souq-default.mieraf-ksa.com/`

> Agar yeh file padhi — **pehle** next step karo; purani chats se “assume” mat karo.

---

## 0) 60-second boot (naya agent) — LOCKED

**Owner law:** Nayi chat = **pehle** saari rules + AGENTS + yeh file. Purani chat se assume **mat** karo. Code/redesign/deploy **banned** jab tak boot na ho.

1. **`AGENTS.md`** (§0 — pehle saari rules padho)  
2. **All** `.cursor/rules/*.mdc` — especially `new-chat-read-rules-first` + `souq-default-section-top2-global-lifetime` + owner/zero-mock/no-deploy/no-language-mix locks  
3. **This file** (`docs/47`) — **LIVE NEXT** row  
4. Workflow detail: `docs/46-souq-default-section-approval-workflow.md`  
5. Themes doc (do not re-ask upload): `docs/_incoming/Store_Themes_English_Edited.docx` + `.txt`  
6. Deploy / push **sirf** Owner bole (`no-deploy-without-ask` · `owner-fahad-deploy-push-verify`)  
7. Locked packs mat chhoo (`owner-fahad-locked-done-surfaces` · flowers/coffee/bleco · locked Top Bar look)

**Owner paste:** `Read AGENTS.md + all .cursor/rules + docs/47 first. Do not rebuild. Deploy only if I ask.`

---

## 1) LIVE NEXT (update this cell every turn)

| Field | Value |
|-------|--------|
| **NOW** | Phase 4 **Product Sections** — Top · Upcoming · Advanced (Owner unlock 2026-11-29) |
| **Status** | **Ready for Owner review (local):** Top-2 designs each · storefront + Customize + Page Builder · catalog API/`store_id` · zero mock · AR + mobile |
| **NEXT (Owner order)** | 1) Local review product sections (AR/EN · mobile/desktop) · 2) Band weaker per section · keep winner → FIX · 3) Deploy only if Owner asks |
| **Skeleton / speed** | Sirf **ek** Suspense skeleton · below-fold lazy-mount · **≤ ~1s** · mobile TopBar/Nav overlap FIX (promo 1-row · nav not dual-sticky) |
| **Do NOT** | Redesign locked Top Bar · Stack two Navbars · Twin EN+AR · Unsplash · Fake commerce / invent bestsellers · Heavy splash · Deploy without ask |
| **Deploy** | **DONE 2026-11-29** — `deploy:fast:central` (foundation force + domain routing fix) · live `souq-default.mieraf-ksa.com` |
| **GitHub push** | Owner only · remote **`souq`** → `git push souq main` |

---

## 2) Admin / links (integrity)

| | URL |
|--|-----|
| Login email | `default@souq.mieraf-ksa.com` (Master-owned) |
| Local login | http://localhost:3011/store/login?store=souq-default |
| Local dashboard | http://localhost:3011/admin?store=souq-default&tab=dashboard |
| Local Themes + Builder | http://localhost:3011/admin?store=souq-default&tab=themes |
| Local storefront | http://localhost:3011/?store=souq-default |
| Live storefront | https://souq-default.mieraf-ksa.com/ |
| Live admin | https://mieraf-ksa.com/admin?store=souq-default&tab=dashboard |
| Resolve-domain | `GET https://mieraf-ksa.com/api/storefront/resolve-domain?domain=souq-default.mieraf-ksa.com` → `store-souq-default` · `theme-souq-global-foundation` |
| Health (central) | `GET https://mieraf-ksa.com/api/health` → `active_live_mysql` |

---

## 3) Architecture map (code)

| Piece | Path |
|-------|------|
| Storefront shell | `src/themes/souqGlobalFoundation/` — Top Bar → Navbar → Slider → Cats → **Products** |
| Product sections | `SouqProductRail.tsx` + `SouqAdvancedProducts.tsx` · config `souqProductSectionsConfig.ts` |
| Customize Themes | `SouqGlobalColorFontsPanel` + Top/Upcoming/Advanced product tabs |
| Page Builder | blocks `top_products` + `upcoming_products` + `advanced_products` · `buildSouqFoundationPhase6Blocks` |
| Registry (no Mecca preload) | `src/themes/registry.ts` — souq-default → foundation only |
| Placeholders (optimized SVG) | `public/images/souq-placeholder-*.svg` |
| New store inherit | `ProvisionNewStoreService` + `SouqCommonSettingsDefaults` (common pack; showcase is living template) |
| Theme switch no dataloss | `StoreThemeController` archives `by_theme` only · products/orders/customers stay |

---

## 4) Owner workflow locks (never weaken)

1. **One section at a time** — approval mandatory  
2. Doc **image refs** → **best 2 designs** → strongest implement  
3. **Three surfaces:** Storefront + Customize Themes + Page Builder (every element editable)  
4. **Fully dynamic** · `store_id` isolated · zero mock  
5. **Global:** colors · fonts · icons · buttons → all sections inherit · persist MySQL  
6. **Devices:** mobile / tablet / small+large laptop / desktop · speed · Chrome/Edge/Firefox/Safari · AR+EN · multi-currency  
7. **Storefront clean:** only current build section (no live-tester / option cards on public page)  
8. Approved = **LIFETIME FIX LOOK**  
9. **New stores** get same Souq pack / globals model (not Flora/coffee/car)  
10. **Optimize:** lean LOC · kam files · optimized images · **theme switch = NO DATA LOSS**  
11. **Zero dummy:** Top Bar defaults empty until merchant saves · no fake countdown/SOUQ15/#hash links · Widgets = real tools for later sections (Phase 1 hide clutter)  
12. **Top Bar ×2** fully dynamic (icons/fonts/colors/bg) · preview no-overlap mobile→desktop  
13. **System pages** (Shop…Policies): souq-default builder = foundation preview · **no Flowers data** · dashboard/`store_id` dynamic  
14. Status end: Roman Urdu **Ho gaya** / **Baqi**
15. **Merchant text = single input** (EN ya AR type) → auto sibling via `autoBilingualPair` · rule: `.cursor/rules/souq-default-single-input-auto-bilingual.mdc` · twin EN+AR boxes banned on Customize/Builder

---

## 5) Cloud / integrity checklist (har meaningful turn)

| Check | Action |
|-------|--------|
| Rules loaded | `.cursor/rules/souq-default-section-top2-global-lifetime.mdc` + `souq-default-single-input-auto-bilingual.mdc` + locks above |
| Docs aligned | Update **§1 LIVE NEXT** in this file when status changes |
| Live probe | health MySQL · resolve-domain · storefront (when claiming Ho gaya) |
| Secrets | No keys in commits/toasts · Gitleaks mindset |
| Deploy gate | Owner ask only · prefer `deploy:fast:central` · never full FTP unless asked |
| Isolation | Never touch flowers/coffee/bleco locked UI |
| Speed | No speculative MeccaGifts preload on souq-default · skeleton not heavy dashboard |

---

## 6) Phase checklist (short)

| Phase | Section | Status |
|-------|---------|--------|
| 1 | Top Bar | **LOCKED LOOK** (Owner FIX) — do not restyle |
| 2 | Navbar / Header | Built — Owner review when asked |
| 3 | Hero / Slider | Built — Owner review when asked (Top-2) |
| 4 | Top / Upcoming / Advanced products | **Ready for Owner review** (Top-2 each · Phase 6 blocks) |
| 5 | Featured Categories | Built — keep until Owner kill weaker |
| 6 | Banners / blog / reviews / footer… | Pending |

Full tracker: `docs/46`.

---

## 7) What was already fixed this arc (do not redo blindly)

- Hang fix: registry no longer default-preloads MeccaGifts for souq-default  
- Storefront stripped to Top Bar only  
- Customize + Page Builder Top Bar wired  
- Global colors/fonts/icons/buttons memory + admin links  
- Multi-currency cycle + multi-language on Top Bar  
- Device/browser/speed QA gate documented  

**Done this arc (extra):** `SouqTopBarSkeleton` Suspense fallback · lazy foundation (eager caused hang) · Vite restart · Phase-1 `forceVisible` + clear dismiss (blank page fix)  
**Open:** Mobile Arabic First after Owner look OK on Top Bar  

### Hang / blank page (known fix)

| Symptom | Cause | Fix |
|---------|--------|-----|
| Browser endless loading / white | Vite dead (`ECONNREFUSED 3011`) | `npm run dev:vite` |
| White page after load, no Top Bar | `localStorage souq_topbar_dismissed_*` | Phase-1 `forceVisible` + `restoreDismissedTopBarForStore` on mount |

---

## 8) Say this to a new agent (Owner one-liner)

```
Read AGENTS.md + docs/47-souq-default-ai-agent-handoff-next.md + .cursor/rules/souq-default-section-top2-global-lifetime.mdc.
Continue ONLY the NEXT row. Do not rebuild. Deploy only if I ask.
```
