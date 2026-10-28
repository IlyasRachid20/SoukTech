import { t } from './i18n'

// The shop's identity, in one place: change the name here to rebrand the website and the back-office
export const SHOP = {
  name: 'SoukTech',
  // The name is shown in two colours: "Souk" + "Tech"
  nameParts: ['Souk', 'Tech'] as const,
  tagline: t.shop.tagline,
  email: 'hello@souktech.example',
  // International format, digits only: the shop's WhatsApp number (a placeholder until the client's own)
  whatsapp: '212600000000',
}

// wa.me opens WhatsApp (app or web) with the message already typed
export const whatsappLink = (message: string) => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(message)}`
