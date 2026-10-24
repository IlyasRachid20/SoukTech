import { expect, test, type Page } from '@playwright/test'

// The whole app as a user sees it: the dashboard in a real browser, served by the API, with the
// demo shop in PostgreSQL. Accounts come from the environment (see playwright.config.ts).
const admin = { username: 'admin', password: requiredEnv('E2E_ADMIN_PASSWORD') }
const cashier = { username: 'demo', password: requiredEnv('E2E_CASHIER_PASSWORD') }

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Set ${name} (see playwright.config.ts)`)
  return value
}

async function logIn(page: Page, user: { username: string; password: string }) {
  await page.goto('/admin/connexion')
  await page.getByLabel('Identifiant', { exact: true }).fill(user.username)
  await page.getByLabel('Mot de passe', { exact: true }).fill(user.password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
}

// Current stock of a product, read from the "En stock" column of the Products page
async function stockOf(page: Page, product: string): Promise<number> {
  await page.goto('/admin/produits')
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: product, exact: true }) })
  await row.waitFor() // the table is loaded, headers included
  const column = (await page.getByRole('columnheader').allInnerTexts()).indexOf('En stock')
  return Number(await row.getByRole('cell').nth(column).innerText())
}

// An 8 x 8 blue PNG
const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGNQSLiAFTEMLQkApqhUAUiRg/kAAAAASUVORK5CYII='

async function showInShop(page: Page, product: string, shown: boolean) {
  await page.goto('/admin/produits')
  await page.getByRole('button', { name: `Actions pour ${product}` }).click()
  await page.getByRole('menuitem', { name: 'Modifier' }).click()
  await page.getByRole('switch', { name: /Afficher dans la boutique en ligne/ }).setChecked(shown)
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

// A phone number of its own on each run: one phone may only have 3 orders waiting for a call
function uniquePhone() {
  return `06${String(Date.now()).slice(-8)}`
}

// Orders one product as a visitor (cash on delivery) and returns the order number
async function placeOrder(page: Page, product: string, category: string, phone: string): Promise<string> {
  await page.goto(`/boutique?category=${category}`)
  await page.getByRole('button', { name: `Ajouter ${product} au panier` }).click()
  await page.getByRole('link', { name: 'Voir le panier' }).click()
  await page.getByRole('link', { name: 'Commander' }).click()
  await page.getByRole('textbox', { name: 'Nom complet' }).fill('E2E Visitor')
  await page.getByRole('textbox', { name: 'Téléphone' }).fill(phone)
  await page.getByRole('textbox', { name: 'Ville' }).fill('Rabat')
  await page.getByRole('textbox', { name: 'Adresse' }).fill('1 avenue des Tests')
  await page.getByRole('button', { name: 'Passer la commande' }).click()
  await expect(page.getByRole('heading', { name: 'Merci, E2E !' })).toBeVisible()
  return page.getByText(/^TS-[A-Z0-9]{6}$/).first().innerText()
}

async function track(page: Page, number: string, phone: string) {
  await page.goto('/suivi')
  await page.getByRole('textbox', { name: 'Numéro de commande' }).fill(number)
  await page.getByRole('textbox', { name: 'Téléphone' }).fill(phone)
  await page.getByRole('button', { name: 'Voir ma commande' }).click()
  await expect(page.getByText(`Commande ${number}`)).toBeVisible()
}

async function pick(page: Page, field: string, option: RegExp) {
  await page.getByRole('combobox', { name: field }).click()
  await page.getByRole('option', { name: option }).click()
}

test('a cashier sells two products in one sale and the stock goes down', async ({ page }) => {
  await logIn(page, cashier)
  const phonesBefore = await stockOf(page, 'Galaxy S26')
  const cablesBefore = await stockOf(page, 'Câble USB-C 1 m')

  await page.getByRole('link', { name: 'Caisse' }).click()
  await pick(page, 'Client', /Sara El Idrissi/)
  await pick(page, 'Ajouter un produit', /Galaxy S26/)
  await pick(page, 'Ajouter un produit', /Câble USB-C 1 m/)
  await page.getByLabel('Quantité de Câble USB-C 1 m').fill('2')
  await expect(page.getByText(/Total : 9\s599,80\sDH/)).toBeVisible()
  await page.getByRole('button', { name: 'Encaisser' }).click()

  // The confirmation box (the pop-up notification also says "Vente n° N enregistrée : ... DH")
  await expect(page.getByText(/^Vente n° \d+ enregistrée$/)).toBeVisible()
  expect(await stockOf(page, 'Galaxy S26')).toBe(phonesBefore - 1)
  expect(await stockOf(page, 'Câble USB-C 1 m')).toBe(cablesBefore - 2)

  // The stock history shows both lines, made by the cashier
  await page.goto('/admin/mouvements')
  const latest = page.getByRole('row').nth(1)
  await expect(latest).toContainText('demo')
  await expect(latest).toContainText('Vente')
})

test('a cashier sells to a walk-in customer paid by card and opens the receipt', async ({ page }) => {
  await logIn(page, cashier)
  await page.getByRole('link', { name: 'Caisse' }).click()
  // No customer chosen: a walk-in sale
  await pick(page, 'Ajouter un produit', /Câble USB-C 1 m/)
  await page.getByText('Carte', { exact: true }).click()
  await page.getByRole('button', { name: 'Encaisser' }).click()
  await expect(page.getByText(/^Vente n° \d+ enregistrée$/)).toBeVisible()

  // The receipt opens in its own tab, ready to print
  const popup = page.waitForEvent('popup')
  await page.getByRole('link', { name: 'Imprimer le ticket' }).click()
  const receipt = await popup
  await expect(receipt.getByRole('article', { name: /^Ticket n° \d+$/ })).toBeVisible()
  await expect(receipt.getByText('Payé : Carte')).toBeVisible()
  await expect(receipt.getByText(/Client :/)).toHaveCount(0)
})

test('a cashier sees no revenue and cannot open user management', async ({ page }) => {
  await logIn(page, cashier)

  await expect(page.getByText('Stock bas', { exact: true })).toBeVisible()
  // Revenue figures and the CSV export are for admins only
  await expect(page.getByText('Vente moyenne', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Bénéfice', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Exporter en CSV' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Utilisateurs' })).toHaveCount(0)

  await page.goto('/admin/utilisateurs')
  await expect(page).toHaveURL(/\/admin$/)
})

test('an admin sees the reports and restocks a product', async ({ page }) => {
  await logIn(page, admin)
  await expect(page.getByText('Vente moyenne', { exact: true })).toBeVisible()
  await expect(page.getByText('Bénéfice', { exact: true })).toBeVisible()
  await expect(page.getByText("Chiffre d'affaires par jour")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exporter en CSV' })).toBeVisible()

  // Unique per run, so the test finds its own restock even when run again on the same data
  const reason = `E2E delivery ${Date.now()}`
  const before = await stockOf(page, 'Coque de téléphone')
  await page.getByRole('button', { name: 'Actions pour Coque de téléphone' }).click()
  await page.getByRole('menuitem', { name: 'Réception de stock' }).click()
  await page.getByLabel('Quantité reçue').fill('12')
  await page.getByLabel('Motif (facultatif)').fill(reason)
  await page.getByRole('button', { name: 'Ajouter au stock' }).click()

  await expect(page.getByText(`Coque de téléphone : ${before + 12} en stock`)).toBeVisible()
  await page.goto('/admin/mouvements')
  await expect(page.getByRole('row').filter({ hasText: reason })).toContainText('admin')
})

test('the products of the demo shop are filed in categories', async ({ page }) => {
  await logIn(page, cashier)
  await page.goto('/admin/produits')
  await expect(page.getByRole('row').filter({ hasText: 'Galaxy S26' })).toContainText('Téléphones')

  await pick(page, 'Catégorie', /^Protection$/)

  await expect(page).toHaveURL(/category=\d+/)
  await expect(page.getByRole('cell', { name: 'Coque de téléphone', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: "Protection d'écran", exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Galaxy S26', exact: true })).toHaveCount(0)
})

test('recent price drops show the old price struck through', async ({ page }) => {
  await logIn(page, cashier)
  await page.goto('/admin/produits')

  // In the demo month the phone went from 9 999 to 9 500 and the case (coque) from 149 to 129
  const phone = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Galaxy S26', exact: true }) })
  await expect(phone).toContainText(/9\s999,00/)
  await expect(phone).toContainText(/-5\s%/)
  const phoneCase = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Coque de téléphone', exact: true }) })
  await expect(phoneCase).toContainText(/-13\s%/)
})

test('demo products have pictures, and an admin adds one and deletes it', async ({ page }) => {
  await logIn(page, admin)
  await page.goto('/admin/produits')

  // The cover picture comes from the API and really loads
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Redmi Note 15', exact: true }) })
  const thumb = row.locator('img')
  await expect(thumb).toHaveAttribute('src', /^\/api\/images\/\d+$/)
  await expect.poll(() => thumb.evaluate((img) => Reflect.get(img, 'naturalWidth') as number)).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Actions pour Redmi Note 15' }).click()
  await page.getByRole('menuitem', { name: 'Photos' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByAltText(/^Photo \d+ de Redmi Note 15$/)).toHaveCount(1)

  // A small PNG, shrunk and converted by the browser, then saved by the API
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'back.png', mimeType: 'image/png', buffer: Buffer.from(TINY_PNG, 'base64') })
  await expect(dialog.getByAltText(/^Photo \d+ de Redmi Note 15$/)).toHaveCount(2)

  // Deleted again, so the test can run again on the same data
  await dialog.getByRole('button', { name: 'Supprimer la photo 2' }).click()
  await expect(dialog.getByAltText(/^Photo \d+ de Redmi Note 15$/)).toHaveCount(1)
})

test('a visitor browses the shop and fills a cart without logging in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Téléphones et accessoires/ })).toBeVisible()

  await page.getByRole('link', { name: /Téléphones \d+ produits/ }).click()
  await expect(page.getByRole('heading', { name: 'Téléphones', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Redmi Note 15' }).click()
  await expect(page).toHaveURL(/\/p\/\d+-redmi-note-15$/)

  await page.getByRole('textbox', { name: 'Quantité' }).fill('2')
  await page.getByRole('button', { name: 'Ajouter au panier' }).click()
  await expect(page.getByRole('dialog', { name: 'Votre panier (2)' })).toBeVisible()
  await page.getByRole('link', { name: 'Voir le panier' }).click()
  await expect(page.getByText(/5\s798,00\sDH/).first()).toBeVisible()

  // The cart is kept in the browser
  await page.reload()
  await expect(page.getByRole('button', { name: 'Panier, 2 articles' })).toBeVisible()
})

test('a visitor orders with cash on delivery, then tracks the order', async ({ page }) => {
  const phone = uniquePhone()
  const number = await placeOrder(page, 'Câble USB-C 1 m', 'chargeurs-et-cables', phone)
  await expect(page).toHaveURL(new RegExp(`/commande/${number}$`))
  await expect(page.getByRole('button', { name: 'Panier, 0 article' })).toBeVisible()

  await track(page, number, phone)
  await expect(page.locator('.mantine-Stepper-step[data-completed]')).toHaveCount(1)
})

test('the staff confirms, ships and delivers an online order, and the customer sees each step', async ({ page }) => {
  const phone = uniquePhone()
  const number = await placeOrder(page, "Protection d'écran", 'protection', phone)

  await logIn(page, cashier)
  await page.getByRole('link', { name: /^Commandes/ }).click()
  await page.getByPlaceholder('Numéro, nom ou téléphone').fill(number)
  await page.getByText(number, { exact: true }).click()
  const panel = page.getByRole('dialog')
  await panel.getByRole('button', { name: 'Confirmer (client appelé)' }).click()
  await panel.getByRole('button', { name: 'Marquer comme expédiée' }).click()
  await panel.getByRole('button', { name: 'Livrée, argent encaissé' }).click()
  await expect(panel.getByRole('button')).toHaveCount(1) // only the drawer's close button is left
  await expect(panel.getByText('demo').first()).toBeVisible() // the history shows who did it

  await track(page, number, phone)
  await expect(page.locator('.mantine-Stepper-step[data-completed]')).toHaveCount(4)
})

test('a product hidden by an admin disappears from the shop', async ({ page }) => {
  await logIn(page, admin)
  await showInShop(page, "Protection d'écran", false)
  await page.goto('/boutique?search=écran')
  await expect(page.getByText('Aucun produit trouvé. Essayez une autre recherche ou une autre catégorie.')).toBeVisible()

  // Shown again, so the test can run again on the same data
  await showInShop(page, "Protection d'écran", true)
  await page.goto('/boutique?search=écran')
  await expect(page.getByRole('link', { name: "Protection d'écran" })).toBeVisible()
})

test('pages survive a browser refresh, and logging out ends the session', async ({ page }) => {
  await logIn(page, cashier)

  // An old address still leads to the page, at its new address
  await page.goto('/admin/sales/new')
  await expect(page).toHaveURL(/\/admin\/caisse$/)

  // Served by the API: a refresh on a dashboard page must not be a 404
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Nouvelle vente' })).toBeVisible()

  // The session is kept across reloads...
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Nouvelle vente' })).toBeVisible()

  // ...until logging out
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible()
  await page.goto('/admin/produits')
  await expect(page).toHaveURL(/\/admin\/connexion$/)
})
