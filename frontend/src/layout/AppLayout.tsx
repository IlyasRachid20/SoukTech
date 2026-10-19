import { Suspense } from 'react'
import { AppShell, Badge, Box, Burger, Button, Center, Group, Loader, NavLink, Tooltip } from '@mantine/core'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { IconBox, IconBuildingStore, IconCashRegister, IconCategory, IconGauge, IconTruckDelivery, IconHistory, IconReceipt, IconUserShield, IconUsers, type Icon } from '@tabler/icons-react'
import { Link, Outlet, useLocation } from 'react-router'
import { api } from '../api/client'
import type { OrderStatus } from '../api/types'
import { useAuth } from '../auth/useAuth'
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
    label: 'Sales',
    links: [
      { to: '/admin/sales/new', label: 'New sale', icon: IconCashRegister },
      { to: '/admin/sales', label: 'Sales', icon: IconReceipt },
      { to: '/admin/orders', label: 'Online orders', icon: IconTruckDelivery },
      { to: '/admin/customers', label: 'Customers', icon: IconUsers },
    ],
  },
  {
    label: 'Catalog',
    links: [
      { to: '/admin/products', label: 'Products', icon: IconBox },
      { to: '/admin/categories', label: 'Categories', icon: IconCategory, adminOnly: true },
    ],
  },
  { label: 'Stock', links: [{ to: '/admin/stock-history', label: 'Stock history', icon: IconHistory }] },
  { label: 'Overview', links: [{ to: '/admin', label: 'Dashboard', icon: IconGauge }] },
  { label: 'Administration', links: [{ to: '/admin/users', label: 'Users', icon: IconUserShield, adminOnly: true }] },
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
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Toggle navigation" />
            <Logo size="sm" subtitle="Back-office" />
          </Group>
          <Group gap="sm" wrap="nowrap">
            <Button component={Link} to="/" variant="subtle" size="xs" leftSection={<IconBuildingStore size={16} />} visibleFrom="md">
              View shop
            </Button>
            <AccountActions />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm" className="ts-nav" aria-label="Main menu">
        {visibleGroups.map((group) => (
          <Box key={group.label} className="ts-nav-group">
            <div className="ts-nav-group-label">{group.label}</div>
            {group.links.map(({ to, label, icon: LinkIcon }) => {
              const waiting = to === '/admin/orders' && toConfirm > 0
              return (
                <Tooltip key={to} label={waiting ? `${label} · ${toConfirm} to confirm` : label} position="right" disabled={!isRail}>
                  <NavLink
                    component={Link}
                    to={to}
                    label={label}
                    leftSection={<LinkIcon size={20} stroke={1.75} />}
                    rightSection={waiting
                      ? <Badge size="sm" color="orange" circle aria-label={`${toConfirm} to confirm`}>{toConfirm}</Badge> : null}
                    active={to === '/admin' || to === '/admin/sales' ? pathname === to : pathname.startsWith(to)}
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
