import { Suspense, useState } from 'react'
import { ActionIcon, Anchor, Box, Burger, Button, Container, Drawer, Group, Indicator, SimpleGrid, Stack, Text, TextInput, UnstyledButton } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconBrandWhatsapp, IconBuildingStore, IconCash, IconHome, IconMail, IconSearch, IconShoppingCart } from '@tabler/icons-react'
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { switchLanguage, t, type Language } from '../i18n'
import { paths } from '../paths'
import { SHOP, whatsappLink } from '../shop'
import { CartProvider } from './cart/CartProvider'
import { useCart } from './cart/useCart'
import { CartDrawer } from './CartDrawer'
import { useShopCategories } from './queries'
import { PageSkeleton } from './Skeletons'

const STORE_BACKGROUND = '#f5f8fd'
const YEAR = new Date().getFullYear()

// The online shop's frame: information bar, header (navigation, search, cart), footer
export function StoreLayout() {
  return (
    <CartProvider>
      <Box bg={STORE_BACKGROUND} mih="100vh" style={{ display: 'flex', flexDirection: 'column' }} className="store-frame">
        <Box bg="#0f1b33" c="white" py={8}>
          <Container size="lg">
            {/* One line: cash on delivery and delivery are in the home page's trust bar */}
            <Text size="xs" ta="center">{t.shop.infoBar.welcome(SHOP.name, SHOP.tagline)}</Text>
          </Container>
        </Box>
        <StoreHeader />
        <Box component="main" style={{ flex: 1 }}>
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </Box>
        <StoreFooter />
        <BottomBar />
        {/* A new page opens at its top, not where the previous one was scrolled */}
        <ScrollRestoration />
        <CartDrawer />
      </Box>
    </CartProvider>
  )
}

function StoreHeader() {
  const cart = useCart()
  const navigate = useNavigate()
  const { pathname, search: query } = useLocation()
  const categories = useShopCategories()
  const [menuOpened, menu] = useDisclosure()
  const [search, setSearch] = useState('')

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    menu.close()
    navigate(search.trim() ? paths.shop.search(search.trim()) : paths.shop.catalog)
  }
  const links = [
    { to: paths.shop.home, label: t.shop.header.home },
    { to: paths.shop.catalog, label: t.shop.header.shop },
    ...(categories.data ?? []).slice(0, 4).map((c) => ({ to: paths.shop.category(c.slug), label: c.name })),
  ]
  const searchBox = (
    <form onSubmit={submitSearch} role="search">
      <TextInput radius="xl" placeholder={t.shop.header.search} aria-label={t.shop.header.searchLabel} value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
        rightSection={<ActionIcon type="submit" variant="subtle" radius="xl" aria-label={t.shop.header.searchButton}><IconSearch size={16} /></ActionIcon>} />
    </form>
  )

  return (
    <Box component="header" className="shop-header" style={{ position: 'sticky', top: 0, zIndex: 100, borderBottom: '1px solid var(--mantine-color-gray-2)' }}>
      <Container size="lg" py="sm">
        <Group justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={menuOpened} onClick={menu.toggle} hiddenFrom="md" size="sm" aria-label={t.shop.header.openMenu} />
            <Anchor component={Link} to="/" underline="never" aria-label={t.shop.header.homeOf(SHOP.name)}><Logo size="sm" subtitle={t.shop.header.onlineStore} /></Anchor>
          </Group>
          <Group gap="lg" visibleFrom="md" component="nav" aria-label={t.shop.header.nav}>
            {links.map((link) => {
              // A category link is current on that category only; "Shop" on the shop without a category
              const active = link.to.includes('?') ? pathname + query === link.to : pathname === link.to && !query.includes('category=')
              return (
                <Anchor key={link.to} component={Link} to={link.to} fw={500} size="sm" underline="never"
                  c={active ? 'brand.6' : 'dark.7'} aria-current={active ? 'page' : undefined}>
                  {link.label}
                </Anchor>
              )
            })}
          </Group>
          <Group gap="sm" wrap="nowrap">
            <Box visibleFrom="sm" w={240}>{searchBox}</Box>
            <LanguageSwitch />
            <Indicator label={cart.count} size={18} disabled={cart.count === 0} offset={4}>
              <ActionIcon variant="subtle" size="lg" radius="xl" color="dark" onClick={cart.openDrawer}
                aria-label={t.shop.header.cart(cart.count)}>
                <IconShoppingCart size={22} />
              </ActionIcon>
            </Indicator>
          </Group>
        </Group>
      </Container>

      <Drawer opened={menuOpened} onClose={menu.close} size="xs" title={<Logo size="sm" />}>
        <Stack>
          {searchBox}
          {links.map((link) => (
            <Anchor key={link.to} component={Link} to={link.to} onClick={menu.close} c="dark.7" fw={500}>{link.label}</Anchor>
          ))}
          <LanguageSwitch aligned />
        </Stack>
      </Drawer>
    </Box>
  )
}

