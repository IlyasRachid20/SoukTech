import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, renderApp } from '../test/render'
import { prepareImage } from '../utils/images'

// jsdom can't decode pictures: the browser-side shrinking is replaced by a pass-through
vi.mock('../utils/images', () => ({ prepareImage: vi.fn(async (file: File) => file) }))

// Starts the app already logged in, as the AuthProvider would after a login
function loggedInAs(role: 'ADMIN' | 'CASHIER') {
  localStorage.setItem('stock-api.session', JSON.stringify({
    token: 'token-123', expiresAt: Date.now() + 3_600_000,
    username: role === 'ADMIN' ? 'admin' : 'sara', roles: [role],
  }))
}

const page = <T,>(content: T[]) => ({ content, page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 } })
const phone = { id: 1, name: 'Galaxy S26', price: 9500, quantity: 3, minQuantity: 1, lowStock: false }
const cable = { id: 2, name: 'USB-C Cable', price: 49.9, quantity: 10, minQuantity: 5, lowStock: false }
const ahmed = { id: 7, name: 'Ahmed', email: 'ahmed@test.com', phone: null }
const phones = { id: 3, name: 'Phones', productCount: 1 }
const audio = { id: 4, name: 'Audio', productCount: 0 }
const phoneInCategory = { ...phone, category: { id: 3, name: 'Phones' } }
const reducedPhone = { ...phone, previousPrice: 9999 }
const picture = (id: number) => ({ id, url: `/api/images/${id}`, width: 800, height: 800 })
const phoneWithPictures = { ...phone, images: [picture(8), picture(9)] }

