import { describe, expect, it } from 'vitest'
import { daysAgo, formatActor, formatCompact, formatDay, formatMoney, percentChange, reductionPercent, signed } from './format'

describe('format', () => {
  // French formats use no-break spaces: a narrow one (U+202F) between thousands, and a normal one
  // (U+00A0) before "DH" or "k", so an amount never splits across two lines. Compared as plain spaces
  const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

  it('formats money the French way, in DH with 2 decimals', () => {
    expect(plain(formatMoney(9500))).toBe('9 500,00 DH')
    expect(plain(formatMoney(49.9))).toBe('49,90 DH')
    // Never split between the amount and "DH"
    expect(formatMoney(49.9)).toContain('\u00a0DH')
  })

  it('shows report days as they are, without shifting them to another time zone', () => {
    expect(formatDay('2026-09-10')).toBe('10 sept.')
  })

  it('shortens amounts for chart axes', () => {
    expect(plain(formatCompact(36000))).toBe('36 k')
    expect(plain(formatCompact(1500))).toBe('1,5 k')
    expect(formatCompact(0)).toBe('0')
  })

  it('rounds price reductions to whole percents', () => {
    expect(reductionPercent(9500, 9999)).toBe(5)
    expect(reductionPercent(129, 149)).toBe(13)
  })

  it("names who made a change, in French for the API's own names", () => {
    expect(formatActor('online shop')).toBe('Boutique en ligne')
    expect(formatActor('system')).toBe('Automatique')
    expect(formatActor('sara')).toBe('sara')
  })

  it('signs stock changes', () => {
    expect(signed(5)).toBe('+5')
    expect(signed(-3)).toBe('-3')
    expect(signed(0)).toBe('0')
  })

  it('computes dates n days back, today included', () => {
    const today = new Date(2026, 8, 30)
    expect(daysAgo(0, today)).toBe('2026-09-30')
    expect(daysAgo(29, today)).toBe('2026-09-01')
    expect(daysAgo(30, today)).toBe('2026-08-31')
  })

  it('compares with the previous period in whole percent, and has nothing to say without one', () => {
    expect(percentChange(120, 100)).toBe(20)
    expect(percentChange(75, 100)).toBe(-25)
    expect(percentChange(50, 0)).toBeNull()
    expect(percentChange(50, undefined)).toBeNull()
  })
})
