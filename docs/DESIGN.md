# SoukTech design system

Status: **approved 19 Oct 2026**. Step 2a (theme, fonts, sidebar, till shell) is built; labels stay in English until step 2b. The illustrated brief (palette, type specimens, screen sketches, states, page inventory) is kept privately, outside this repository. This file keeps the decisions the code must follow.

## Who it is for

- **Cashier**: sells all day at the counter. A sale in a few seconds, with a scanner or the keyboard.
- **Owner or manager**: takings, margins, low stock, who changed what; often on a phone in the evening.
- **Order handler**: calls online customers to confirm cash-on-delivery orders, then ships them.

Personality: a precise instrument. Calm, dense where numbers live, readable from a metre away. Not a marketing site, not a generic SaaS dashboard.

## Colour

All text pairs checked against WCAG 2.2 AA (ratio on white unless noted).

| Token | Hex | Use | Contrast |
|---|---|---|---|
| graphite | `#151922` | Sidebar, till bar | `#E7E9EE` text on it 14.5:1 |
| ink | `#161A22` | Text | 17.4:1 |
| slate | `#566072` | Secondary text | 6.3:1 (5.8:1 on canvas) |
| canvas | `#F3F4F6` | App background | |
| surface | `#FFFFFF` | Panels, tables | |
| border | `#D6DAE1` | Decorative separators only | |
| control | `#8A93A3` | Input borders | 3.1:1 |
| cobalt | `#2747D0` | The only accent: primary actions, links, focus | 7.3:1 (white on it 7.3:1) |
| cobalt-deep | `#1E39A8` | Hover / pressed | 9.5:1 |
| ok / ok-bg | `#0E7A55` / `#E6F5EE` | En stock | 4.7:1 on its tint |
| low / low-bg | `#9A5200` / `#FDF1DE` | Stock bas | 5.3:1 on its tint |
| out / out-bg | `#B42323` / `#FCEAEA` | Rupture, errors, delete | 5.7:1 on its tint |

Rules: cobalt never shows stock state; every stock state has a word and a dot, never colour alone; no dark mode in v1.

## Logo

The mark is an **S and a T that make a shopping cart** (two wheels), with a circuit trailing from the top: the shop, and the tech. It was drawn by the client, traced to vector (`frontend/src/components/LogoMark.tsx`) and recoloured with this palette: the S in cobalt, the T and the wheels in graphite, the circuit in a lighter cobalt. The name is set in IBM Plex Sans bold: "Souk" in ink, "Tech" in cobalt.

| Use | Version |
|---|---|
| Header, login, till bar | Compact mark (no circuit nodes) next to the name; on graphite, the light variant (`inverse`) |
| App icon, favicon (`public/favicon.svg`) | Compact mark, white and light cobalt, on the cobalt tile |
| Ticket de caisse | Compact mark in one flat colour, with the name set larger than the mark is wide |
| Large (print, hero, social) | Full mark, with the three circuit nodes |

Rules: below about 48 px high, always the compact mark (the nodes blur). Never the original orange and cyan gradients: orange is the "stock bas" colour, and the till and receipts must work in one colour. A stacked logo sets the name at least as wide as the mark. The mark has not been checked against existing logos: do a trademark search (OMPIC, TMView) before launch.

## Type

- **IBM Plex Sans** (UI), **IBM Plex Sans Arabic** (RTL, same design family), **IBM Plex Mono** (SKU, barcodes, order and ticket numbers, the printed ticket).
- Bundled with the app (`@fontsource` packages), never loaded from Google: a till must not wait on a third-party server.
- Scale: 12 · 13 · 14 · 16 · 20 · 24 · 30. Amounts always `font-variant-numeric: tabular-nums`, right-aligned in tables.
- Money: `9 578,80 DH` on screens and tickets (French grouping, comma decimals); `MAD` in exports and the API. To confirm in the shop visits.

## Space, shape, icons

- 4 px base: 4 · 8 · 12 · 16 · 24 · 32. Table rows 36 px (compact) or 44 px (till, touch). Content max width 1280 px.
- Radius 6 px on controls, 8 px on panels. Borders separate; shadows only on what floats (menus, dialogs, toasts).
- Tabler icons, 1.75 stroke, 18–20 px, always with a word in navigation; an icon alone gets a tooltip and an `aria-label`.
- Focus: 2 px white + 2 px cobalt ring on every interactive element.

## Navigation and layouts

- **Desktop (≥ 1200 px)**: graphite sidebar, 240 px, in groups. Vente (Caisse, Ventes, Commandes en ligne, Clients) · Catalogue (Produits, Catégories, Marques, Import / Export) · Stock (Mouvements, Fournisseurs, Réceptions) · Pilotage (Tableau de bord, Rapports) · Administration (Utilisateurs, Paramètres). A role's unusable items are hidden.
- **Tablet (768–1199 px)**: 64 px icon rail with tooltips; till keeps two columns (ticket 320 px); 44 px targets.
- **Phone (< 768 px)**: top bar + drawer; owner views first (Tableau de bord, Commandes à confirmer, Stock bas).
- **Caisse** is a focus mode without the sidebar. The scan field keeps the focus, so a USB scanner adds lines without a click. Keys: F2 search, + / − quantity, Suppr remove, F4 discount, F9 take payment.
  - Built so far (step 2a): focus mode, F2, F9, the confirmation before leaving with a sale in progress. Quantity keys, F4 and payment come with step 4.
  - **Échap is not a "leave" key**: it already closes dropdowns and dialogs, and one press too many would leave the till. Leaving is the "Back-office" button, which asks first when a sale is in progress.
- French routes (`/admin/caisse`, `/admin/produits`, …) with redirects from the current English ones.

## States (French copy as shipped)

| State | Pattern | Example |
|---|---|---|
| Loading | Skeleton rows in the table's shape, no full-page spinner | |
| Empty | Title, one sentence, the next action | « Aucun produit pour l'instant » · Importer un fichier Excel / Ajouter un produit |
| Error | What failed, what to do, what was kept | « Impossible de joindre le serveur. Vérifiez la connexion internet de la boutique, puis réessayez. Rien n'a été enregistré. » |
| Success | Toast naming the result | « Vente V-000231 enregistrée » |
| Permission denied | Who can, who to ask, a way back | « Réservé à l'administrateur » |
| Field error | Under the field, from the API | « Ce code-barres est déjà utilisé par « Galaxy S26 128 Go » » |

## Receipt (ticket de caisse)

80 mm, printed from the browser with a print stylesheet; monospace; shop name, address, ICE and footer come from Paramètres. The ticket number is printed as a barcode too, so a return starts with a scan. The legal mentions for receipts and invoices in Morocco are to be checked with an accountant before the first client.

## Storefront (the shop pages at `/`)

A neutral, brandable shop for clients without a designer: the client's name, logo and main colour come from Paramètres. A colour that fails 4.5:1 with white text is darkened automatically and the settings screen says so. A client with its own hand-designed storefront can use the same API without these tokens.

## Open decisions

1. The selling name is **SoukTech** (chosen 28 Oct 2026; no Moroccan business of that name found in a web search). Still to do before launch: OMPIC preliminary search, TMView, the `.ma` domain, and the Arabic spelling.
2. ~~`DH` or `MAD` on screen~~ Decided: `DH` on screen and tickets, `MAD` in exports and the API.
3. One stock per shop (v1) or stock per store, for clients with several stores.