describe('products', () => {
  it('lets an admin create a product, showing the API validation errors under the fields', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/products': [200, page([phone])],
      'GET /api/categories': [200, [phones]],
      'POST /api/products': [400, { errors: { price: 'must be greater than or equal to 0.00' } }],
    })
    renderApp('/admin/produits')

    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau produit' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Nom'), 'Charger')
    await userEvent.type(within(dialog).getByLabelText('Prix (DH)'), '199')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))

    expect(await within(dialog).findByText('must be greater than or equal to 0.00')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body)
      .toEqual({ name: 'Charger', price: 199, purchasePrice: null, minQuantity: 0, quantity: 0, categoryId: null, description: null, published: true })
  })

  it('records what the shop paid for a product, to know the profit', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/products': [200, page([phone])],
      'GET /api/categories': [200, [phones]],
      'POST /api/products': [201, { ...phone, id: 6, name: 'Charger' }],
    })
    renderApp('/admin/produits')

    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau produit' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Nom'), 'Charger')
    await userEvent.type(within(dialog).getByLabelText('Prix (DH)'), '199')
    await userEvent.type(within(dialog).getByLabelText(/Prix d'achat/), '120')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ price: 199, purchasePrice: 120 }))
  })

  it('files a new product in a category', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/products': [200, page([phone])],
      'GET /api/categories': [200, [phones, audio]],
      'POST /api/products': [201, { ...phoneInCategory, id: 5, name: 'Redmi Note 15' }],
    })
    renderApp('/admin/produits')

    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau produit' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Nom'), 'Redmi Note 15')
    await userEvent.click(within(dialog).getByLabelText('Catégorie', { selector: 'input' }))
    await userEvent.click(await within(dialog).findByRole('option', { name: 'Phones' }))
    await userEvent.type(within(dialog).getByLabelText('Prix (DH)'), '2899')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body)
      .toEqual({ name: 'Redmi Note 15', price: 2899, purchasePrice: null, minQuantity: 0, quantity: 0, categoryId: 3, description: null, published: true }))
  })

  it('shows each product category and filters the list by category, in the address too', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({
      'GET /api/products': [200, page([phoneInCategory])],
      'GET /api/categories': [200, [phones, audio]],
    })
    const { router } = renderApp('/admin/produits')

    expect(await screen.findByRole('cell', { name: 'Phones' })).toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Catégorie', { selector: 'input' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Audio' }))

    await waitFor(() => expect(router.state.location.search).toBe('?category=4'))
    await waitFor(() => expect(calls.some((c) => c.url.startsWith('/api/products?') && c.url.includes('categoryId=4'))).toBe(true))
  })

  it('lets an admin restock a product', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/products': [200, page([phone])],
      'POST /api/products/1/restock': [200, { ...phone, quantity: 13 }],
    })
    renderApp('/admin/produits')

    await userEvent.click(await screen.findByRole('button', { name: 'Actions pour Galaxy S26' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Réception de stock' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Quantité reçue'), '10')
    await userEvent.type(within(dialog).getByLabelText('Motif (facultatif)'), 'Delivery #42')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ajouter au stock' }))

    await waitFor(() => expect(calls.find((c) => c.url === '/api/products/1/restock')?.body)
      .toEqual({ quantity: 10, reason: 'Delivery #42' }))
  })

  it('shows a recent price drop with the old price struck through and the reduction', async () => {
    loggedInAs('CASHIER')
    mockApi({ 'GET /api/products': [200, page([reducedPhone, cable])], 'GET /api/categories': [200, []] })
    renderApp('/admin/produits')

    const row = (await screen.findByText('Galaxy S26')).closest('tr')!
    expect(within(row).getByText(/^-5\s%$/)).toBeInTheDocument()
    // The old price is struck through, and screen readers hear "Avant" before it
    expect(within(row).getByText(/^9\s999,00\sDH$/)).toHaveStyle({ textDecoration: 'line-through' })
    expect(within(row).getByText('Avant')).toBeInTheDocument()
    // No reduction, no struck price
    const cableRow = screen.getByText('USB-C Cable').closest('tr')!
    expect(within(cableRow).queryByText(/Avant/)).not.toBeInTheDocument()
  })

  it('shows the price history of a product to an admin', async () => {
    loggedInAs('ADMIN')
    mockApi({
      'GET /api/products': [200, page([reducedPhone])],
      'GET /api/categories': [200, []],
      'GET /api/products/1/price-history': [200, [
        { id: 4, oldPrice: 9999, newPrice: 9500, changedBy: 'admin', changedAt: '2026-09-20T08:00:00Z' },
      ]],
    })
    renderApp('/admin/produits')

    await userEvent.click(await screen.findByRole('button', { name: 'Actions pour Galaxy S26' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Historique des prix' }))
    const dialog = await screen.findByRole('dialog')

    expect(await within(dialog).findByText(/^9\s500,00\sDH$/)).toBeInTheDocument()
    expect(within(dialog).getByText(/^9\s999,00\sDH$/)).toBeInTheDocument()
    expect(within(dialog).getByText('admin')).toBeInTheDocument()
  })

  it("shows each product's cover picture next to its name", async () => {
    loggedInAs('CASHIER')
    mockApi({ 'GET /api/products': [200, page([phoneWithPictures, cable])], 'GET /api/categories': [200, []] })
    const { container } = renderApp('/admin/produits')

    await screen.findByText('Galaxy S26')
    expect(container.querySelector('img[src="/api/images/8"]')).toBeInTheDocument()
    // Only the cover is shown in the list, and a product without pictures gets a placeholder
    expect(container.querySelector('img[src="/api/images/9"]')).not.toBeInTheDocument()
    expect(within(screen.getByText('USB-C Cable').closest('tr')!).queryByRole('presentation')).not.toBeInTheDocument()
  })

  it('lets an admin add pictures, shrunk before sending, and choose the cover', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/products': [200, page([phoneWithPictures])],
      'GET /api/categories': [200, []],
      'GET /api/products/1': [200, phoneWithPictures],
      'POST /api/products/1/images': [201, picture(10)],
      'PUT /api/products/1/images/9/cover': [200, [picture(9), picture(8)]],
    })
    renderApp('/admin/produits')

    await userEvent.click(await screen.findByRole('button', { name: 'Actions pour Galaxy S26' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Photos' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByAltText('Photo 1 de Galaxy S26')).toHaveAttribute('src', '/api/images/8')
    expect(within(dialog).getByText('Couverture')).toBeInTheDocument()

    const photo = new File(['photo'], 'photo.png', { type: 'image/png' })
    await userEvent.upload(dialog.querySelector('input[type="file"]')!, photo)
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    expect(prepareImage).toHaveBeenCalledWith(photo)
    const sent = calls.find((c) => c.method === 'POST')!.body as FormData
    expect(sent.get('file')).toBeInstanceOf(Blob)

    await userEvent.click(within(dialog).getByRole('button', { name: 'Utiliser la photo 2 comme couverture' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.url === '/api/products/1/images/9/cover')).toBe(true))
  })

  it('lets an admin hide a product from the online shop, and marks it in the list', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/products': [200, page([{ ...phone, published: true }, { ...cable, published: false }])],
      'GET /api/categories': [200, []],
      'PUT /api/products/1': [200, { ...phone, published: false }],
    })
    renderApp('/admin/produits')

    expect(within((await screen.findByText('USB-C Cable')).closest('tr')!).getByText('Masqué de la boutique')).toBeInTheDocument()
    expect(within(screen.getByText('Galaxy S26').closest('tr')!).queryByText('Masqué de la boutique')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Actions pour Galaxy S26' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Modifier' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('switch', { name: /Afficher dans la boutique en ligne/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({ published: false }))
  })

  it('shows no management actions to a cashier', async () => {
    loggedInAs('CASHIER')
    mockApi({ 'GET /api/products': [200, page([phone])] })
    renderApp('/admin/produits')

    expect(await screen.findByText('Galaxy S26')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nouveau produit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Actions pour Galaxy S26' })).not.toBeInTheDocument()
  })
})

describe('new sale', () => {
  const shop = {
    'GET /api/customers': [200, page([ahmed])] as [number, unknown],
    'GET /api/products': [200, page([phone, cable])] as [number, unknown],
  }

  async function fillCart() {
    await userEvent.click(await screen.findByLabelText('Client', { selector: 'input' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Ahmed (ahmed@test.com)' }))
    await userEvent.click(screen.getByLabelText('Ajouter un produit', { selector: 'input' }))
    await userEvent.click(await screen.findByRole('option', { name: /Galaxy S26/ }))
    await userEvent.click(screen.getByLabelText('Ajouter un produit', { selector: 'input' }))
    await userEvent.click(await screen.findByRole('option', { name: /USB-C Cable/ }))
    await userEvent.clear(screen.getByLabelText('Quantité de USB-C Cable'))
    await userEvent.type(screen.getByLabelText('Quantité de USB-C Cable'), '2')
  }

  it('records the whole sale in one request and shows the total', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({
      ...shop,
      'POST /api/sales': [201, { id: 42, customer: { id: 7, name: 'Ahmed' }, saleDate: '2026-09-30T10:00:00Z', items: [{}, {}], total: 9599.8 }],
    })
    renderApp('/admin/caisse')

    await fillCart()
    expect(screen.getByText(/Total : 9\s599,80\sDH/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Encaisser' }))

    expect(await screen.findByText('Vente n° 42 enregistrée')).toBeInTheDocument()
    const sales = calls.filter((c) => c.method === 'POST' && c.url === '/api/sales')
    expect(sales).toHaveLength(1)
    expect(sales[0].body).toEqual({ customerId: 7, paymentMethod: 'CASH', items: [{ productId: 1, quantity: 1 }, { productId: 2, quantity: 2 }] })
    expect(calls.some((c) => c.url === '/api/sale-items')).toBe(false)
  })

  it('keeps the cart and explains why when the API refuses the sale', async () => {
    loggedInAs('CASHIER')
    mockApi({ ...shop, 'POST /api/sales': [409, { error: "Not enough stock for product 'Galaxy S26': 0 available, 1 requested" }] })
    renderApp('/admin/caisse')

    await fillCart()
    await userEvent.click(screen.getByRole('button', { name: 'Encaisser' }))

    expect(await screen.findByText("Not enough stock for product 'Galaxy S26': 0 available, 1 requested")).toBeInTheDocument()
    expect(screen.getByLabelText('Quantité de USB-C Cable')).toBeInTheDocument()
  })

  it('says why the customer list is empty when the API fails', async () => {
    loggedInAs('CASHIER')
    mockApi({ ...shop, 'GET /api/customers': [500, { error: 'Internal server error' }] })
    renderApp('/admin/caisse')

    await userEvent.click(await screen.findByLabelText('Client', { selector: 'input' }))

    expect(await screen.findByText('Chargement impossible : Internal server error')).toBeInTheDocument()
  })

  it('opens the till in focus mode: no menu, a way back, the account controls', async () => {
    loggedInAs('CASHIER')
    mockApi(shop)
    renderApp('/admin/caisse')

    expect(await screen.findByRole('heading', { name: 'Nouvelle vente' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Menu principal' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ventes' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à la gestion' })).toHaveAttribute('href', '/admin')
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeInTheDocument()
    // The cursor starts in the product search, ready for the first product
    await waitFor(() => expect(screen.getByLabelText('Ajouter un produit', { selector: 'input' })).toHaveFocus())
  })

  it('completes the sale with F9, even while the cursor is in a field', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({ ...shop, 'POST /api/sales': [201, { id: 43, items: [], total: 9599.8 }] })
    renderApp('/admin/caisse')
    await fillCart()

    await userEvent.keyboard('{F9}')

    await waitFor(() => expect(calls.filter((c) => c.method === 'POST' && c.url === '/api/sales')).toHaveLength(1))
    expect(await screen.findByText('Vente n° 43 enregistrée')).toBeInTheDocument()
  })

  it('does nothing on F9 while the cart is empty', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi(shop)
    renderApp('/admin/caisse')
    await screen.findByLabelText('Ajouter un produit', { selector: 'input' })

    await userEvent.keyboard('{F9}')

    expect(screen.getByRole('button', { name: 'Encaisser' })).toBeDisabled()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('sells to a walk-in customer, paid by card, and offers the receipt', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({ ...shop, 'POST /api/sales': [201, { id: 44, customer: null, items: [{}], total: 49.9, paymentMethod: 'CARD' }] })
    renderApp('/admin/caisse')
    await userEvent.click(await screen.findByLabelText('Ajouter un produit', { selector: 'input' }))
    await userEvent.click(await screen.findByRole('option', { name: /USB-C Cable/ }))
    await userEvent.click(screen.getByText('Carte'))

    await userEvent.click(screen.getByRole('button', { name: 'Encaisser' }))

    expect(await screen.findByText('Vente n° 44 enregistrée')).toBeInTheDocument()
    const sale = calls.find((c) => c.method === 'POST' && c.url === '/api/sales')
    expect(sale?.body).toEqual({ customerId: null, paymentMethod: 'CARD', items: [{ productId: 2, quantity: 1 }] })
    expect(screen.getByRole('link', { name: 'Imprimer le ticket' })).toHaveAttribute('href', '/admin/ticket/44')
  })

  it('shows a receipt with the lines, the total and how it was paid', async () => {
    loggedInAs('CASHIER')
    mockApi({
      'GET /api/sales/44': [200, {
        id: 44, customer: null, saleDate: '2026-10-24T10:00:00Z', total: 99.8, paymentMethod: 'TRANSFER', channel: 'STORE', status: 'COMPLETED',
        items: [{ id: 1, saleId: 44, product: { id: 2, name: 'USB-C Cable' }, quantity: 2, unitPrice: 49.9, lineTotal: 99.8 }],
      }],
    })
    renderApp('/admin/ticket/44')

    expect(await screen.findByRole('article', { name: 'Ticket n° 44' })).toBeInTheDocument()
    expect(screen.getByText(/2 × USB-C Cable/)).toBeInTheDocument()
    expect(screen.getByText('Payé : Virement')).toBeInTheDocument()
    expect(screen.queryByText(/Client :/)).not.toBeInTheDocument()
  })

  it('puts the cursor back in the product search with F2', async () => {
    loggedInAs('CASHIER')
    mockApi(shop)
    renderApp('/admin/caisse')
    await userEvent.click(await screen.findByLabelText('Client', { selector: 'input' }))
    expect(screen.getByLabelText('Client', { selector: 'input' })).toHaveFocus()

    await userEvent.keyboard('{F2}')

    expect(screen.getByLabelText('Ajouter un produit', { selector: 'input' })).toHaveFocus()
  })

  it('asks before leaving the till with a sale in progress', async () => {
    loggedInAs('CASHIER')
    mockApi({ ...shop, 'GET /api/products/low-stock': [200, page([])] })
    const { router } = renderApp('/admin/caisse')
    await userEvent.click(await screen.findByLabelText('Ajouter un produit', { selector: 'input' }))
    await userEvent.click(await screen.findByRole('option', { name: /USB-C Cable/ }))

    await userEvent.click(screen.getByRole('link', { name: 'Retour à la gestion' }))
    const dialog = await screen.findByRole('dialog', { name: 'Quitter la caisse ?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rester sur la caisse' }))
    expect(router.state.location.pathname).toBe('/admin/caisse')
    expect(screen.getByLabelText('Quantité de USB-C Cable')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Retour à la gestion' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Abandonner la vente et quitter' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
  })

  it('leaves the till without asking when no sale is in progress', async () => {
    loggedInAs('CASHIER')
    mockApi({ ...shop, 'GET /api/products/low-stock': [200, page([])] })
    const { router } = renderApp('/admin/caisse')

    await userEvent.click(await screen.findByRole('link', { name: 'Retour à la gestion' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('tells the cashier when a product price was just reduced', async () => {
    loggedInAs('CASHIER')
    mockApi({ ...shop, 'GET /api/products': [200, page([reducedPhone])] })
    renderApp('/admin/caisse')

    await userEvent.click(await screen.findByLabelText('Ajouter un produit', { selector: 'input' }))

    expect(await screen.findByRole('option', { name: /Galaxy S26 · 9\s500,00\sDH \(avant 9\s999,00\sDH\)/ })).toBeInTheDocument()
  })
})

describe('categories', () => {
  it('lets an admin add a category, showing a duplicate name under the field', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/categories': [200, [phones]],
      'POST /api/categories': [409, { error: "A category named 'phones' already exists" }],
    })
    renderApp('/admin/categories')

    await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle catégorie' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Nom'), 'phones')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ajouter la catégorie' }))

    expect(await within(dialog).findByText("A category named 'phones' already exists")).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ name: 'phones' })
  })

  it('asks before deleting a category, and keeps it when the API refuses', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/categories': [200, [phones]],
      'DELETE /api/categories/3': [409, { error: "Category 'Phones' cannot be deleted: it has 1 product(s)" }],
    })
    renderApp('/admin/categories')

    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer Phones' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Supprimer' }))

    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.url === '/api/categories/3')).toBe(true))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('cell', { name: 'Phones' })).toBeInTheDocument()
  })

  it('opens the products of a category from its product count', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/categories': [200, [phones]],
      'GET /api/products': [200, page([phoneInCategory])],
    })
    const { router } = renderApp('/admin/categories')

    await userEvent.click(await screen.findByRole('link', { name: '1 produit' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/produits'))
    expect(router.state.location.search).toBe('?category=3')
    await waitFor(() => expect(calls.some((c) => c.url.startsWith('/api/products?') && c.url.includes('categoryId=3'))).toBe(true))
  })

  it('keeps cashiers out of category management', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({ 'GET /api/products/low-stock': [200, page([])] })
    const { router } = renderApp('/admin/categories')

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
    expect(screen.queryByRole('link', { name: 'Catégories' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.url.startsWith('/api/categories'))).toBe(false)
  })
})

