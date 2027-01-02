# Souq Theme Pack Format (THEME-PACK-01)

A theme pack is a ZIP of design data. One shared Souq engine renders every pack, supplies products, cart, checkout and payments, and builds the merchant customizer from the pack. Packs contain no JavaScript, HTML, CSS, PHP or database.

## How to use

1. Master → Themes → **Create theme**: describe it by text or voice, give a website link, or add reference screenshots or a video, then press **Create theme automatically**. Gemini writes the design, small format mistakes are repaired, and images are created. **Automation settings** (`theme_pack_settings`) choose AI photos, palette artwork or manual images, the image limit, the price, and whether the result is published (default), waits for review or is saved as a draft. AI photos need a paid Gemini key; without one, artwork in the theme colors is used.
2. Manual alternative: copy the prompt into any AI tool, paste the returned `theme.json` and attach images, or upload a ZIP.
3. Preview and customize, then publish. New themes go to all stores for free; price and audience can be changed afterwards. **Customize** on a theme card edits the template later. Stores that already saved their own changes keep them.
4. Merchants install it from their Themes tab and customize it on the storefront.

Packs run on top of Selia: `store_themes.theme_id` stays `theme-souq-selia-default` and `store_theme_packs.active` records the pack. The pack engine draws every page itself and calls the live store APIs: catalog, variations, coupons, gift cards, shipping zones, connected payment methods, orders, tracking and customer orders. Selia only holds cart state and the customer sign-in window. Paid themes unlock when Master approves the merchant's request.

| Part | Path |
|---|---|
| Schema and validator | `src/themes/themePack/themePackSchema.ts` |
| ZIP reader | `src/themes/themePack/readThemePack.ts` |
| Engine and customizer | `src/themes/themePack/` |
| Admin screens | `src/components/master/themePacks/`, `src/components/store/themePacks/` |
| API | `public/api/theme_packs.php`, `theme_pack_validate.php`, `theme_pack_ai.php`, `theme_pack_auto.php` |
| Regenerate server schema | `npx tsx scripts/themes/theme-pack.ts schema` |
| Sample | End of this file; `sample` writes `designs/theme-packs/sample/sample-oasis.zip` |
| Check a ZIP | `npx tsx scripts/themes/theme-pack.ts check <file.zip>` |
| Rebuild sample | `npx tsx scripts/themes/theme-pack.ts sample` |

## Store pages

About, contact, privacy, terms, returns and shipping pages are created for a store when it installs a pack (`standardPages.ts`). They are ordinary `theme_pages` rows, so Dashboard → Pages and the customizer's Pages tab edit the same content. Existing pages are kept. Custom pages added in the dashboard appear in the footer.

## Matching a reference

- Best input is one full-page screenshot or one screenshot per section, in order. Tall screenshots are split into up to 12 parts. A video gives 8 frames.
- **Analyze design** sends those parts to Gemini and writes a section-by-section specification. Colors come from the screenshots and override colors found in a website's styles.
- By default only layout, order and topics are followed. Ticking the ownership box keeps original wording and, for a link, imports the site's images as `images/import-N.webp` through `/master/theme-packs/import-image`.
- Automatic creation studies the screenshots first, lists every section with its type, columns and item count, then builds the theme and holds it to that list. Generated and pasted themes are finished by `completePack.ts`: broken links are repaired, low-contrast colors fixed, header and footer completed, copied discounts removed, and round categories set to one scrolling row of six.
- The Master preview shows a sample catalog by default. It exists only in `previewSamples.ts` and never reaches a store.

## Ownership

- **Pack:** layout, colors, fonts, banners and starter text in English and Arabic.
- **Store database:** products, categories, prices, stock, reviews, blog, logo, store name, contact, shipping and payments. Packs only choose a `source` and `limit`.
- **Master admin:** price, free or paid, and which stores see the theme. These never go in the ZIP.
- **Merchant:** every text, image, color, font, section order and `visible` flag is editable. The array order of `sections` is the page order.

