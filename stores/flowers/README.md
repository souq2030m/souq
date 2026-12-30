# Flowers (Makkah Fresh Flowers)

| | |
|---|---|
| `store_id` | `store-1` |
| URL | https://giftshop-sa.com |

## New work for this store only

| What | Where |
|---|---|
| Frontend code | `stores/flowers/code/` |
| Scripts | `stores/flowers/scripts/` |
| Docs | `stores/flowers/docs/` |
| Public images | `public/images/flowers/` |

Create a subfolder only when it gets its first file. Shared features stay in the shared folders (see [stores/README.md](../README.md)).

## Existing files (kept in place)

| Path | What |
|---|---|
| [`src/themes/meccaGifts/`](../../src/themes/meccaGifts/) | Flagship theme `theme-gifts` |
| [`src/themes/flowersPremium/`](../../src/themes/flowersPremium/) | Older flowers theme pack (`pack.ts` and `sfCustomerSession.ts` are still used by shared code) |
| [`public/images/`](../../public/images/) | Files named `hadaya_*` |
| [`.cursor/rules/flowers-selia-theme-memory.mdc`](../../.cursor/rules/flowers-selia-theme-memory.mdc) | Live theme rule |

### Frontend

- [`src/components/store/visualBuilder/flowersBuilderStoreIsolation.test.ts`](../../src/components/store/visualBuilder/flowersBuilderStoreIsolation.test.ts)
- [`src/data/hadayaMeccaData.ts`](../../src/data/hadayaMeccaData.ts)

### Backend

- [`apps/api/database/seeders/makkah_products.php`](../../apps/api/database/seeders/makkah_products.php)

### Scripts

- [`apps/api/scripts/backfill_store1_subtitles_from_excel.php`](../../apps/api/scripts/backfill_store1_subtitles_from_excel.php)
- [`apps/api/scripts/fix-flowers-login-user.php`](../../apps/api/scripts/fix-flowers-login-user.php)
- [`apps/api/scripts/import_giftsflower_pack_store1.php`](../../apps/api/scripts/import_giftsflower_pack_store1.php)
- [`apps/api/scripts/sync_giftsflower_excel_details_store1.php`](../../apps/api/scripts/sync_giftsflower_excel_details_store1.php)
- [`scripts/_fix-flowers-hero-jpg-abs.mjs`](../../scripts/_fix-flowers-hero-jpg-abs.mjs)
- [`scripts/_flowers-only-bouquet-catalog.mjs`](../../scripts/_flowers-only-bouquet-catalog.mjs)
- [`scripts/_hot-fix-flowers-webroot.mjs`](../../scripts/_hot-fix-flowers-webroot.mjs)
- [`scripts/_patch-flowers-customer-reviews.mjs`](../../scripts/_patch-flowers-customer-reviews.mjs)
- [`scripts/_patch-flowers-full-makkah-content.mjs`](../../scripts/_patch-flowers-full-makkah-content.mjs)
- [`scripts/_patch-flowers-selia-hero-ai.mjs`](../../scripts/_patch-flowers-selia-hero-ai.mjs)
- [`scripts/_patch-flowers-trust-arch-images.mjs`](../../scripts/_patch-flowers-trust-arch-images.mjs)
- [`scripts/_probe-flowers-mysql.mjs`](../../scripts/_probe-flowers-mysql.mjs)
- [`scripts/_seed-flowers-bouquet-products.mjs`](../../scripts/_seed-flowers-bouquet-products.mjs)
- [`scripts/_seed-flowers-bouquets-db.mjs`](../../scripts/_seed-flowers-bouquets-db.mjs)
- [`scripts/_seed-flowers-catalog-18.mjs`](../../scripts/_seed-flowers-catalog-18.mjs)
- [`scripts/backup-flowers-old-ftp.js`](../../scripts/backup-flowers-old-ftp.js)
- [`scripts/verify-flowers-central-migration.js`](../../scripts/verify-flowers-central-migration.js)

### Docs

- [`docs/20-flowers-premium-theme.md`](../../docs/20-flowers-premium-theme.md)
- [`docs/33-flowers-to-central-hostinger-migration.md`](../../docs/33-flowers-to-central-hostinger-migration.md)