describe('online orders', () => {
  const summary = {
    id: 21, orderNumber: 'TS-7K3F9Q', status: 'NEW', placedAt: '2026-10-06T19:30:00Z', customerName: 'Imane Alaoui',
    phone: '+212611223344', city: 'Rabat', itemCount: 2, total: 129.8,
  }
  const detail = {
    id: 21, orderNumber: 'TS-7K3F9Q', status: 'NEW', placedAt: '2026-10-06T19:30:00Z', customerId: 9,
    delivery: { name: 'Imane Alaoui', phone: '+212611223344', city: 'Rabat', address: '14 avenue Mohammed V', note: 'Call first' },
    items: [{ id: 5, saleId: 21, product: { id: 2, name: 'USB-C Cable' }, quantity: 2, unitPrice: 49.9, lineTotal: 99.8 }],
    subtotal: 99.8, deliveryFee: 30, total: 129.8,
    history: [{ status: 'NEW', note: 'Ordered online', changedBy: 'online shop', changedAt: '2026-10-06T19:30:00Z' }],
    nextStatuses: ['CONFIRMED', 'CANCELLED'],
  }

  it('lists the orders to confirm and confirms one after the call', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({
      'GET /api/orders': [200, page([summary])],
      'GET /api/orders/counts': [200, { NEW: 1, CONFIRMED: 0, SHIPPED: 0 }],
      'GET /api/orders/21': [200, detail],
      'POST /api/orders/21/status': [200, { ...detail, status: 'CONFIRMED', nextStatuses: ['SHIPPED', 'CANCELLED'] }],
    })
    renderApp('/admin/commandes')

    // The menu says how many orders wait for a call
    expect(await screen.findByLabelText('1 à confirmer')).toBeInTheDocument()
    await userEvent.click(await screen.findByText('TS-7K3F9Q'))
    const panel = await screen.findByRole('dialog')
    expect(within(panel).getByRole('link', { name: /\+212611223344/ })).toHaveAttribute('href', 'tel:+212611223344')
    expect(within(panel).getByText('Note : Call first')).toBeInTheDocument()

    await userEvent.click(within(panel).getByRole('button', { name: 'Confirmer (client appelé)' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ status: 'CONFIRMED', note: null }))
    expect(calls.some((c) => c.url.startsWith('/api/orders?') && c.url.includes('status=NEW'))).toBe(true)
    // Every call carries the token, the menu's count included (it's asked for before the page loads)
    expect(calls.every((c) => c.auth === 'Bearer token-123')).toBe(true)
  })

  it('cancels an order with a note', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/orders': [200, page([summary])],
      'GET /api/orders/counts': [200, { NEW: 1 }],
      'GET /api/orders/21': [200, detail],
      'POST /api/orders/21/status': [200, { ...detail, status: 'CANCELLED', nextStatuses: [] }],
    })
    renderApp('/admin/commandes')

    await userEvent.click(await screen.findByText('TS-7K3F9Q'))
    const panel = await screen.findByRole('dialog')
    await userEvent.type(within(panel).getByLabelText('Note'), 'Wrong address')
    await userEvent.click(within(panel).getByRole('button', { name: 'Annuler la commande' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ status: 'CANCELLED', note: 'Wrong address' }))
  })

  it('marks online orders in the sales list, which are cancelled from the orders page instead', async () => {
    loggedInAs('ADMIN')
    const online = { id: 21, customer: { id: 9, name: 'Imane Alaoui' }, saleDate: '2026-10-06T19:30:00Z', items: [], total: 99.8,
      channel: 'ONLINE', status: 'DELIVERED', orderNumber: 'TS-7K3F9Q' }
    const counter = { ...online, id: 20, customer: { id: 7, name: 'Ahmed' }, channel: 'STORE', status: 'COMPLETED', orderNumber: null }
    mockApi({ 'GET /api/sales': [200, page([online, counter])] })
    renderApp('/admin/ventes')

    expect(await screen.findByText('En ligne · Livrée')).toBeInTheDocument()
    expect(screen.getByText('Comptoir')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Imane Alaoui'))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText(/se gère dans le menu Commandes/)).toBeInTheDocument()
    expect(within(drawer).queryByRole('button', { name: 'Annuler cette vente' })).not.toBeInTheDocument()
  })
})

