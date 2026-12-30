# Coffee (HiBrew)

| | |
|---|---|
| `store_id` | `store-coffee` |
| URL | https://mieraf-ksa.com |

## New work for this store only

| What | Where |
|---|---|
| Frontend code | `stores/coffee/code/` |
| Scripts | `stores/coffee/scripts/` |
| Docs | `stores/coffee/docs/` |
| Public images | `public/images/coffee/` |

Create a subfolder only when it gets its first file. Shared features stay in the shared folders (see [stores/README.md](../README.md)).

## Existing files (kept in place)

| Path | What |
|---|---|
| [`src/themes/coffeeRoasters/`](../../src/themes/coffeeRoasters/) | Flagship theme `theme-coffee` (look locked) |
| [`src/components/store/themeSettings/coffee/`](../../src/components/store/themeSettings/coffee/) | Theme settings forms |
| [`src/components/store/visualBuilder/`](../../src/components/store/visualBuilder/) | Page builder files named `coffee*` / `Coffee*` |
| [`public/images/coffee-brands/`](../../public/images/coffee-brands/) | Brand images |
| [`public/images/`](../../public/images/) | Files named `coffee_*` / `hibrew_*` |
| [`designs/Coffee_Theme_Settings_UIUX/`](../../designs/Coffee_Theme_Settings_UIUX/) | Design references |
| [`docs/reference/coffee-widget-ui/`](../../docs/reference/coffee-widget-ui/) | Widget references |
| [`.cursor/rules/coffee-frontend-ui-lock.mdc`](../../.cursor/rules/coffee-frontend-ui-lock.mdc) | Look lock |

### Frontend

- [`src/components/store/CoffeeLearnMoreProductSection.tsx`](../../src/components/store/CoffeeLearnMoreProductSection.tsx)
- [`src/components/store/themeCustomizer/coffeeChromeLanguage.test.ts`](../../src/components/store/themeCustomizer/coffeeChromeLanguage.test.ts)
- [`src/components/store/themeCustomizer/coffeeCustomizerCatalog.ts`](../../src/components/store/themeCustomizer/coffeeCustomizerCatalog.ts)
- [`src/data/coffeeStoreData.ts`](../../src/data/coffeeStoreData.ts)
- [`src/themes/settings/coffeeModularSettings.ts`](../../src/themes/settings/coffeeModularSettings.ts)
- [`src/themes/settings/coffeeStoreIsolation.test.ts`](../../src/themes/settings/coffeeStoreIsolation.test.ts)
- [`src/themes/settings/coffeeStoreIsolation.ts`](../../src/themes/settings/coffeeStoreIsolation.ts)
- [`src/themes/settings/coffeeThemeDefaults.ts`](../../src/themes/settings/coffeeThemeDefaults.ts)
- [`src/themes/souqSelia/coffeeStorePreset.ts`](../../src/themes/souqSelia/coffeeStorePreset.ts)
- [`src/utils/coffeeLearnMoreFields.test.ts`](../../src/utils/coffeeLearnMoreFields.test.ts)
- [`src/utils/coffeeLearnMoreFields.ts`](../../src/utils/coffeeLearnMoreFields.ts)

### Backend

- [`apps/api/app/Support/CoffeeGroupedProducts.php`](../../apps/api/app/Support/CoffeeGroupedProducts.php)
- [`apps/api/database/migrations/2026_11_06_140000_bind_coffee_domain_mieraf.php`](../../apps/api/database/migrations/2026_11_06_140000_bind_coffee_domain_mieraf.php)
- [`apps/api/database/migrations/2026_11_06_150000_coffee_email_and_central_host.php`](../../apps/api/database/migrations/2026_11_06_150000_coffee_email_and_central_host.php)
- [`apps/api/database/seeders/coffee_products.php`](../../apps/api/database/seeders/coffee_products.php)

### Scripts

