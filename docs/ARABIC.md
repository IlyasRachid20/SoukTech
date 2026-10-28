# The shop in Arabic

The online shop can be read in Arabic, right to left. The staff area (back-office, till, receipts) stays in French.

## How it works

- The language is chosen **once, when the page starts**, and the page reloads when it changes (`frontend/src/i18n/index.ts`). Components read `t` directly, as in French.
- Visitors choose with the button in the header, the menu and the footer: it shows the other language, written in that language ("Français" / "العربية"). The choice is kept in the browser (`souktech.language`).
- A link can carry the choice: `https://…/?lang=ar` (a WhatsApp message, an advert). It is remembered too.
- The default is French. The phone's own language is not used: many Moroccans use an Arabic phone and read shops in French.
- `/admin/*` is always French. The two links between the areas ("Espace équipe", "Voir la boutique") load the page again, so each side starts in its own language.
- The API is asked for its answers in Arabic (`Accept-Language: ar-MA`). `messages_ar.properties` holds what a shopper can meet (order errors, tracking, the phone's format); anything else is answered in English.

## What is not translated

- **Product names, descriptions and category names** are data entered in the back-office (in French in the demo). Translating them needs a second set of fields in the database: not done.
- The staff area and the receipts.

## Writing rules (mixed Fusha)

1. **Buttons, menus, field labels**: short and simple, no pronoun: "أضف إلى السلة", "إتمام الطلب", "الاسم الكامل".
2. **Sentences where the shop speaks** (a promise, a confirmation, an error): formal and polite, addressing the customer with "كم": "سنتصل بكم أولاً لتأكيد الطلب", "تم تسجيل طلبكم".
3. **One way of addressing the customer on a screen**: "كم" in sentences, nothing in buttons. Never "ك" next to "كم".
4. **Money is always "درهم"**, whatever the number, never "دراهم" (a price like `9 500,00 درهم` is a fixed format). **Digits are 0-9**, grouped as in French (`9 500,00`).
5. Say it the way Moroccan shops already do: "الدفع عند الاستلام", "سلة المشتريات".

| French | Arabic |
|---|---|
| Ajouter au panier | أضف إلى السلة |
| Votre panier | سلة المشتريات (title) · سلتكم (short) |
| Commander (cart) / Passer la commande | متابعة الطلب / إتمام الطلب |
| Paiement à la livraison | الدفع عند الاستلام |
| Livraison partout au Maroc | التوصيل إلى جميع أنحاء المغرب |
| Rupture de stock | غير متوفر حاليًا |
| Plus que 2 | بقي منه 2 فقط |
| Commander par WhatsApp | اطلب عبر واتساب |
| Suivre une commande | تتبع طلب |
| Offerte (delivery) | مجاني |
| Reçue · Confirmée · En route · Livrée · Annulée · Retournée | تم الاستلام · تم التأكيد · في الطريق · تم التسليم · ملغى · مرتجع |

Counts change the word in Arabic (one, two, 3 to 10, 11 and more): use the `counted` helper in `ar.ts`, not a template with "s".

## For developers

- Every shop text is in `frontend/src/i18n/fr.ts` **and** `ar.ts`: the `shop` part of `ar.ts` is typed from `fr.ts`, so a missing key does not compile.
- Layout: use logical CSS (`inset-inline-start`, `margin-inline-end`), not `left` / `right`; Mantine mirrors its own components. Icons that point somewhere (arrows, chevrons) choose their side from `DIRECTION`.
- Mixed directions: wrap a number or a Latin word that must read left to right in `<bdi dir="ltr">` (a discount `-5 %`, a counter `1 / 3`); inside a translated sentence use the `ltr()` / `isolate()` helpers of `ar.ts` for phone numbers, names and cities, which keep their own direction.
- Keyboard and scrolling follow the reading direction: in a right-to-left carousel `scrollLeft` is negative and "forward" is the left arrow.
- Tests: `Arabic.test.tsx` sets the language before the app loads (the language is fixed at start-up), so it lives in its own file.

## To check with a native reader before launch

The wording above was written to the rules, not yet read by a Moroccan Arabic speaker. Worth a read: the hero text, the order confirmation, the error messages, and the choice between "إكسسوارات" and "ملحقات".