describe('customers and users', () => {
  it('shows a duplicate email under the email field', async () => {
    loggedInAs('CASHIER')
    mockApi({
      'GET /api/customers': [200, page([ahmed])],
      'POST /api/customers': [409, { error: 'Email ahmed@test.com is already used by another customer' }],
    })
    renderApp('/admin/clients')

    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau client' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Nom'), 'Ahmed 2')
    await userEvent.type(within(dialog).getByLabelText('E-mail (facultatif)'), 'ahmed@test.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ajouter le client' }))

    expect(await within(dialog).findByText('Email ahmed@test.com is already used by another customer')).toBeInTheDocument()
  })

  it('groups the menu, and hides the groups a cashier has nothing to open in', async () => {
    loggedInAs('CASHIER')
    mockApi({ 'GET /api/customers': [200, page([])] })
    renderApp('/admin/clients')

    const menu = await screen.findByRole('navigation', { name: 'Menu principal' })
    for (const group of ['Vente', 'Catalogue', 'Stock', 'Pilotage']) {
      expect(within(menu).getByText(group, { selector: '.ts-nav-group-label' })).toBeInTheDocument()
    }
    expect(within(menu).queryByText('Administration')).not.toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'Clients' })).toHaveAttribute('data-active')
    // "Sales" is only active on the sales list itself
    expect(within(menu).getByRole('link', { name: 'Ventes' })).not.toHaveAttribute('data-active')
  })

  it('keeps cashiers out of user management', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({ 'GET /api/products/low-stock': [200, page([])] })
    const { router } = renderApp('/admin/utilisateurs')

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
    expect(screen.queryByRole('link', { name: 'Utilisateurs' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.url.startsWith('/api/users'))).toBe(false)
  })

  it('lets an admin create a cashier account', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/users': [200, page([{ id: 1, username: 'admin', role: 'ADMIN', enabled: true }])],
      'POST /api/users': [201, { id: 2, username: 'sara', role: 'CASHIER', enabled: true }],
    })
    renderApp('/admin/utilisateurs')

    expect(await screen.findByText('(vous)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Nouvel utilisateur' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Identifiant'), 'sara')
    await userEvent.type(within(dialog).getByLabelText('Mot de passe'), 'sara-password-1')
    await userEvent.click(within(dialog).getByRole('button', { name: "Créer l'utilisateur" }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body)
      .toEqual({ username: 'sara', password: 'sara-password-1', role: 'CASHIER' }))
  })

  it('lets an admin set a new password for someone else, not for themselves', async () => {
    loggedInAs('ADMIN')
    const calls = mockApi({
      'GET /api/users': [200, page([
        { id: 1, username: 'admin', role: 'ADMIN', enabled: true },
        { id: 2, username: 'sara', role: 'CASHIER', enabled: true },
      ])],
      'PUT /api/users/2/password': [204, null],
    })
    renderApp('/admin/utilisateurs')

    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau mot de passe pour sara' }))
    expect(screen.queryByRole('button', { name: 'Nouveau mot de passe pour admin' })).not.toBeInTheDocument()
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Nouveau mot de passe'), 'new-sara-password')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Définir le mot de passe' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ password: 'new-sara-password' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('lets a cashier change their own password and keeps the session with the new token', async () => {
    loggedInAs('CASHIER')
    const calls = mockApi({
      'GET /api/products/low-stock': [200, page([])],
      'POST /api/auth/password': [200, { accessToken: 'token-456', tokenType: 'Bearer', expiresIn: 28800 }],
    })
    renderApp('/admin')

    await userEvent.click(await screen.findByRole('button', { name: 'Changer mon mot de passe' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Mot de passe actuel'), 'sara-password-1')
    await userEvent.type(within(dialog).getByLabelText('Nouveau mot de passe'), 'sara-password-2')
    await userEvent.type(within(dialog).getByLabelText('Nouveau mot de passe (encore)'), 'sara-password-2')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Changer le mot de passe' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const sent = calls.find((c) => c.url === '/api/auth/password')
    expect(sent?.body).toEqual({ currentPassword: 'sara-password-1', newPassword: 'sara-password-2' })
    expect(sent?.auth).toBe('Bearer token-123')
    // The old token no longer works on the API: the session now holds the new one
    expect(JSON.parse(localStorage.getItem('stock-api.session') ?? '{}')).toMatchObject({ token: 'token-456', username: 'sara' })
  })

  it('shows a wrong current password under its field', async () => {
    loggedInAs('CASHIER')
    mockApi({
      'GET /api/products/low-stock': [200, page([])],
      'POST /api/auth/password': [400, { errors: { currentPassword: 'Le mot de passe actuel est incorrect' } }],
    })
    renderApp('/admin')

    await userEvent.click(await screen.findByRole('button', { name: 'Changer mon mot de passe' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Mot de passe actuel'), 'not-my-password')
    await userEvent.type(within(dialog).getByLabelText('Nouveau mot de passe'), 'sara-password-2')
    await userEvent.type(within(dialog).getByLabelText('Nouveau mot de passe (encore)'), 'sara-password-3')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Changer le mot de passe' }))
    // Checked in the browser first: the two new passwords must match
    expect(await within(dialog).findByText('Les deux mots de passe sont différents')).toBeInTheDocument()

    await userEvent.clear(within(dialog).getByLabelText('Nouveau mot de passe (encore)'))
    await userEvent.type(within(dialog).getByLabelText('Nouveau mot de passe (encore)'), 'sara-password-2')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Changer le mot de passe' }))

    expect(await within(dialog).findByText('Le mot de passe actuel est incorrect')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('stock-api.session') ?? '{}')).toMatchObject({ token: 'token-123' })
  })
})
