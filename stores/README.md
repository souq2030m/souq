# Stores

One folder per store. Each folder lists where that store's existing files live and holds new work that belongs to that store only.

| Folder | Store | `store_id` |
|---|---|---|
| [flowers/](flowers/README.md) | Flowers (Makkah Fresh Flowers) | `store-1` |
| [coffee/](coffee/README.md) | Coffee (HiBrew) | `store-coffee` |
| [car/](car/README.md) | Car (Al-Saeedi / Bleco) | `store-bleco` |
| [ahadstore/](ahadstore/README.md) | Ahad Store | `store-ahadstore` |
| [souq-default/](souq-default/README.md) | Souq Default (template store) | `store-souq-default` |

## Layout

```
stores/<slug>/
  README.md   map of this store's files
  code/       new frontend code for this store only
  scripts/    new scripts for this store only
  docs/       new docs for this store only
public/images/<slug>/   new public images for this store only
```

`<slug>` is the value from `adminSlugFromStoreId()` in `src/auth/storeTenantSlug.ts`. Add a folder for a new merchant only when that merchant needs its own files.

## Shared code

Features used by more than one store (dashboard, checkout, shipping, payments, Selia theme, API) stay shared and are separated by `store_id`:

| Path | What |
|---|---|
| [`src/components/store/`](../src/components/store/) | Merchant dashboard |
| [`src/components/master/`](../src/components/master/) | Master admin |
| [`src/themes/souqSelia/`](../src/themes/souqSelia/) | Shared Selia theme |
| [`apps/api/`](../apps/api/) | Laravel API |
| [`public/api/`](../public/api/) | Live PHP API |

Full map: [docs/SOUQ_REPOSITORY_STRUCTURE.md](../docs/SOUQ_REPOSITORY_STRUCTURE.md). Rule: [.cursor/rules/store-folders-lean-code.mdc](../.cursor/rules/store-folders-lean-code.mdc).