- [`apps/api/scripts/_tmp_sync_coffee_shipping_store_data.php`](../../apps/api/scripts/_tmp_sync_coffee_shipping_store_data.php)
- [`apps/api/scripts/patch-coffee-almari-black-gold.php`](../../apps/api/scripts/patch-coffee-almari-black-gold.php)
- [`apps/api/scripts/patch-coffee-image-banners-najdi.php`](../../apps/api/scripts/patch-coffee-image-banners-najdi.php)
- [`apps/api/scripts/patch-coffee-ksa-major-cities-zones.php`](../../apps/api/scripts/patch-coffee-ksa-major-cities-zones.php)
- [`apps/api/scripts/patch-coffee-shipping-distance-10-20.php`](../../apps/api/scripts/patch-coffee-shipping-distance-10-20.php)
- [`apps/api/scripts/patch-coffee-shipping-free-thresholds.php`](../../apps/api/scripts/patch-coffee-shipping-free-thresholds.php)
- [`apps/api/scripts/patch-coffee-theme-almari-fsb.php`](../../apps/api/scripts/patch-coffee-theme-almari-fsb.php)
- [`apps/api/scripts/seed-coffee-bank-alrajhi.php`](../../apps/api/scripts/seed-coffee-bank-alrajhi.php)
- [`apps/api/scripts/seed-coffee-ksa-almari-5.php`](../../apps/api/scripts/seed-coffee-ksa-almari-5.php)
- [`apps/api/scripts/seed-coffee-makkah-shipping.php`](../../apps/api/scripts/seed-coffee-makkah-shipping.php)
- [`apps/api/scripts/seed-coffee-yvdusf-purchase-fields.php`](../../apps/api/scripts/seed-coffee-yvdusf-purchase-fields.php)
- [`apps/api/scripts/seed-hibrew-group-all-custom-fields.php`](../../apps/api/scripts/seed-hibrew-group-all-custom-fields.php)
- [`apps/api/scripts/sync-coffee-categories-to-catalog.php`](../../apps/api/scripts/sync-coffee-categories-to-catalog.php)
- [`apps/api/scripts/test-hibrew-grouped-products.php`](../../apps/api/scripts/test-hibrew-grouped-products.php)
- [`apps/api/scripts/unlock-coffee-ai-suite-force.php`](../../apps/api/scripts/unlock-coffee-ai-suite-force.php)
- [`apps/api/scripts/unlock-coffee-ai-suite.php`](../../apps/api/scripts/unlock-coffee-ai-suite.php)
- [`scripts/_patch-coffee-selia-theme.ts`](../../scripts/_patch-coffee-selia-theme.ts)
- [`scripts/_seed-coffee-full-catalog.mjs`](../../scripts/_seed-coffee-full-catalog.mjs)
- [`scripts/build-coffee-wallpapers.mjs`](../../scripts/build-coffee-wallpapers.mjs)
- [`scripts/cutout-ksa-almari-png.mjs`](../../scripts/cutout-ksa-almari-png.mjs)
- [`scripts/fill-coffee-product-fields.mjs`](../../scripts/fill-coffee-product-fields.mjs)
- [`scripts/fill-villa-almari-custom-fields.mjs`](../../scripts/fill-villa-almari-custom-fields.mjs)
- [`scripts/seed-hibrew-group-all-custom-fields.mjs`](../../scripts/seed-hibrew-group-all-custom-fields.mjs)

### Docs

- [`docs/30-coffee-store-theme-settings-execution.md`](../../docs/30-coffee-store-theme-settings-execution.md)
- [`docs/32-coffee-theme-docs-page-builder-execution.md`](../../docs/32-coffee-theme-docs-page-builder-execution.md)
- [`docs/33-coffee-doc-full-recheck-execution.md`](../../docs/33-coffee-doc-full-recheck-execution.md)
- [`docs/34-coffee-20-elements-widget-parity.md`](../../docs/34-coffee-20-elements-widget-parity.md)
- [`docs/SOUQ_P0_02_COFFEE_CHECKOUT_OTP_EVIDENCE.md`](../../docs/SOUQ_P0_02_COFFEE_CHECKOUT_OTP_EVIDENCE.md)
- [`docs/_incoming/coffee-theme-doc-1.txt`](../../docs/_incoming/coffee-theme-doc-1.txt)
- [`docs/coffee-store-theme-raw.txt`](../../docs/coffee-store-theme-raw.txt)
