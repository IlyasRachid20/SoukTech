# SEO

The shop is a single-page app, so a search engine or a link preview (WhatsApp, Facebook) that does not run JavaScript would see an empty page. The server therefore writes the `<head>` of each public page itself, then the React app takes over.

## What the server sends

| Page | Title / description | Notes |
|---|---|---|
| `/` | Shop name and tagline | `Organization` and `WebSite` structured data |
| `/boutique`, `/boutique?category=…` | Catalog or category | `?search=…` is `noindex`; an unknown category is a 404 |
| `/p/{id}-{slug}` | Product name, price, short description | `Product` and `BreadcrumbList` structured data (price, availability, picture); the first picture is the preview image |
| `/panier`, `/commande`, `/suivi` | Page name | `noindex, follow` |
| unknown or hidden product | "Page not found" | HTTP 404, the app still loads |

- A product URL with the wrong slug (`/p/1`, `/p/1-old-name`) is redirected (301) to the canonical `/p/{id}-{slug}`.
- `/robots.txt` allows the pictures, blocks `/api/`, `/admin`, the cart, checkout and tracking pages, and points to the sitemap.
- `/sitemap.xml` lists the home page, the catalog, the categories and the published products (up to 50,000).
- `og-image.png` (1200×630) is the preview of pages without a product picture; `manifest.webmanifest` and the icons make the shop installable on a phone.

## Settings

| Variable | Meaning |
|---|---|
| `APP_PUBLIC_URL` | Public address of the shop, e.g. `https://souktech.ma`. Used for canonical links, the sitemap and preview images. When empty, the address of the request is used (works behind Render's proxy, but set it once you have a domain). |
| `APP_SHOP_NAME` | Name in titles and structured data (default `SoukTech`). |

## After going live

1. Set `APP_PUBLIC_URL`.
2. In [Google Search Console](https://search.google.com/search-console), add the site and submit `https://your-domain/sitemap.xml`.
3. Check a product page with the [Rich Results Test](https://search.google.com/test/rich-results) and the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/); paste a product link in WhatsApp to see the preview.

## Limits

- The Arabic version is a display choice (`?lang=ar` or the language button), not a separate address: it is not indexed on its own and there is no `hreflang`. `?lang=` links canonicalize to the French page.
- Titles, descriptions and previews are in the shop's language (French); product and category names are French data.
- On Render's free plan the first request after a pause is slow, which also slows crawlers.