## Format rules

- ZIP root holds `theme.json` and `images/`. One wrapper folder is allowed. Every image must be referenced, and no other files are allowed.
- Limits: ZIP 60 MB, 80 files, `theme.json` 200 KB, each image 10 MB (compressed automatically on upload). Images are `.webp`, `.png` or `.jpg` with lowercase-kebab names. No SVG, external image URLs or base64.
- Text is `{ "en": "...", "ar": "..." }` in plain text. Colors are `#RRGGBB`. `id` is `theme-pack-<name>` (at most 48 characters, without `selia`). Numbers are whole numbers. `version` is `1.0.0`.
- Links: `/`, `/products`, `/categories`, `/cart`, `/account`, `/tracking`, `/about`, `/contact`, `/shipping`, `/refund`, `/privacy`, `/terms`, `/page/<id>` (a custom page), `#section-id`, or an `https://` URL.
- Unknown fields are rejected. Fields marked `?` are optional.

### Top level

`format` (1), `id`, `version`, `name` (60), `description` (300), `category`, `preview`, `style`, `topBar?`, `header`, `footer`, `pages?`, `sections` (1-30), `customPages?`.

- `category`: general, fashion, beauty, perfume, food, electronics, gifts, home, jewelry, kids
- Color keys: primary, onPrimary, accent, background, surface, text, muted, border. All are required in `style.colors`; any subset works in other `colors?`.
- `style`: `colors`, `fonts { headingEn, bodyEn, headingAr, bodyAr }`, `radius` 0-40, `spacing` compact|normal|airy, `buttonShape` square|rounded|pill, `productCard` minimal|bordered|elevated|overlay, `contentWidth` 960-1600, `headingAlign?` align, `headingSize?` sm|md|lg, `cardButton?` solid|outline|hidden, `cardRatio?` 1:1|4:5|3:4|4:3, `bannerButton?` solid|outline (buttons over banners), `frame?` full|boxed (boxed keeps banners and hero inside the content width)
- English fonts: Cormorant Garamond, Playfair Display, Bodoni Moda, Cinzel, Fraunces, Prata, Marcellus, DM Serif Display, Libre Baskerville, Lora, Spectral, EB Garamond, Abril Fatface, Plus Jakarta Sans, Outfit, Manrope, Urbanist, Syne, Bricolage Grotesque, Montserrat, Raleway, Jost, DM Sans, Public Sans, Work Sans, Lato, Nunito Sans, Karla, Rubik, Mulish, Poppins, Source Sans 3, Quicksand, Source Serif 4
- Arabic fonts: Cairo, Tajawal, Almarai, IBM Plex Sans Arabic, Amiri, Readex Pro, Alexandria, Noto Kufi Arabic, Noto Naskh Arabic, Noto Sans Arabic, Changa, El Messiri, Reem Kufi, Vazirmatn, Markazi Text, Scheherazade New, Mada, Harmattan, Lateef, Aref Ruqaa, Baloo Bhaijaan 2
- `topBar?`: `visible`, `text`, `link?`, `colors?`, `countdown?` true|false (timer to the store's next real discount end; on by default with the mega header), `endsAt?` (fixed end like `2027-12-31T23:59`, merchants only), `links?` 1-5 buttons (standard links fill in with the mega header), `social?` 1-6 of `{ network instagram|facebook|youtube|tiktok|snapchat|x, link }` (real merchant accounts only)
- `header`: `layout` classic|centered|minimal|two-row|mega (logo centered, search and menu below), `sticky`, `searchBar?` true|false, `showCategories?` true|false (store categories in the menu), `menu?` 1-10 of `{ label (40), link, highlight? true|false, dropdown? 1-10 buttons }`. `colors?`. Store subcategories drop down by themselves with `showCategories`.
- `footer`: `layout` columns|centered|minimal, `about?` (400), `payments?` true|false (the store's connected payment methods), `help?` `{ title (80), text? (200), button? }`, `groups?` 1-5 of `{ title (60), links (1-10 buttons) }`, `colors?`. On a dark footer also set `surface`, `muted` and `border`.
- `pages?`: `shopLayout?` sidebar|minimal|list|magazine, `shopFilters?` true|false, `shopColumns?` 2-4, `productLayout?` split|gallery|centered|wide. `productDelivery?`, `productPayments?`, `productTogether?`, `productReviews?`, `productTrust?` are true|false and default to true.
- `customPages?`: 1-5 pages of `{ id, title (40), inMenu?, sections (1-8) }`, for extra pages only; about, contact and policy pages already exist. Link with `/page/<id>`. `inMenu: false` keeps the page in the footer only.

### Motion

All optional. Effects are built in and switch off for visitors who prefer reduced motion.

- `style.motion?`: `reveal?` and `speed?` normal|slow|fast, `hover?` none|zoom|lift|swap (second product image), `heroEffect?` none|fade|zoom, `parallax?` true|false, `smoothScroll?` true|false
- `reveal` values: none, fade, fade-up, zoom, slide, stagger (items appear one by one). A section's `animation?` overrides it.

### Sections

Every section has `id`, `type`, `visible`, `title?` (160), `subtitle?` (300), `animation?`, `spacing?` 0-160 (vertical padding), `headingAlign?` align, `colors?`.
`button` = `{ label (60), link }`. `slide` = `{ image, mobileImage?, imageAr?, mobileImageAr?, alt?, title?, highlight? (40, boxed bold text), subtitle? (300), button?, align?, valign? top|middle|bottom, link?, shade? 0-90 (darkness over the image), textColor? }`.

`mobileImage`, `imageAr` and `mobileImageAr` are optional versions of `image` on slides, `banner`, `editorial` and `image` blocks. Use the Arabic ones only when text is part of the picture. Boxes also take `mobileBackgroundImage?`.

`align` = start|center|end. `source` = latest|featured|on_sale. `limit` 1-24. `columns` 1-6. `mobileColumns` 1-3. `gap` 0-64.
`ratio` = 1:1|4:3|3:4|4:5|16:9|2:1|21:9|3:1|4:1|6:1.

| type | layout | fields |
|---|---|---|
| hero | slider, split, fullscreen, boxed | `slides` (1-8 slides), `ratio?` |
| banner | none | `highlight?` (40), `button?`, `image?`, `align?`, `size?` sm|md|lg, `payments?` true|false. A full-width colored band using the section `colors`; content is spread across unless `align` is set |
| trust_strip | row, cards | `items` 1-6 of `{ icon, title (80), text? }`; icon = truck, shield, refresh, headset, gift, card, star, clock |
| categories | circles (medium size), cards, carousel, tiles, bubbles (name inside) | `limit`, `flow?` scroll|grid (scroll is the default: one row with arrows, swipe on mobile), `columns?`, `mobileColumns?`, `gap?` |
| products | grid, carousel, spotlight | `source`, `limit`, `columns?`, `button?`, `tabs?` true|false (category tabs), `gap?`, `bar?` `{ background, color, button? }` (colored title band) |
| offers | banners, bento, strip, circles, carousel | `items` (1-12 slides), `columns?`, `mobileColumns?`, `ratio?`, `gap?` |
| editorial | image-start, image-end, overlay | `image`, `body` (1200), `button?` |
| faq | accordion, two-column | `items` 1-20 of `{ question (200), answer (1200) }` |
| reviews | cards, carousel, elevated | `limit` |
| blog | grid, list | `limit` |
| marquee | none | `items` 1-10 of `{ text (80) }`, a scrolling text band |
| custom | none | `root` (one block) |

### Custom blocks

Each block has `kind` and optional `hideOn` mobile|desktop. Nesting is at most 6 levels, with 1-24 children.
Containers share `children`, `gap?` 0-96, `padding?` 0-160, `align?`, `background?`, `backgroundImage?`, `radius?` 0-64, `grow?` 1-6.

- `row`: container + `stackOnMobile?`
- `column`: container
- `grid`: container + `columns`, `mobileColumns?` 1-3
- `heading`: `text`, `size?` sm|md|lg|xl, `color?`, `align?`
- `text`: `text` (1200), `color?`, `align?`
- `image`: `image`, `alt`, `ratio?`, `radius?` 0-64, `link?`
- `button`: `label`, `link`, `variant?` solid|outline|link
- `products`: `source`, `limit`, `columns?`
- `categories`: `limit`, `columns?`

### Design playbook

Pick the closest match for each part you see or imagine.

- **Top bar:** always give `colors`. Add `links` when quick links show. Set `countdown: true` when a timer shows. Leave out `endsAt` and `social`; merchants add their own.
- **Header:** logo centered above a search bar and a menu row = `mega`. Logo and search on one row, menu below = `two-row` with `searchBar`. Logo centered between menu and icons = `centered`. Logo, menu and icons on one line = `classic`. Burger only = `minimal`.
- **Menu:** for category menus use `showCategories: true` with at most 3 `menu` items. Put a colored menu item last with `highlight: true`. Use `dropdown` only for fixed links.
- **Colored band with text** (promo strip, announcement, split color hero with a photo beside text) = `banner` with `colors`, `size` and `highlight`. Payment or installment band = `banner` with `payments: true`; the automatic builder turns it into an editable picture banner.
- **Full photo hero** = `hero` with `ratio`.
- **Categories:** round = `circles`, `flow: "scroll"`, `columns: 6`, `mobileColumns: 2`, `limit: 12`, even when the reference shows a grid. Name inside the circle = `bubbles`.
- **Products:** one row that scrolls or is cut off = `carousel` with `limit` twice `columns`. Colored heading band above = `bar`. Category filter chips = `tabs`.
- **One wide photo with text over it** = `offers` `strip` with one item, `ratio` 2:1 or 21:9 (16:9 when tall).
- **Photo tiles** = `offers` `banners` with `columns`, `ratio` and `gap`. Mixed sizes = `bento`. Round photo links = `circles`. Scrolling tiles = `carousel`.
- **Text over photos:** set `align` and `valign`; `shade` 30-55 for white text; `textColor` with `shade: 0` for dark text on a light photo; `highlight` for boxed text.
- **Icon row** = `trust_strip`. **Photo beside a paragraph** = `editorial`. **Moving text** = `marquee`. **Shadowed review cards** = `reviews` `elevated` with `limit` 6 (more than 3 scroll).
- **Spacing:** tiles that touch use `gap` 0-8 and `spacing` 0-8. Banners narrower than the screen use `style.frame: "boxed"`. Outlined banner buttons use `style.bannerButton: "outline"`.
- **Product page and cart:** built in for every theme. Only pick `pages.productLayout`. Breadcrumbs, gallery, discount, stock, delivery cost, payment methods, offer countdown, "complete your order", specifications, reviews and the add-to-cart animation come from store data, and the first `trust_strip` is repeated below. Never recreate them as sections.
- **Footer:** `groups` for link columns, `help` for a support bar, `payments: true` for payment badges. Give dark footers all color keys.
- **Right-to-left references:** `start` is the right side. Use `hero` once at the top. Never merge a wide banner and the tiles below it into one `bento`.
- **Anything else** = `custom`.

### Lightweight budget

- Keep `theme.json` under 30 KB. Omit optional fields you do not need.
- When matching a reference, up to 20 sections and 16 images are allowed.

- Use at most 12 home sections, at most 2 custom pages with 4 sections each, and keep custom blocks within 3 levels.
- Use at most 10 images and reuse one path wherever the same picture appears.
- Images are WebP: banners up to 1920 px and 300 KB, cards up to 800 px and 120 KB, preview 1200 px. All images together stay under 2 MB.
- Use at most two fonts per language and keep text short. Match the reference lettering: wide, flat geometric Arabic = Alexandria; sharp kufi = Noto Kufi Arabic; plain modern = Tajawal or Cairo; classic = Amiri. For a large centered headline over a photo use `offers` `strip` with `align: center`, `valign: top` and no `shade`.

## AI prompt

Master copies this prompt together with the format rules and the sample.

```text
You are designing a storefront theme for Souq Point, a Saudi e-commerce platform.
Brief: [brief]

Return ONE valid JSON object (theme.json) in a single code block. Follow the format rules below exactly and use the example as a guide.
1. Invent a new unique id like theme-pack-<two-words>. Do not reuse the example id.
2. Every text has natural English and natural Modern Standard Arabic. Keep text generic so any merchant can use it. Do not invent discounts, delivery times, guarantees, ratings, statistics or a brand name.
3. Unless matching rules above say otherwise, use 6-10 sections, including at least one "custom" section for a distinctive layout. Keep strong text contrast.
4. Products, categories, reviews, logo, cart and checkout come from Souq. Do not include them.
5. Use 3-6 images in total. After the JSON, list each image path with a one-line description and its size, so I can create and attach them.
6. Only if you can create files: also offer a ZIP with theme.json at the root and the referenced images under images/.
7. Stay within the "Lightweight budget": the fewest sections, blocks, images and fields that achieve the design.
8. Choose subtle `style.motion` effects that suit the mood. Add a custom page only when the brief asks for one.
9. Build a complete store in one pass using the "Design playbook": top bar, header with menu, footer with link groups, pages, and every section with its columns, ratio, gap and text position.
10. Before answering, review the result part by part against the brief and any reference: order, colors, contrast, header, footer, mobile columns. Fix gaps yourself. Check that every field is allowed, required fields exist and every number is a whole number.
```

## Example theme.json

```json
{
  "format": 1,
  "id": "theme-pack-sample-oasis",
  "version": "1.0.0",
  "name": { "en": "Oasis Sample", "ar": "نموذج الواحة" },
  "description": { "en": "A calm sample theme that shows the Souq theme pack format.", "ar": "قالب نموذجي هادئ يوضح صيغة حزم قوالب سوق." },
  "category": "general",
  "preview": "images/preview.png",
  "style": {
    "colors": {
      "primary": "#1F5C4D",
      "onPrimary": "#FFFFFF",
      "accent": "#C8963E",
      "background": "#FBF8F2",
      "surface": "#FFFFFF",
      "text": "#1E2A26",
      "muted": "#5F6B66",
      "border": "#E6DFD2"
    },
    "fonts": { "headingEn": "Fraunces", "bodyEn": "DM Sans", "headingAr": "El Messiri", "bodyAr": "Tajawal" },
    "radius": 12,
    "spacing": "airy",
    "buttonShape": "pill",
    "productCard": "minimal",
    "contentWidth": 1280,
    "headingAlign": "center",
    "headingSize": "md",
    "cardButton": "solid",
    "cardRatio": "4:5",
    "bannerButton": "solid",
    "frame": "full"
  },
  "topBar": {
    "visible": true,
    "text": { "en": "Welcome to our store", "ar": "أهلاً بكم في متجرنا" },
    "colors": { "background": "#1F5C4D", "text": "#FFFFFF" },
    "links": [{ "label": { "en": "Track order", "ar": "تتبع الطلب" }, "link": "/tracking" }, { "label": { "en": "Contact us", "ar": "اتصل بنا" }, "link": "/contact" }]
  },
  "header": {
    "layout": "centered", "sticky": true, "showCategories": false,
    "menu": [
      { "label": { "en": "Home", "ar": "الرئيسية" }, "link": "/" },
      { "label": { "en": "Shop", "ar": "المتجر" }, "link": "/products", "dropdown": [{ "label": { "en": "New arrivals", "ar": "وصل حديثاً" }, "link": "#new-arrivals" }] },
      { "label": { "en": "About us", "ar": "من نحن" }, "link": "/about" }
    ]
  },
  "footer": {
    "layout": "columns", "payments": true,
    "about": { "en": "Thank you for shopping with us.", "ar": "شكراً لتسوقكم معنا." },
    "groups": [{ "title": { "en": "Help", "ar": "المساعدة" }, "links": [{ "label": { "en": "Returns", "ar": "الاسترجاع" }, "link": "/refund" }, { "label": { "en": "Contact us", "ar": "اتصل بنا" }, "link": "/contact" }] }]
  },
  "pages": { "shopLayout": "sidebar", "shopFilters": true, "shopColumns": 3, "productLayout": "split" },
  "sections": [
    {
      "id": "hero",
      "type": "hero",
      "layout": "slider",
      "visible": true,
      "slides": [
        {
          "image": "images/hero.png",
          "title": { "en": "Discover our collection", "ar": "اكتشف تشكيلتنا" },
          "subtitle": { "en": "Browse everything we have in store.", "ar": "تصفح كل ما لدينا في المتجر." },
          "button": { "label": { "en": "Shop now", "ar": "تسوق الآن" }, "link": "/products" },
          "align": "start"
        }
      ]
    },
    {
      "id": "categories",
      "type": "categories",
      "layout": "circles",
      "flow": "scroll",
      "columns": 6,
      "mobileColumns": 2,
      "visible": true,
      "title": { "en": "Shop by category", "ar": "تسوق حسب الفئة" },
      "limit": 12
    },
    {
      "id": "new-arrivals",
      "type": "products",
      "layout": "grid",
      "visible": true,
      "title": { "en": "New arrivals", "ar": "وصل حديثاً" },
      "source": "latest",
      "limit": 8,
      "columns": 4,
      "button": { "label": { "en": "View all", "ar": "عرض الكل" }, "link": "/products" }
    },
    {
      "id": "offers",
      "type": "offers",
      "layout": "banners",
      "visible": true,
      "columns": 2,
      "items": [
        { "image": "images/offer-one.png", "title": { "en": "Our picks", "ar": "اختياراتنا" }, "button": { "label": { "en": "Explore", "ar": "استكشف" }, "link": "/products" } },
        { "image": "images/offer-two.png", "title": { "en": "Gift ideas", "ar": "أفكار هدايا" }, "button": { "label": { "en": "Explore", "ar": "استكشف" }, "link": "/products" } }
      ]
    },
    {
      "id": "story",
      "type": "custom",
      "visible": true,
      "title": { "en": "Our story", "ar": "قصتنا" },
      "colors": { "background": "#F1EADC" },
      "root": {
        "kind": "row",
        "gap": 32,
        "padding": 48,
        "align": "center",
        "stackOnMobile": true,
        "children": [
          { "kind": "image", "image": "images/story.png", "alt": { "en": "Decorative pattern", "ar": "نقش زخرفي" }, "ratio": "4:3", "radius": 16 },
          {
            "kind": "column",
            "gap": 16,
            "children": [
              { "kind": "heading", "size": "lg", "text": { "en": "About our store", "ar": "عن متجرنا" } },
              { "kind": "text", "text": { "en": "We are glad to have you here.", "ar": "يسعدنا وجودك معنا." } },
              { "kind": "button", "variant": "outline", "label": { "en": "Browse products", "ar": "تصفح المنتجات" }, "link": "/products" }
            ]
          }
        ]
      }
    },
    {
      "id": "reviews",
      "type": "reviews",
      "layout": "carousel",
      "visible": false,
      "title": { "en": "Customer reviews", "ar": "آراء العملاء" },
      "limit": 6
    },
    {
      "id": "faq",
      "type": "faq",
      "layout": "accordion",
      "visible": true,
      "title": { "en": "Questions", "ar": "الأسئلة الشائعة" },
      "items": [
        { "question": { "en": "How can I track my order?", "ar": "كيف أتتبع طلبي؟" }, "answer": { "en": "Open the order tracking page from the menu.", "ar": "افتح صفحة تتبع الطلب من القائمة." } }
      ]
    }
  ]
}
```
