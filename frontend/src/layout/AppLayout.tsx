import { Suspense } from 'react'
import { AppShell, Badge, Box, Burger, Button, Center, Group, Loader, NavLink, Tooltip } from '@mantine/core'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { IconBox, IconBuildingStore, IconCashRegister, IconCategory, IconGauge, IconTruckDelivery, IconHistory, IconReceipt, IconUserShield, IconUsers, type Icon } from '@tabler/icons-react'
import { Link, Outlet, useLocation } from 'react-router'
import { api } from '../api/client'
import type { OrderStatus } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { t } from '../i18n'
import { paths } from '../paths'
import { Logo } from '../components/Logo'
import { AccountActions } from './AccountActions'

interface NavItem {
  to: string
  label: string
  icon: Icon
  adminOnly?: boolean
}

// The menu in groups, in the order of a shop's day (docs/DESIGN.md). A group with nothing
// the current role may open is not shown
const groups: { label: string; links: NavItem[] }[] = [
  {
    label: t.nav.groups.sales,
    links: [
      { to: paths.admin.till, label: t.nav.till, icon: IconCashRegister },
      { to: paths.admin.sales, label: t.nav.sales, icon: IconReceipt },
      { to: paths.admin.orders, label: t.nav.orders, icon: IconTruckDelivery },
      { to: paths.admin.customers, label: t.nav.customers, icon: IconUsers },
    ],
  },
  {
    label: t.nav.groups.catalog,
    links: [
      { to: paths.admin.products, label: t.nav.products, icon: IconBox },
      { to: paths.admin.categories, label: t.nav.categories, icon: IconCategory, adminOnly: true },
    ],
  },
  { label: t.nav.groups.stock, links: [{ to: paths.admin.stock, label: t.nav.stockHistory, icon: IconHistory }] },
  { label: t.nav.groups.overview, links: [{ to: paths.admin.home, label: t.nav.dashboard, icon: IconGauge }] },
  { label: t.nav.groups.admin, links: [{ to: paths.admin.users, label: t.nav.users, icon: IconUserShield, adminOnly: true }] },
]

// Between 768 and 1199 px the sidebar is an icon rail (app.css): names move into tooltips
const RAIL = '(min-width: 48em) and (max-width: 74.99em)'

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure()
  const { isAdmin } = useAuth()
  const { pathname } = useLocation()
  const isRail = useMediaQuery(RAIL) ?? false
  // Online orders waiting for a call, checked every minute
  const counts = useQuery({
    queryKey: ['orders', 'counts'],
    queryFn: () => api<Partial<Record<OrderStatus, number>>>('/api/orders/counts'),
    refetchInterval: 60_000,
  })
  const toConfirm = counts.data?.NEW ?? 0

  const visibleGroups = groups
    .map((group) => ({ ...group, links: group.links.filter((link) => isAdmin || !link.adminOnly) }))
    .filter((group) => group.links.length > 0)

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: { sm: 72, lg: 240 }, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label={t.nav.toggle} />
            <Logo size="sm" subtitle={t.nav.backOffice} />
          </Group>
          <Group gap="sm" wrap="nowrap">
            <Button component={Link} to="/" reloadDocument variant="subtle" size="xs" leftSection={<IconBuildingStore size={16} />} visibleFrom="md">
              {t.nav.viewShop}
            </Button>
            <AccountActions />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm" className="ts-nav" aria-label={t.nav.mainMenu}>
        {visibleGroups.map((group) => (
          <Box key={group.label} className="ts-nav-group">
            <div className="ts-nav-group-label">{group.label}</div>
            {group.links.map(({ to, label, icon: LinkIcon }) => {
              const waiting = to === paths.admin.orders && toConfirm > 0
              return (
                <Tooltip key={to} label={waiting ? `${label} · ${t.nav.toConfirm(toConfirm)}` : label} position="right" disabled={!isRail}>
                  <NavLink
                    component={Link}
                    to={to}
                    label={label}
                    leftSection={<LinkIcon size={20} stroke={1.75} />}
                    rightSection={waiting
                      ? <Badge size="sm" color="orange" circle aria-label={t.nav.toConfirm(toConfirm)}>{toConfirm}</Badge> : null}
                    active={to === paths.admin.home ? pathname === to : pathname.startsWith(to)}
                    onClick={close}
                  />
                </Tooltip>
              )
            })}
          </Box>
        ))}
      </AppShell.Navbar>

      <AppShell.Main bg="gray.0">
        <Suspense fallback={<Center py="xl"><Loader /></Center>}>
          <Outlet />
        </Suspense>
      </AppShell.Main>
    </AppShell>
  )
}
