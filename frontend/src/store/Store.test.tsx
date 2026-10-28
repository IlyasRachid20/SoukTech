import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, renderApp } from '../test/render'
import { CART_KEY, type CartLine } from './cart/useCart'

const page = <T,>(content: T[]) => ({ content, page: { size: 12, number: 0, totalElements: content.length, totalPages: 1 } })
const phones = { id: 1, slug: 'phones', name: 'Phones' }
const protection = { id: 4, slug: 'protection', name: 'Protection' }
const galaxy = {
  id: 1, slug: 'galaxy-s26', name: 'Galaxy S26', category: phones, price: 9500, previousPrice: 9999,
  availability: 'IN_STOCK', onlyLeft: null, maxQuantity: 10, imageUrl: '/api/images/1',
}
const phoneCase = {
  id: 8, slug: 'phone-case', name: 'Phone Case', category: protection, price: 129, previousPrice: null,
  availability: 'FEW_LEFT', onlyLeft: 2, maxQuantity: 2, imageUrl: null,
}
const iphone = {
  id: 2, slug: 'iphone-17', name: 'iPhone 17', category: phones, price: 12900, previousPrice: null,
  availability: 'OUT_OF_STOCK', onlyLeft: null, maxQuantity: 0, imageUrl: '/api/images/2',
}
const categories = [
  { ...phones, productCount: 3, imageUrl: '/api/images/1' },
  { ...protection, productCount: 2, imageUrl: null },
]
const shopApi = {
  'GET /api/shop/categories': [200, categories] as [number, unknown],
  'GET /api/shop/home': [200, { categories, deals: [galaxy], bestSellers: [phoneCase, iphone] }] as [number, unknown],
  'GET /api/shop/products': [200, page([galaxy, iphone])] as [number, unknown],
}
const savedCart = (): CartLine[] => JSON.parse(localStorage.getItem(CART_KEY) ?? '[]')

