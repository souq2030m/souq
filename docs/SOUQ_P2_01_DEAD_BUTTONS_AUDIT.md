# P2-01 — Dead / non-working buttons audit

**Date:** 2026-12-18 · **Method:** code inventory (no locked-look redesign)  
**Scope:** Store admin + known storefront chrome · Owner Dec 13 request (R-06)

## Legend

| Tag | Meaning |
|-----|---------|
| **SOON** | Intentional Coming Soon — disabled / toast / placeholder |
| **REAL** | Wired to API / nav / real action |
| **RISK** | Looks clickable but weak / toast-only / provider-blocked |
| **OWNER** | Needs Owner unlock before wire |

## A) Sidebar — intentional SOON (`storeTabVisibility.ts`)

| Tab ID | UI | Status |
|--------|-----|--------|
| `hosting` | Disabled sidebar | **SOON** |
| `mobile-app` | Disabled sidebar | **SOON** |
| `email` / `sms` / `live-chat` / `in-app-notifications` | Comm channels SOON | **SOON** |
| `ai-conversations` | SOON set | **SOON** |
| WhatsApp / AI Media / Canva / commerce-tools / notifications | Unlocked in comments | **REAL** (when feature flags allow) |

`StoreSidebar`: `comingSoon` → `disabled` + no submenu open — correct (not a silent dead click).

## B) Product editor

| Control | Behavior | Tag |
|---------|----------|-----|
| AI image from prompt | toast info + `cursor-not-allowed` | **SOON** / **RISK** (visible tile) |
| Upload / Media picker / set main | wired | **REAL** |

## C) AI / Media / Social

| Control | Behavior | Tag |
|---------|----------|-----|
| AI Tools hub packages Video/Voice | “Coming Soon” badge / copy | **SOON** |
| Media Library Canva advance features | Coming Soon modal | **SOON** |
| Social TikTok/Snap/IG/FB | Live when connected; others not_available | **REAL** / **SOON** per platform |
| Product social YouTube / X | Explicit “not wired” copy | **SOON** |

## D) Payments storefront

| Control | Behavior | Tag |
|---------|----------|-----|
| Unconnected gateways | Coming Soon label in selector | **SOON** (zero Instant Connected) |

## E) Native `alert` / `confirm` (policy lean-speed)

Still present (prefer GlobalModal later — not this unlock):

- `StoreGrowthAdvisor`, `GoogleConnectModal`, `StoreBrandsView`, `StorePayments` — `window.confirm`

Tag: **RISK** (works, but native dialog ≠ Holst modal).

## F) Not in this pass

- Full Master tab matrix click-through (needs login)  
- Theme storefront Customize CTAs (merchant-only; locked look)  
- Uncommitted WIP surfaces (KYC / Social AI / Email agent) — separate branches  

## Recommended Owner next (pick one)

1. Unlock one SOON tab (e.g. `email` or `hosting`) when API ready  
2. Soften ProductEditDrawer AI prompt tile (hide until AI media gate)  
3. Replace `window.confirm` with GlobalModal on high-traffic deletes  

**No code UI redesign in this audit** — inventory only.
