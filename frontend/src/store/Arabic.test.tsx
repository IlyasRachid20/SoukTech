import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, renderApp } from '../test/render'
import { formatDateTime, formatMoney } from '../utils/format'

// The language is chosen when the app starts, from what the visitor chose before: set before any import
vi.hoisted(() => window.localStorage.setItem('souktech.language', 'ar'))

const phones = { id: 1, slug: 'phones', name: 'Phones' }
const galaxy = {
  id: 1, slug: 'galaxy-s26', name: 'Galaxy S26', category: phones, price: 9500, previousPrice: 9999,
  availability: 'IN_STOCK', onlyLeft: null, maxQuantity: 10, imageUrl: '/api/images/1',
}
const iphone = {
  id: 2, slug: 'iphone-17', name: 'iPhone 17', category: phones, price: 12900, previousPrice: null,
  availability: 'FEW_LEFT', onlyLeft: 2, maxQuantity: 2, imageUrl: '/api/images/2',
}
const categories = [{ ...phones, productCount: 3, imageUrl: '/api/images/1' }]
const shopApi = {
  'GET /api/shop/categories': [200, categories] as [number, unknown],
  'GET /api/shop/home': [200, { categories, deals: [galaxy], bestSellers: [iphone] }] as [number, unknown],
  'GET /api/shop/products': [200, { content: [galaxy, iphone], page: { size: 12, number: 0, totalElements: 2, totalPages: 1 } }] as [number, unknown],
}

describe('online shop in Arabic', () => {
  it('reads right to left, in Arabic, with prices in dirhams', async () => {
    mockApi(shopApi)
    renderApp('/')

    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    expect(await screen.findByRole('heading', { name: /هواتف وإكسسوارات/ })).toBeInTheDocument()
    // Money: "درهم" (never "دراهم"), digits 0-9, French-style grouping
    const deals = (await screen.findByRole('heading', { name: 'العروض' })).closest('section')!
    expect(within(deals).getByText(/9\s500,00\sدرهم/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/\bDH\b|دراهم/)
    expect(screen.getByRole('button', { name: 'أضف Galaxy S26 إلى السلة' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'أضف iPhone 17 إلى السلة' })).toBeInTheDocument()
    expect(screen.getByText('بقي منه 2 فقط')).toBeInTheDocument()
  })

  it('writes money in dirhams and dates with Arabic month names, digits 0-9', () => {
    expect(formatMoney(9500)).toMatch(/^9\s500,00\sدرهم$/)
    // "درهم" whatever the number, never the plural "دراهم"
    expect(formatMoney(1)).toMatch(/^1,00\sدرهم$/)
    expect(formatMoney(3)).toMatch(/^3,00\sدرهم$/)
    const date = formatDateTime('2026-10-28T12:09:00Z')
    expect(date).toMatch(/أكتوبر/)
    expect(date).not.toMatch(/[\u0660-\u0669]/)
  })

  it('offers French, written in French', async () => {
    mockApi(shopApi)
    renderApp('/')
    const french = await screen.findAllByRole('button', { name: 'التبديل إلى اللغة الفرنسية' })
    expect(french[0]).toHaveTextContent('Français')
    expect(french[0]).toHaveAttribute('lang', 'fr')
  })

  it('remembers the choice and reloads the page when the language changes', async () => {
    mockApi(shopApi)
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, href: 'http://localhost:3000/', reload, assign: reload })
    renderApp('/')

    await userEvent.click((await screen.findAllByRole('button', { name: 'التبديل إلى اللغة الفرنسية' }))[0])
    expect(window.localStorage.getItem('souktech.language')).toBe('fr')
    expect(reload).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('adds to the cart and counts items in Arabic', async () => {
    mockApi(shopApi)
    renderApp('/')
    await userEvent.click(await screen.findByRole('button', { name: 'أضف Galaxy S26 إلى السلة' }))
    expect(await screen.findByRole('dialog', { name: 'سلتكم (1)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'السلة، منتج واحد' })).toBeInTheDocument()
  })
})