describe('online shop', () => {
  it('shows the home page to any visitor, without logging in', async () => {
    const calls = mockApi(shopApi)
    renderApp('/')

    expect(await screen.findByRole('heading', { name: /Téléphones et accessoires/ })).toBeInTheDocument()
    const deals = (await screen.findByRole('heading', { name: 'Offres' })).closest('section')!
    expect(within(deals).getByText('Galaxy S26')).toBeInTheDocument()
    expect(within(deals).getByText(/^-5\s%$/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Protection 2 produits/ })).toHaveAttribute('href', '/boutique?category=protection')
    // Only the public catalog is called, and without a token
    expect(calls.every((c) => c.url.startsWith('/api/shop/') && c.auth === null)).toBe(true)
  })

  it('shows the shape of the page while it loads, then the page', async () => {
    // A server that never answers: the page keeps showing its loading state
    globalThis.fetch = (() => new Promise(() => {})) as typeof fetch
    for (const url of ['/', '/boutique', '/p/1-galaxy-s26']) {
      const { unmount } = renderApp(url)
      expect(await screen.findByRole('status')).toHaveTextContent('Chargement…')
      // No spinner: grey boxes in the shape of the content
      expect(document.querySelector('.mantine-Loader-root')).toBeNull()
      expect(document.querySelectorAll('.mantine-Skeleton-root').length).toBeGreaterThan(3)
      unmount()
    }

    // And the real content takes its place when the data arrives
    mockApi(shopApi)
    renderApp('/')
    expect(await screen.findByText('Galaxy S26')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('adds a product to the cart, and keeps the cart after a reload', async () => {
    mockApi(shopApi)
    const { unmount } = renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter Galaxy S26 au panier' }))

    const drawer = await screen.findByRole('dialog', { name: 'Votre panier (1)' })
    expect(within(drawer).getByText('Galaxy S26')).toBeInTheDocument()
    expect(within(drawer).getAllByText(/9\s500,00\sDH/).length).toBeGreaterThan(0)
    expect(savedCart()).toMatchObject([{ productId: 1, quantity: 1, price: 9500 }])

    unmount()
    renderApp('/')
    expect(await screen.findByRole('button', { name: 'Panier, 1 article' })).toBeInTheDocument()
  })

  it("can't add a product that's out of stock, or more than the shop allows", async () => {
    mockApi(shopApi)
    const { unmount } = renderApp('/boutique')
    expect(await screen.findByRole('button', { name: 'iPhone 17 est en rupture de stock' })).toBeDisabled()

    unmount()
    renderApp('/')
    // A product nobody can buy isn't offered as a best seller
    expect(await screen.findByRole('button', { name: 'Ajouter Phone Case au panier' })).toBeInTheDocument()
    expect(screen.queryByText('iPhone 17')).not.toBeInTheDocument()
    for (let i = 0; i < 3; i++) {
      await userEvent.click(screen.getByRole('button', { name: 'Ajouter Phone Case au panier' }))
    }
    // Only 2 left in the shop
    expect(savedCart()).toMatchObject([{ productId: 8, quantity: 2 }])
  })

  it('filters by category and sorts, keeping both in the address', async () => {
    const calls = mockApi(shopApi)
    const { router } = renderApp('/boutique?category=phones')

    expect(await screen.findByRole('heading', { name: 'Phones' })).toBeInTheDocument()
    await waitFor(() => expect(calls.some((c) => c.url.startsWith('/api/shop/products?') && c.url.includes('category=phones'))).toBe(true))

    await userEvent.click(screen.getByLabelText('Trier par', { selector: 'input' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Prix croissant' }))

    await waitFor(() => expect(router.state.location.search).toBe('?category=phones&sort=price%2Casc'))
    await waitFor(() => expect(calls.some((c) => c.url.includes('sort=price%2Casc'))).toBe(true))
  })

  it('opens a product at its readable address, with its pictures and a quantity to add', async () => {
    mockApi({
      ...shopApi,
      'GET /api/shop/products/1': [200, {
        ...galaxy, imageUrl: undefined, description: 'Triple camera',
        images: [{ id: 1, url: '/api/images/1', width: 800, height: 800 }, { id: 5, url: '/api/images/5', width: 800, height: 800 }],
      }],
    })
    const { router } = renderApp('/p/1')

    expect(await screen.findByRole('heading', { name: 'Galaxy S26' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/p/1-galaxy-s26'))
    expect(screen.getByText('Triple camera')).toBeInTheDocument()

    // Both pictures are in the gallery; choosing the second one marks it
    expect(screen.getByRole('region', { name: 'Photos : Galaxy S26' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voir la photo 2' }))
    expect(screen.getByRole('button', { name: 'Voir la photo 2' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.clear(screen.getByRole('textbox', { name: 'Quantité' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Quantité' }), '2')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter au panier' }))
    expect(savedCart()).toMatchObject([{ productId: 1, quantity: 2 }])
  })

  it('browses the pictures with the arrows and the keyboard, and enlarges one', async () => {
    mockApi({
      ...shopApi,
      'GET /api/shop/products/1': [200, {
        ...galaxy, imageUrl: undefined, description: null,
        images: [1, 5, 7].map((id) => ({ id, url: `/api/images/${id}`, width: 800, height: 800 })),
      }],
    })
    renderApp('/p/1-galaxy-s26')
    await screen.findByRole('heading', { name: 'Galaxy S26' })

    const gallery = screen.getByRole('region', { name: 'Photos : Galaxy S26' })
    expect(within(gallery).getAllByRole('group')).toHaveLength(3)
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Photo précédente' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Photo suivante' }))
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Voir la photo 2' })).toHaveAttribute('aria-pressed', 'true')

    // The arrow keys work once the gallery has the focus
    gallery.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('3 / 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Photo suivante' })).toBeDisabled()

    // Enter enlarges the picture on show, in a dialog with the same arrows
    await userEvent.keyboard('{Enter}')
    const dialog = await screen.findByRole('dialog', { name: 'Galaxy S26' })
    expect(within(dialog).getByRole('img', { name: 'Galaxy S26' })).toHaveAttribute('src', '/api/images/7')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Photo précédente' }))
    expect(within(dialog).getByRole('img', { name: 'Galaxy S26' })).toHaveAttribute('src', '/api/images/5')
  })

  it('shows a product with a single picture without gallery controls', async () => {
    mockApi({
      ...shopApi,
      'GET /api/shop/products/1': [200, {
        ...galaxy, imageUrl: undefined, description: null,
        images: [{ id: 1, url: '/api/images/1', width: 800, height: 800 }],
      }],
    })
    renderApp('/p/1-galaxy-s26')
    await screen.findByRole('heading', { name: 'Galaxy S26' })
    expect(screen.getByRole('img', { name: 'Galaxy S26' })).toHaveAttribute('src', '/api/images/1')
    expect(screen.queryByRole('button', { name: 'Photo suivante' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voir la photo 1' })).not.toBeInTheDocument()
  })

  it('offers to order a product on WhatsApp, with the product already in the message', async () => {
    mockApi({
      ...shopApi,
      'GET /api/shop/products/1': [200, { ...galaxy, slug: 'galaxy-s26', description: null, images: [] }],
    })
    renderApp('/p/1-galaxy-s26')

    const link = await screen.findByRole('link', { name: 'Commander par WhatsApp' })
    const url = new URL(link.getAttribute('href')!)
    expect(url.origin + url.pathname).toBe('https://wa.me/212600000000')
    expect(url.searchParams.get('text')).toContain('Galaxy S26')
    // The phone's quick bar has the shop's number too
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', expect.stringContaining('https://wa.me/'))
  })

  it("checks the cart against the shop's latest prices and stock", async () => {
    localStorage.setItem(CART_KEY, JSON.stringify([
      { productId: 1, quantity: 1, name: 'Galaxy S26', slug: 'galaxy-s26', price: 9999, imageUrl: null, maxQuantity: 10 },
      { productId: 99, quantity: 1, name: 'Old Charger', slug: 'old-charger', price: 99, imageUrl: null, maxQuantity: 5 },
    ]))
    const calls = mockApi({ ...shopApi, 'GET /api/shop/products': [200, page([galaxy])] })
    renderApp('/panier')

    // The price dropped since it was added, and one product left the shop
    expect(await screen.findByText(/9\s500,00\sDH l'unité/)).toBeInTheDocument()
    expect(screen.getByText("N'est plus disponible")).toBeInTheDocument()
    expect(screen.getByText('Retirez les produits qui ne sont plus disponibles pour continuer.')).toBeInTheDocument()
    expect(calls.some((c) => c.url.includes('ids=1%2C99'))).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: 'Retirer Old Charger' }))
    expect(screen.queryByText("N'est plus disponible")).not.toBeInTheDocument()
  })

  it('pins the total and the next step on a phone, instead of the quick bar', async () => {
    localStorage.setItem(CART_KEY, JSON.stringify([
      { productId: 8, quantity: 1, name: 'Phone Case', slug: 'phone-case', price: 129, imageUrl: null, maxQuantity: 2 },
    ]))
    mockApi({ ...shopApi, 'GET /api/shop/products': [200, page([phoneCase])], 'GET /api/shop/info': [200, { currency: 'MAD', deliveryFee: 30, freeDeliveryFrom: 500 }] })
    const { router } = renderApp('/panier')

    // 129 + 30 delivery
    const pinned = await screen.findByRole('link', { name: /^Commander, total 159,00\sDH$/ })
    expect(pinned).toHaveAttribute('href', '/commande')
    expect(screen.queryByRole('navigation', { name: 'Navigation rapide' })).not.toBeInTheDocument()

    await userEvent.click(pinned)
    await waitFor(() => expect(router.state.location.pathname).toBe('/commande'))
    expect(await screen.findByRole('button', { name: /^Passer la commande, total 159,00\sDH$/ })).toHaveAttribute('form', 'checkout-form')
    expect(screen.queryByRole('navigation', { name: 'Navigation rapide' })).not.toBeInTheDocument()
  })

  it('places an order paid cash on delivery, shows the confirmation and empties the cart', async () => {
    localStorage.setItem(CART_KEY, JSON.stringify([
      { productId: 8, quantity: 2, name: 'Phone Case', slug: 'phone-case', price: 129, imageUrl: null, maxQuantity: 2 },
    ]))
    const order = {
      orderNumber: 'TS-7K3F9Q', status: 'NEW', placedAt: '2026-10-06T10:00:00Z',
      items: [{ productId: 8, name: 'Phone Case', quantity: 2, unitPrice: 129, lineTotal: 258 }],
      subtotal: 258, deliveryFee: 30, total: 288,
      delivery: { name: 'Sara El Idrissi', phone: '+212612345678', city: 'Casablanca', address: '12 rue des Fleurs', note: null },
      history: [{ status: 'NEW', at: '2026-10-06T10:00:00Z' }],
    }
    const calls = mockApi({
      ...shopApi,
      'GET /api/shop/info': [200, { currency: 'MAD', deliveryFee: 30, freeDeliveryFrom: 500 }],
      'POST /api/shop/orders': [201, order],
    })
    const { router } = renderApp('/commande')

    // 258 DH of products: delivery is paid, and the page says how much more makes it free
    expect(await screen.findByText(/encore 242,00\sDH/)).toBeInTheDocument()
    // The total is in the summary, and again in the bar pinned on a phone
    expect(screen.getAllByText(/288,00\sDH/)).toHaveLength(2)
    await userEvent.type(screen.getByLabelText('Nom complet'), 'Sara El Idrissi')
    await userEvent.type(screen.getByLabelText(/^Téléphone/), '06 12 34 56 78')
    await userEvent.type(screen.getByLabelText('Ville'), 'Casablanca')
    await userEvent.type(screen.getByLabelText('Adresse'), '12 rue des Fleurs')
    await userEvent.click(screen.getByRole('button', { name: 'Passer la commande' }))

    expect(await screen.findByRole('heading', { name: 'Merci, Sara !' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/commande/TS-7K3F9Q')
    expect(savedCart()).toEqual([])
    // Only product ids and quantities are sent: prices come from the database
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Sara El Idrissi', phone: '06 12 34 56 78', city: 'Casablanca', address: '12 rue des Fleurs', note: '',
      items: [{ productId: 8, quantity: 2 }],
    })
  })

  it('keeps the cart and explains why when an order is refused', async () => {
    localStorage.setItem(CART_KEY, JSON.stringify([
      { productId: 8, quantity: 2, name: 'Phone Case', slug: 'phone-case', price: 129, imageUrl: null, maxQuantity: 2 },
    ]))
    mockApi({
      ...shopApi,
      'GET /api/shop/info': [200, { currency: 'MAD', deliveryFee: 30, freeDeliveryFrom: 500 }],
      'POST /api/shop/orders': [409, { error: 'Not enough stock for Phone Case: lower the quantity or remove it from your cart' }],
    })
    renderApp('/commande')

    await userEvent.type(await screen.findByLabelText('Nom complet'), 'Sara')
    await userEvent.type(screen.getByLabelText(/^Téléphone/), '0612345678')
    await userEvent.type(screen.getByLabelText('Ville'), 'Rabat')
    await userEvent.type(screen.getByLabelText('Adresse'), '1 avenue X')
    await userEvent.click(screen.getByRole('button', { name: 'Passer la commande' }))

    expect(await screen.findByText('Not enough stock for Phone Case: lower the quantity or remove it from your cart')).toBeInTheDocument()
    expect(savedCart()).toHaveLength(1)
  })

  it('tracks an order with its number and the phone used', async () => {
    const calls = mockApi({
      ...shopApi,
      'POST /api/shop/orders/track': [200, {
        orderNumber: 'TS-7K3F9Q', status: 'SHIPPED', placedAt: '2026-10-06T10:00:00Z',
        items: [{ productId: 8, name: 'Phone Case', quantity: 1, unitPrice: 129, lineTotal: 129 }],
        subtotal: 129, deliveryFee: 30, total: 159,
        delivery: { name: 'Sara', phone: '+212612345678', city: 'Rabat', address: '1 avenue X', note: null },
        history: [{ status: 'NEW', at: '2026-10-06T10:00:00Z' }, { status: 'CONFIRMED', at: '2026-10-06T11:00:00Z' },
          { status: 'SHIPPED', at: '2026-10-07T09:00:00Z' }],
      }],
    })
    // Opened from a saved link: the order isn't shown before the phone is given
    renderApp('/commande/TS-7K3F9Q')

    expect(await screen.findByLabelText('Numéro de commande')).toHaveValue('TS-7K3F9Q')
    await userEvent.type(screen.getByLabelText('Téléphone'), '0612345678')
    await userEvent.click(screen.getByRole('button', { name: 'Voir ma commande' }))

    expect(await screen.findByText('En route')).toBeInTheDocument()
    expect(screen.getByText(/159,00\sDH/)).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ orderNumber: 'TS-7K3F9Q', phone: '0612345678' })
  })

  it('shows a not-found page for unknown addresses', async () => {
    mockApi(shopApi)
    renderApp('/nothing-here')

    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à la boutique' })).toHaveAttribute('href', '/boutique')
  })
})
