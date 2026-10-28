// This file holds the route configuration, not components meant for hot reload
/* oxlint-disable react/only-export-components */
import { lazy, Suspense, type ReactNode } from 'react'
import { Center, Loader } from '@mantine/core'
import { createBrowserRouter, Navigate, useLocation, useParams } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { LEGACY_PATHS, paths } from './paths'
import { StoreLayout } from './store/StoreLayout'

// Each page is downloaded the first time it's opened, so the login page stays small
// and the charts library only loads with the dashboard
// The online shop's pages
const HomePage = lazy(() => import('./store/HomePage').then((m) => ({ default: m.HomePage })))
const ShopPage = lazy(() => import('./store/ShopPage').then((m) => ({ default: m.ShopPage })))
const ProductPage = lazy(() => import('./store/ProductPage').then((m) => ({ default: m.ProductPage })))
const CartPage = lazy(() => import('./store/CartPage').then((m) => ({ default: m.CartPage })))
const CheckoutPage = lazy(() => import('./store/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
const OrderPage = lazy(() => import('./store/OrderPage').then((m) => ({ default: m.OrderPage })))
const TrackPage = lazy(() => import('./store/OrderPage').then((m) => ({ default: m.TrackPage })))
const StoreNotFoundPage = lazy(() => import('./store/StoreNotFoundPage').then((m) => ({ default: m.StoreNotFoundPage })))

// The staff area: its frames and login page too, so a shop visitor never downloads them
const AppLayout = lazy(() => import('./layout/AppLayout').then((m) => ({ default: m.AppLayout })))
const TillLayout = lazy(() => import('./layout/TillLayout').then((m) => ({ default: m.TillLayout })))
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })))
const StockHistoryPage = lazy(() => import('./pages/StockHistoryPage').then((m) => ({ default: m.StockHistoryPage })))
const NewSalePage = lazy(() => import('./pages/NewSalePage').then((m) => ({ default: m.NewSalePage })))
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
const SalesPage = lazy(() => import('./pages/SalesPage').then((m) => ({ default: m.SalesPage })))
const CategoriesPage = lazy(() => import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage })))
const CustomersPage = lazy(() => import('./pages/CustomersPage').then((m) => ({ default: m.CustomersPage })))
const UsersPage = lazy(() => import('./pages/UsersPage').then((m) => ({ default: m.UsersPage })))
const ReceiptPage = lazy(() => import('./pages/ReceiptPage').then((m) => ({ default: m.ReceiptPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))

const Waiting = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<Center mih="60vh"><Loader /></Center>}>{children}</Suspense>
)

// An old (English) address: the same page at its French address, query string kept
function Moved({ to }: { to: string }) {
  const params = useParams()
  const { search, hash } = useLocation()
  const target = to.replace(/:(\w+)/g, (_, name: string) => params[name] ?? '')
  return <Navigate to={target + search + hash} replace />
}

// The online shop at the root of the site, the staff area (back-office) under /admin
export const routes = [
  {
    path: '/',
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'boutique', element: <ShopPage /> },
      { path: 'p/:idSlug', element: <ProductPage /> },
      { path: 'panier', element: <CartPage /> },
      { path: 'commande', element: <CheckoutPage /> },
      { path: 'commande/:number', element: <OrderPage /> },
      { path: 'suivi', element: <TrackPage /> },
      { path: '*', element: <StoreNotFoundPage /> },
    ],
  },
  { path: paths.admin.login, element: <Waiting><LoginPage /></Waiting> },
  // The till opens in focus mode, outside the back-office layout
  {
    path: paths.admin.till,
    element: (
      <RequireAuth>
        <Waiting><TillLayout /></Waiting>
      </RequireAuth>
    ),
    children: [{ index: true, element: <NewSalePage /> }],
  },
  // The receipt is a bare page, made to be printed
  { path: '/admin/ticket/:id', element: <RequireAuth><ReceiptPage /></RequireAuth> },
  {
    path: '/admin',
    element: (
      <RequireAuth>
        <Waiting><AppLayout /></Waiting>
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'ventes', element: <SalesPage /> },
      { path: 'commandes', element: <OrdersPage /> },
      { path: 'produits', element: <ProductsPage /> },
      { path: 'categories', element: <RequireAuth adminOnly><CategoriesPage /></RequireAuth> },
      { path: 'clients', element: <CustomersPage /> },
      { path: 'mouvements', element: <StockHistoryPage /> },
      { path: 'utilisateurs', element: <RequireAuth adminOnly><UsersPage /></RequireAuth> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // The English addresses used before: links and bookmarks keep working
  ...Object.entries(LEGACY_PATHS).map(([from, to]) => ({ path: from, element: <Moved to={to} /> })),
]

export const router = createBrowserRouter(routes)
