# P1-04 — Dual-path audit: Laravel vs `public/api` (shipping / payments / orders)

**Date:** 2026-12-18 · **Code change:** Laravel zone fallback removed (parity with commerce)

## Live path (Hostinger truth)

| Layer | Path |
|-------|------|
| Entry | `public/api/router.php` |
| Commerce dispatch | `souq_commerce_dispatch()` → **`public/api/commerce.php`** |
| Laravel | `apps/api` controllers exist for same URIs — used when Laravel front controller is hit (local / alternate deploy) |

**Rule:** Any shipping/pay/orders fix must land in **both** `commerce.php` (+ dual helpers) **and** Laravel controllers, or live Hostinger will drift.

## Route map (same URI, two implementations)

| URI | Laravel | `public/api` |
|-----|---------|--------------|
| `POST /storefront/shipping/calculate` | `ShippingController@calculate` | `commerce.php` ~L4825 |
| `POST /shipping/calculate` | same | same |
| `GET /shipping-methods` | `ShippingMethodController` | `commerce.php` |
| `GET /storefront/payments/methods` | `PaymentGatewayController@storefrontMethods` | `commerce.php` ~L4218 (`methods` key, connected only) |
| `POST /storefront/orders` | `OrderController@storefrontStore` | `commerce.php` ~L2068 |
| `GET/POST /orders` (admin) | `OrderController` | `commerce.php` |

## Drift findings

| ID | Issue | Status |
|----|-------|--------|
| **D1** | Laravel `calculate` used `?? $zones->first()` when city unmatched → wrong `matched_zone` | **FIXED** 2026-12-18 — match-only (commerce already null) |
| **D2** | Laravel calculate supports `product_ids` / `product_shipping` / fulfillment hint; commerce has coffee `own_delivery` distance band special-case | Open — document; unify only when Owner unlocks |
| **D3** | Payments response shape: commerce uses top-level `methods[]`; clients must not assume `data[]` only | Note for UI |
| **D4** | Media / AI / growth extras often only in `live_extensions*.php` (not Laravel) — out of this slice | Separate |

## Live probe (2026-12-18)

| Host | `shipping-methods` store-1 | calc Makkah store-1 | calc Makkah store-coffee |
|------|----------------------------|---------------------|--------------------------|
| giftshop-sa.com | n=5 | fee **25** · zone Makkah Al-Shawqiyyah… | fee **35** · Makkah Coffee Machines |
| mieraf-ksa.com | n=5 | fee **25** · same zone name | fee **35** · same |

Both hosts hit dual-path PHP against shared DB name (see P1-01). Zone matching **works** on live commerce path.

## Do next (not this task)

- Keep D2 product-shipping parity when touching calculate again  
- When changing fees/zones: patch **commerce + Laravel** together + re-probe Makkah calculate  
- Deploy Laravel fix only when Owner asks (live currently served by commerce.php)
