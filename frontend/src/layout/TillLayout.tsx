import { Suspense } from 'react'
import { Box, Button, Center, Group, Loader } from '@mantine/core'
import { IconArrowLeft } from '@tabler/icons-react'
import { Link, Outlet } from 'react-router'
import { Logo } from '../components/Logo'
import { t } from '../i18n'
import { paths } from '../paths'
import { AccountActions } from './AccountActions'

// The till in focus mode: no sidebar, a graphite bar, the whole screen for the sale.
// Leaving goes back to the back-office (the sale page asks first if a sale is in progress)
export function TillLayout() {
  return (
    <Box mih="100vh" bg="gray.0" style={{ display: 'flex', flexDirection: 'column' }}>
      <Box component="header" className="ts-till-bar" px="md" py={10}>
        <Group justify="space-between" wrap="nowrap">
          <Group gap="md" wrap="nowrap">
            <Logo size="sm" subtitle={t.till.subtitle} inverse />
            <Button component={Link} to={paths.admin.home} variant="subtle" size="xs" leftSection={<IconArrowLeft size={16} />} visibleFrom="sm">
              {t.nav.backToBackOffice}
            </Button>
          </Group>
          <AccountActions inverse />
        </Group>
      </Box>
      <Box component="main" p="md" style={{ flex: 1 }}>
        <Suspense fallback={<Center py="xl"><Loader /></Center>}>
          <Outlet />
        </Suspense>
      </Box>
    </Box>
  )
}
