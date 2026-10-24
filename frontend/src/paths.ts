// Every page address, in one place and in French (docs/DESIGN.md). The English addresses used
// before still work: router.tsx redirects them here, query string included.
export const paths = {
  admin: {
    home: '/admin',
    login: '/admin/connexion',
    till: '/admin/caisse',
    sales: '/admin/ventes',
    receipt: (saleId: number) => `/admin/ticket/${saleId}`,
    orders: '/admin/commandes',
    customers: '/admin/clients',
    products: '/admin/produits',
    productsInCategory: (categoryId: number) => `/admin/produits?category=${categoryId}`,
    categories: '/admin/categories',
    stock: '/admin/mouvements',
    users: '/admin/utilisateurs',
  },
  shop: {
    home: '/',
    catalog: '/boutique',
    category: (slug: string) => `/boutique?category=${slug}`,
    search: (text: string) => `/boutique?search=${encodeURIComponent(text)}`,
    cart: '/panier',
    checkout: '/commande',
    order: (orderNumber: string) => `/commande/${orderNumber}`,
    track: '/suivi',
  },
}

// Old address -> new one. ":number" carries over.
export const LEGACY_PATHS: Record<string, string> = {
  '/admin/login': paths.admin.login,
  '/admin/sales/new': paths.admin.till,
  '/admin/sales': paths.admin.sales,
  '/admin/orders': paths.admin.orders,
  '/admin/customers': paths.admin.customers,
  '/admin/products': paths.admin.products,
  '/admin/stock-history': paths.admin.stock,
  '/admin/users': paths.admin.users,
  '/shop': paths.shop.catalog,
  '/cart': paths.shop.cart,
  '/checkout': paths.shop.checkout,
  '/order/:number': '/commande/:number',
  '/track': paths.shop.track,
}
