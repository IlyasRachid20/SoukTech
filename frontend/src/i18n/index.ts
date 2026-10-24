import { fr } from './fr'

// The interface text. French is the only language today; Arabic will be a second dictionary with
// the same keys (type Messages), chosen at start-up, with the page reloaded when it changes.
// Components and helpers read `t` directly, so no provider is needed.
export type Messages = typeof fr
export const t: Messages = fr

// The locale for numbers and dates, and the language the API is asked to answer in
export const LOCALE = 'fr-FR'
export const ACCEPT_LANGUAGE = 'fr-MA, fr;q=0.9'

// French plural: 0 and 1 are singular ("0 article", "1 article", "2 articles")
export const plural = (count: number, one: string, many: string) => (Math.abs(count) < 2 ? one : many)
