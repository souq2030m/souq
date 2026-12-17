# Souq SaaS — API / Provider Integration Matrix

**Updated:** 2026-12-18 · Phase 0 (read-only)  
**Secret policy:** Variable **NAMES** only — never values. User adds secrets via Hostinger/API `.env`, not chat.

| Provider / product | Purpose / modules | Status | Account / verification | Scopes / keys (names) | Callbacks / webhooks | Sandbox | SA / notes | Next action |
|--------------------|-------------------|--------|------------------------|-----------------------|----------------------|---------|------------|-------------|
| **Clerk** Email OTP | Master + Store admin login | Implemented · connected (env-dependent) | Clerk app ownership | `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` / `VITE_CLERK_PUBLISHABLE_KEY` | N/A (API verify) | Test keys OK | — | Keep secret server-side; verify exchange 200 |
| **Google OAuth** (Site Kit) | GA4, GSC, GTM, PageSpeed, optional Ads | Partial · connect UI | Google Cloud project + Test users | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_PAGESPEED_API_KEY`, `GOOGLE_ADS_*` | `…/api/google/callback` + SPA origins | OAuth Testing mode | Consent unverified warning expected | Complete connect E2E per store; no Instant Connected |
| **Gemini** | Text/image AI, Growth/Advisor media | Implemented · key-gated | Google AI Studio | `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `GEMINI_TEXT_MODEL`, `GEMINI_VIDEO_*` | N/A | Paid quotas | Region/pricing verify | Health check; video off until enabled |
| **OpenAI** | Separate AI mgmt | Implemented · key-gated | OpenAI org | `OPENAI_API_KEY`, models | N/A | — | — | Do not fake Connected |
| **Meta WhatsApp Cloud** | WA notifications / support | Partial | Meta Business + phone | `META_WHATSAPP_TOKEN`, `PHONE_NUMBER_ID`, `VERIFY_TOKEN` | WA webhook verify | Test numbers | Template/opt-in rules | Prefer per-store settings over platform fallback |
| **Meta Graph** IG/FB publish | Social Hub | Partial · locked UI | Meta App Review for publish | `META_APP_ID`, `META_APP_SECRET`, `META_GRAPH_VERSION`, `META_OAUTH_REDIRECT_URI` + per-store Page tokens in DB | `https://mieraf-ksa.com/api/meta/callback` | Limited | App review | Real Graph test before Connected |
| **TikTok** Open API | Social publish OAuth | Partial | TikTok developers app | `TIKTOK_CLIENT_KEY`, `TIKTOK_APP_ID`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI` | `https://mieraf-ksa.com/api/tiktok/callback` | App review often required | Eligibility | E2E OAuth; never expose secret to SPA |
| **Snapchat** | Social publish | Partial / often Not available | Snap Kit | (store tokens / env as coded) | Per implementation | — | — | Never fake Published |
| **Moyasar** | Cards / Mada / Apple Pay | Implemented service | Moyasar merchant | Per-store gateway secrets in DB (not listed here) | Payment webhooks | Sandbox keys | KSA | Server-side signature; never paid-on-redirect |
| **Tabby** | BNPL | Implemented service | Tabby merchant | Per-store | Webhooks | Sandbox | KSA | Same as above |
| **SMSA** courier | Shipping labels/track | Implemented service | SMSA account | Per-store courier credentials | — | — | KSA | Connected only after real test |
| **Aramex / SPL** | Method courier_code refs | Partial | Carrier accounts | Per-store | — | — | — | Do not invent tracking |
| **Unifonic / Taqnyat** | SMS | Configured | Provider accounts | `UNIFONIC_*`, `TAQNYAT_*`, `SMS_*` | — | — | KSA | Per-store Notification Settings |
| **Hostinger SMTP / Resend / Brevo** | OTP / mail | Configured | Mailbox | `MAIL_*` | — | log mailer local | — | Never paste passwords in chat |
| **Canva Connect** | Master canva-real tab | Partial | Canva developer app | `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET`, `CANVA_REDIRECT_URI` | Master SPA redirect | — | — | Master-only testing |
| **Cloudflare R2 / AWS S3** | Media | Partial / dual PHP | Bucket ownership | `AWS_*` (if used) | — | — | — | Versioned URLs per store |
| **Hostinger Cloud API** | Domains / provision | Implemented helpers | Hostinger | (server env — names in souq config) | — | — | Dual accounts flowers vs central historically | Confirm current DB topology |
| **Retell / telephony** | Calling agents | Missing / blocked | Provider + SA numbers | TBD | — | — | Regulatory | Do not build fake dialer |
| **Microsoft Clarity** | Heatmaps | Not verified in code this pass | Clarity project | Project ID per store | Script only | — | Consent | Audit before claiming |
| **LinkedIn** | Social | Not in primary services.php | LinkedIn app | TBD | — | App review | — | Only if product requires |
| **ZATCA** | E-invoicing | Partial / future | Fatoora | TBD | — | Sandbox | SA mandatory path later | Do not fake stamps |

### Credential handoff (consolidated — only when tasks block)

Do **not** paste secrets in chat. Prefer Hostinger `.env` / secret manager.

**Highest likely blockers for next commerce/AI tasks:**

1. Confirm live `GEMINI_API_KEY` / `OPENAI_API_KEY` presence (names only) for AI media 500 diagnosis.  
2. Per-store Moyasar/Tabby if payment E2E requested.  
3. Meta App Review permissions if IG publish claimed Connected.  
4. TikTok client key/secret if OAuth E2E requested.

Exact dashboard links and redirect URLs will be attached to the specific blocked task ID when reached.
