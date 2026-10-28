// Takes the README screenshots from a running demo (API in demo mode + the shop and back-office).
//
//   BASE_URL=http://localhost:5173 ADMIN_PASSWORD=... node scripts/screenshots.mjs
//
// Uses a browser already installed on the machine (playwright-core downloads none): Edge by default,
// BROWSER=chrome for Chrome, or BROWSER_PATH=/path/to/chromium for any other Chromium.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const baseUrl = process.env.BASE_URL ?? 'http://localhost:5173'
const adminPassword = process.env.ADMIN_PASSWORD
const outDir = fileURLToPath(new URL('../../docs/screenshots/', import.meta.url))
if (!adminPassword) throw new Error('Set ADMIN_PASSWORD (the demo admin password)')
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch(
  process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: process.env.BROWSER ?? 'msedge' },
)
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR' })
const page = await context.newPage()
const shot = async (name, target = page) => {
  await target.waitForLoadState('networkidle')
  await target.mouse.move(0, 0) // no hover effects or tooltips in the picture
  await target.waitForTimeout(600) // let charts finish their animation
  await target.screenshot({ path: `${outDir}${name}.png` })
  console.log(`saved ${name}.png`)
}

// The online shop, as a visitor sees it
await page.goto(`${baseUrl}/`)
await page.getByRole('heading', { name: 'Acheter par catégorie' }).waitFor()
await shot('shop-home')

await page.goto(`${baseUrl}/p/1`)
await page.getByRole('heading', { level: 1 }).waitFor()
await shot('shop-product')

// The same product on a phone: quick bar at the bottom, price and add button above it
const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, locale: 'fr-FR', isMobile: true, hasTouch: true })
const mobile = await phone.newPage()
await mobile.goto(`${baseUrl}/p/1`)
await mobile.getByRole('heading', { level: 1 }).waitFor()
await shot('shop-product-phone', mobile)
await phone.close()

// The back-office
await page.goto(`${baseUrl}/admin/connexion`)
await shot('login')

await page.getByLabel('Identifiant', { exact: true }).fill('admin')
await page.getByLabel('Mot de passe', { exact: true }).fill(adminPassword)
await page.getByRole('button', { name: 'Se connecter' }).click()
await page.getByText("Chiffre d'affaires par jour").waitFor()
await shot('dashboard')

await page.goto(`${baseUrl}/admin/caisse`)
for (const product of ['Galaxy S26', 'Câble USB-C', "Protection d'écran"]) {
  await page.getByRole('combobox', { name: 'Ajouter un produit' }).click()
  await page.getByRole('combobox', { name: 'Ajouter un produit' }).fill(product)
  await page.getByRole('option', { name: new RegExp(product) }).first().click()
}
await shot('new-sale')

await page.goto(`${baseUrl}/admin/produits`)
await page.getByText('Galaxy S26').first().waitFor()
await shot('products')

await page.goto(`${baseUrl}/admin/mouvements`)
await page.getByRole('heading', { name: 'Mouvements de stock' }).waitFor()
await shot('stock-history')

// The online shop in Arabic (right to left), as a visitor who chose it sees it
const arabic = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ar-MA' })
const ar = await arabic.newPage()
await ar.goto(`${baseUrl}/?lang=ar`)
await ar.getByRole('heading', { name: 'تسوق حسب الفئة' }).waitFor()
await shot('shop-home-ar', ar)
await arabic.close()

await browser.close()