// Shows the other language, written in that language; the page reloads in it
function LanguageSwitch({ aligned = false }: { aligned?: boolean }) {
  const other = t.shop.header.language
  return (
    <Button variant="subtle" color="dark" size="compact-sm" justify={aligned ? 'flex-start' : 'center'} px={aligned ? 0 : undefined} lang={other.code} aria-label={other.switchTo}
      onClick={() => switchLanguage(other.code as Language)}>
      {other.label}
    </Button>
  )
}

function StoreFooter() {
  const categories = useShopCategories()
  return (
    <Box component="footer" bg="white" mt={64} style={{ borderTop: '1px solid var(--mantine-color-gray-2)' }}>
      <Container size="lg" py={40}>
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="xl">
          <Stack gap="xs">
            <Logo size="sm" />
            <Text size="sm" c="dimmed" maw={280}>
              {t.shop.footer.about(SHOP.tagline)}
            </Text>
          </Stack>
          <Stack gap={6}>
            <Text fw={700} size="sm">{t.shop.footer.shop}</Text>
            <Anchor component={Link} to={paths.shop.catalog} size="sm" c="dimmed">{t.shop.footer.allProducts}</Anchor>
            {(categories.data ?? []).map((c) => (
              <Anchor key={c.id} component={Link} to={paths.shop.category(c.slug)} size="sm" c="dimmed">{c.name}</Anchor>
            ))}
          </Stack>
          <Stack gap={6}>
            <Text fw={700} size="sm">{t.shop.footer.help}</Text>
            <Group gap={6}><IconCash size={16} color="var(--mantine-color-dimmed)" /><Text size="sm" c="dimmed">{t.shop.footer.cashOnDelivery}</Text></Group>
            <Group gap={6}><IconMail size={16} color="var(--mantine-color-dimmed)" /><Text size="sm" c="dimmed">{SHOP.email}</Text></Group>
            <Anchor component={Link} to={paths.shop.track} size="sm" c="dimmed">{t.shop.footer.track}</Anchor>
            {/* A full page load: the staff area is in French, and each side starts in its own language */}
            <Anchor component={Link} to={paths.admin.home} reloadDocument size="sm" c="dimmed">{t.shop.footer.staff}</Anchor>
            <Box mt={4}><LanguageSwitch /></Box>
          </Stack>
        </SimpleGrid>
        <Text size="xs" c="dimmed" mt={32}>
          {t.shop.footer.demo(YEAR, SHOP.name)}
        </Text>
      </Container>
    </Box>
  )
}

// Phone only: the four things a visitor needs, always under the thumb
function BottomBar() {
  const cart = useCart()
  const { pathname } = useLocation()
  // The cart and the checkout have their own pinned total and button: the bar would only compete with them
  if (pathname === paths.shop.cart || pathname === paths.shop.checkout) return null
  const item = (icon: React.ReactNode, label: string, props: Record<string, unknown>, current = false) => (
    <UnstyledButton {...props} className="bottom-bar__item" aria-current={current ? 'page' : undefined}>
      <Box h={24} style={{ display: 'flex', alignItems: 'center' }}>{icon}</Box>
      <Text size="xs" fw={500}>{label}</Text>
    </UnstyledButton>
  )
  return (
    <Box component="nav" hiddenFrom="md" className="bottom-bar" aria-label={t.shop.header.bottomNav}>
      {item(<IconHome size={22} />, t.shop.header.home, { component: Link, to: paths.shop.home }, pathname === paths.shop.home)}
      {item(<IconBuildingStore size={22} />, t.shop.header.shop, { component: Link, to: paths.shop.catalog }, pathname === paths.shop.catalog)}
      {item(<IconBrandWhatsapp size={22} />, t.shop.header.whatsappShort, {
        component: 'a', href: whatsappLink(t.shop.header.whatsappHello(SHOP.name)), target: '_blank', rel: 'noopener noreferrer',
      })}
      {item(
        <Indicator label={cart.count} size={16} disabled={cart.count === 0} offset={2}><IconShoppingCart size={22} /></Indicator>,
        t.shop.header.cartShort, { component: 'button', type: 'button', onClick: cart.openDrawer },
      )}
    </Box>
  )
}
