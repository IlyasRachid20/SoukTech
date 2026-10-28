import { ar } from './ar'
import { fr } from './fr'

// The interface text. French everywhere; the online shop can also be read in Arabic.
// The language is chosen once, at start-up, and the page reloads when it changes: components and helpers
// read `t` directly, so no provider is needed. The staff area is French only, whatever was chosen.
export type Language = 'fr' | 'ar'
export type Messages = typeof fr

const STORAGE_KEY = 'souktech.language'

// ?lang=ar in an address (a link sent on WhatsApp) wins and is remembered; then what the visitor chose
function chooseLanguage(): Language {
  if (typeof window === 'undefined' || window.location.pathname.startsWith('/admin')) return 'fr'
  try {
    const asked = new URLSearchParams(window.location.search).get('lang')
    if (asked === 'ar' || asked === 'fr') {
      window.localStorage.setItem(STORAGE_KEY, asked)
      return asked
    }
    return window.localStorage.getItem(STORAGE_KEY) === 'ar' ? 'ar' : 'fr'
  } catch {
    return 'fr' // storage can be blocked
  }
}

export const LANGUAGE: Language = chooseLanguage()
export const DIRECTION = LANGUAGE === 'ar' ? 'rtl' : 'ltr'

export const t: Messages = LANGUAGE === 'ar' ? { ...fr, shop: ar.shop, common: { ...fr.common, ...ar.common } } : fr

// The page itself reads right to left in Arabic
if (typeof document !== 'undefined') {
  document.documentElement.lang = LANGUAGE
  document.documentElement.dir = DIRECTION
}

// Changes the language and reloads the page, on the same address without the ?lang= that asked for it
export function switchLanguage(next: Language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Without storage the choice only lives in the address
  }
  const url = new URL(window.location.href)
  url.searchParams.delete('lang')
  if (url.toString() === window.location.href) window.location.reload()
  else window.location.assign(url.toString())
}

// Amounts and numbers read the same in both languages: 9 500,00 and digits 0-9
export const LOCALE = 'fr-FR'
// Dates use the language's month names, with digits 0-9
export const DATE_LOCALE = LANGUAGE === 'ar' ? 'ar-MA-u-nu-latn' : 'fr-FR'
// The language the API is asked to answer in
export const ACCEPT_LANGUAGE = LANGUAGE === 'ar' ? 'ar-MA, ar;q=0.9' : 'fr-MA, fr;q=0.9'

// French plural: 0 and 1 are singular ("0 article", "1 article", "2 articles")
export const plural = (count: number, one: string, many: string) => (Math.abs(count) < 2 ? one : many)
