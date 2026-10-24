import { ActionIcon, Badge, Button, Group, Text, Tooltip } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconKey, IconLogout } from '@tabler/icons-react'
import { useAuth } from '../auth/useAuth'
import { ChangePasswordModal } from '../components/PasswordModals'
import { t } from '../i18n'

// Who is logged in, "change my password" and "log out": in the back-office header and the till bar.
// "inverse" is for the graphite till bar
export function AccountActions({ inverse = false }: { inverse?: boolean }) {
  const { session, isAdmin, logout } = useAuth()
  const [passwordOpened, { open: openPassword, close: closePassword }] = useDisclosure()

  return (
    <Group gap="sm" wrap="nowrap">
      {/* On a phone only the two buttons stay: name and role would push "Log out" off the screen */}
      <Text size="sm" visibleFrom="sm">{session?.username}</Text>
      <Badge visibleFrom="sm" variant={inverse ? 'filled' : 'light'} color={inverse ? 'graphite.6' : isAdmin ? 'brand' : 'gray'}>
        {isAdmin ? t.account.roles.ADMIN : t.account.roles.CASHIER}
      </Badge>
      <Tooltip label={t.account.changePassword}>
        <ActionIcon variant="subtle" color={inverse ? 'graphite.0' : undefined} aria-label={t.account.changePassword} onClick={openPassword}>
          <IconKey size={18} />
        </ActionIcon>
      </Tooltip>
      <Button variant="subtle" size="xs" leftSection={<IconLogout size={16} />} onClick={logout} style={{ flexShrink: 0 }}>
        {t.account.logOut}
      </Button>
      {passwordOpened && <ChangePasswordModal onClose={closePassword} />}
    </Group>
  )
}
