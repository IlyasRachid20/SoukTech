import { DATE_LOCALE, LANGUAGE, LOCALE, t } from '../i18n'

// Display helpers. Prices in the API are plain numbers in dirhams.
// Shown as "9 500,00 DH", as Moroccan shops write them (docs/DESIGN.md); exports and the API keep "MAD"
export const CURRENCY_LABEL = LANGUAGE === 'ar' ? 'درهم' : 'DH'

const amount = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const integer = new Intl.NumberFormat(LOCALE)
// Arabic names the month in full ("28 أكتوبر 2026"): the short numeric form puts the year first
const dateTime = new Intl.DateTimeFormat(DATE_LOCALE, { dateStyle: LANGUAGE === 'ar' ? 'long' : 'medium', timeStyle: 'short' })
const shortDay = new Intl.DateTimeFormat(DATE_LOCALE, { day: '2-digit', month: 'short', timeZone: 'UTC' })

// A no-break space before "DH", so the amount and its currency never split across two lines
export const formatMoney = (value: number) => `${amount.format(value)}\u00a0${CURRENCY_LABEL}`
export const formatInteger = (value: number) => integer.format(value)

// Short amounts for chart axes, where the full format doesn't fit: 36000 -> "36 k"
const compact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 })
export const formatCompact = (value: number) => compact.format(value)

// API instants are UTC ("...Z"); shown in the browser's own time zone
export const formatDateTime = (instant: string) => dateTime.format(new Date(instant))

// Report days ("2026-09-10") are already days in the shop's time zone: shown as is
export const formatDay = (day: string) => shortDay.format(new Date(`${day}T00:00:00Z`))

export const signed = (value: number) => (value > 0 ? `+${value}` : String(value))

// Who made a change: a username, or the API's name for the shop's visitors and automatic work
export const formatActor = (name: string) => t.common.actors[name] ?? name

// The reduction shown next to a struck-through price: 9999 -> 9500 is 5%
export const reductionPercent = (price: number, previousPrice: number) => Math.round((1 - price / previousPrice) * 100)

// yyyy-MM-dd, n days before today (today included)
export function daysAgo(n: number, today = new Date()): string {
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

// Variation against a previous value, in whole %: 120 against 100 is 20. Nothing to compare when the previous value is 0
export const percentChange = (current: number, previous: number | undefined) =>
  previous === undefined || previous === 0 ? null : Math.round(((current - previous) / previous) * 100)
