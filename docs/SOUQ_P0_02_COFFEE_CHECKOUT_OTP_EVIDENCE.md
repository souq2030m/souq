# P0-02 — Coffee checkout / OTP evidence

**Date:** 2026-12-18  
**Host:** `https://mieraf-ksa.com/?store=coffee`  
**Store:** `store-coffee` · live `active_theme_id: theme-souq-selia-default` (Selia, not HiBrew theme shell)  
**Tester chat:** `11e51651` (Owner NEXT in this chat) · look/redesign **not** touched  

## Live API probes

| Probe | Result |
|-------|--------|
| `GET /api/health` | 200 · `active_live_mysql` |
| `GET resolve-domain?domain=mieraf-ksa.com` | 200 · `store-coffee` · Selia |
| `GET /api/products?store_id=store-coffee` | 200 · real rows (e.g. H4A, G5) |
| `POST /api/auth/otp/request` empty email | **422** (endpoint alive) |
| `POST /api/storefront/shipping/calculate` city مكة · total 150 | 200 · fee **21.5** · `matched_zone: null` (note) |
| `GET /api/storefront/payments/methods?store_id=store-coffee` | 200 · includes mada / apple_pay (connected list) |
| Local Vite `:3011` | **Down** |

## Browser path (live)

1. Home loads Selia coffee storefront (HiBrew branding copy).  
2. **Add to cart** H4A → bag count **1** · bag dialog · **Proceed to Checkout** OK.  
3. Checkout title: “Secure Real-API Checkout”.  
4. Copy on page: **“mandatory verified sign-in”**.  
5. **Continue as Guest** selected → CTA still **“Sign In to Place Order”** (guest place-order not unlocked).  
6. Fulfillment **Store Pickup** + address fields fill OK.  
7. **Secure Sign In** dialog opens (email + mobile; no password field).  
8. `example.com` treated as temporary/rejected (copy warns temporary emails rejected).  
9. **Create Account** with `hibrew.p002.test@gmail.com` → header profile became **“P0”** · CTA → **“Confirm & Place Verified Order”**.  
10. **No OTP code step was visible** in the dialog before session appeared (Clerk present in page).  
11. **Did not click place order** — avoid creating a live commerce order without Owner ask.

## Findings (open)

| ID | Finding | Severity |
|----|---------|----------|
| F1 | Guest checkout UI offered, but place-order stayed **Sign In required** — **FIXED in code** (guest CTA label + subtitle); live verify after deploy | Was High · code fixed |
| F2 | Full email OTP **code entry** not observed; account create jumped to signed-in “P0” | Medium — needs Owner real inbox OTP confirm |
| F3 | Coffee live theme = **Selia** (P1-02 Owner decision still open; no redesign done) | Docs |
| F4 | Shipping calculate Makkah → fee but `matched_zone: null` | Medium (SPC note) |

## Re-probe 2026-12-18 (agent, no invent OTP)

| Probe | Result |
|-------|--------|
| `GET /api/health` | 200 · `active_live_mysql` · `u393490678_ksa` |
| `POST /api/auth/otp/request` `{}` | **422** · `email and portal are required` (endpoint alive · no fake code) |

## Status

- **PARTIAL evidence logged** — cart → checkout → auth gate proven · F1 guest CTA **code fixed** (live after deploy).  
- **Not DONE:** end-to-end OTP code verify + successful order create.  
- **Blocked:** Owner real inbox (or allow one live test order). Agent will not invent OTP / place live order without ask.
