# Souq Default (template store)

| | |
|---|---|
| `store_id` | `store-souq-default` |
| URL | https://mieraf-ksa.com/admin?store=souq-default |

## New work for this store only

| What | Where |
|---|---|
| Frontend code | `stores/souq-default/code/` |
| Scripts | `stores/souq-default/scripts/` |
| Docs | `stores/souq-default/docs/` |
| Public images | `public/images/souq-default/` |

Create a subfolder only when it gets its first file. Shared features stay in the shared folders (see [stores/README.md](../README.md)).

## Existing files (kept in place)

| Path | What |
|---|---|
| [`scripts/hostinger-souq-default-bridge/`](../../scripts/hostinger-souq-default-bridge/) | Hostinger bridge files |
| [`.cursor/rules/souq-default-template-theme-lock.mdc`](../../.cursor/rules/souq-default-template-theme-lock.mdc) | Template store rule |

### Scripts

- [`apps/api/scripts/ensure-souq-default-store.php`](../../apps/api/scripts/ensure-souq-default-store.php)
- [`scripts/_fix-souq-default-product-media.mjs`](../../scripts/_fix-souq-default-product-media.mjs)
- [`scripts/_fix-souq-default-theme.mjs`](../../scripts/_fix-souq-default-theme.mjs)
- [`scripts/_seed-souq-default-retail.mjs`](../../scripts/_seed-souq-default-retail.mjs)
- [`scripts/apply-sdt04-souq-default.mjs`](../../scripts/apply-sdt04-souq-default.mjs)
- [`scripts/apply-sdt08-souq-default.mjs`](../../scripts/apply-sdt08-souq-default.mjs)
- [`scripts/deploy-souq-default-selia-docroot.mjs`](../../scripts/deploy-souq-default-selia-docroot.mjs)
- [`scripts/ensure-souq-default-subdomain-ftp.js`](../../scripts/ensure-souq-default-subdomain-ftp.js)
- [`scripts/reset-souq-default-builder.mjs`](../../scripts/reset-souq-default-builder.mjs)
- [`scripts/smoke-predeploy-souq-default.mjs`](../../scripts/smoke-predeploy-souq-default.mjs)

### Docs

- [`docs/41-souq-default-template-theme-execution.md`](../../docs/41-souq-default-template-theme-execution.md)
- [`docs/46-souq-default-section-approval-workflow.md`](../../docs/46-souq-default-section-approval-workflow.md)
- [`docs/47-souq-default-ai-agent-handoff-next.md`](../../docs/47-souq-default-ai-agent-handoff-next.md)
