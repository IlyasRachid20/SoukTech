import { Suspense, useState } from 'react'
import { ActionIcon, Anchor, Box, Burger, Center, Container, Drawer, Group, Indicator, Loader, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconCash, IconMail, IconSearch, IconShoppingCart, IconTruckDelivery } from '@tabler/icons-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { t } from '../i18n'
import { paths } from '../paths'
import { SHOP } from '../shop'
import { CartProvider } from './cart/CartProvider'
import { useCart } from './cart/useCart'
import { CartDrawer } from './CartDrawer'
import { useShopCategories } from './queries'

const STORE_BACKGROUND = '#f5f8fd'
const YEAR = new Date().getFullYear()

// The online shop's frame: information bar, header (navigation, search, cart), footer
export function StoreLayout() {
  return (
    <CartProvider>
      <Box bg={STORE_BACKGROUND} mih="100vh" style={{ display: 'flex', flexDirection: 'column' }}>
        <Box bg="#0f1b33" c="white" py={8}>
          <Container size="lg">
            <Group justify="space-between" gap="xs">
              <Group gap={6}><IconCash size={16} /><Text size="xs">{t.shop.infoBar.cashOnDelivery}</Text></Group>
              <Text size="xs" visibleFrom="sm">{t.shop.infoBar.welcome(SHOP.name, SHOP.tagline)}</Text>
              <Group gap={6} visibleFrom="xs"><IconTruckDelivery size={16} /><Text size="xs">{t.shop.infoBar.delivery}</Text></Group>
            </Group>
          </Container>
        </Box>
        <StoreHeader />
        <Box component="main" style={{ flex: 1 }}>
          <Suspense fallback={<Center py={80}><Loader /></Center>}>
            <Outlet />
          </Suspense>
        </Box>
        <StoreFooter />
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
    <Box component="header" bg="white" style={{ position: 'sticky', top: 0, zIndex: 100, borderBottom: '1px solid var(--mantine-color-gray-2)' }}>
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
        </Stack>
      </Drawer>
    </Box>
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
            <Anchor component={Link} to={paths.admin.home} size="sm" c="dimmed">{t.shop.footer.staff}</Anchor>
          </Stack>
        </SimpleGrid>
        <Text size="xs" c="dimmed" mt={32}>
          {t.shop.footer.demo(YEAR, SHOP.name)}
        </Text>
      </Container>
    </Box>
  )
}
