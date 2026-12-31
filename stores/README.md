# Stores

One folder per store. Each folder lists where that store's existing files live and holds new work that belongs to that store only.

| Folder | Store | `store_id` |
|---|---|---|
| [flowers/](flowers/README.md) | Flowers (Makkah Fresh Flowers) | `store-1` |
| [coffee/](coffee/README.md) | Coffee (HiBrew) | `store-coffee` |
| [car/](car/README.md) | Car (Al-Saeedi / Bleco) | `store-bleco` |

## Layout

```
stores/<slug>/
  README.md   map of this store's files
  code/       new frontend code for this store only
  scripts/    new scripts for this store only
  docs/       new docs for this store only
public/images/<slug>/   new public images for this store only
```

`<slug>` is the value from `adminSlugFromStoreId()` in `src/auth/storeTenantSlug.ts`. New merchants get no folder here. Their settings live in the database and their images on hosting ([rule](../.cursor/rules/new-merchant-lean-secure.mdc)).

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
