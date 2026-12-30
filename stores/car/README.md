# Car (Al-Saeedi / Bleco)

| | |
|---|---|
| `store_id` | `store-bleco` |
| URL | https://mieraf-ksa.com/bleco |

## New work for this store only

| What | Where |
|---|---|
| Frontend code | `stores/car/code/` |
| Scripts | `stores/car/scripts/` |
| Docs | `stores/car/docs/` |
| Public images | `public/images/car/` |

Create a subfolder only when it gets its first file. Shared features stay in the shared folders (see [stores/README.md](../README.md)).

## Existing files (kept in place)

| Path | What |
|---|---|
| [`src/themes/saudiaTransport/`](../../src/themes/saudiaTransport/) | Flagship theme `theme-transport` |
| [`public/images/car-brands/`](../../public/images/car-brands/) | Brand images |
| [`public/images/seat-covers/`](../../public/images/seat-covers/) | Seat cover images |
| [`public/images/floor-mats/`](../../public/images/floor-mats/) | Floor mat images |
| [`.cursor/rules/bleco-temp-path-until-domain.mdc`](../../.cursor/rules/bleco-temp-path-until-domain.mdc) | Public path rule |

### Frontend

- [`src/data/blecoStoreData.ts`](../../src/data/blecoStoreData.ts)
- [`src/themes/souqSelia/carStorePreset.ts`](../../src/themes/souqSelia/carStorePreset.ts)

### Backend

- [`apps/api/database/seeders/bleco_products.php`](../../apps/api/database/seeders/bleco_products.php)

### Docs

- [`docs/32-alsaeedi-vip-execution.md`](../../docs/32-alsaeedi-vip-execution.md)
