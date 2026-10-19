import { useState } from 'react'
import { ActionIcon, Badge, Button, Group, Modal, PasswordInput, SegmentedControl, Stack, Table, Text, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { IconKey, IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../api/client'
import type { Page, Role, User } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { ConfirmModal } from '../components/ConfirmModal'
import { ResetPasswordModal } from '../components/PasswordModals'
import { QueryState } from '../components/QueryState'
import { t } from '../i18n'
import { notifyError, notifySuccess, showApiErrors } from '../utils/notify'

// Admins only (route guard + API rule)
export function UsersPage() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<User | null>(null)
  const [resetting, setResetting] = useState<User | null>(null)

  const users = useQuery({
    queryKey: ['users'],
    queryFn: () => api<Page<User>>('/api/users', { query: { size: 100 } }),
  })

  const remove = useMutation({
    mutationFn: (user: User) => api(`/api/users/${user.id}`, { method: 'DELETE' }),
    onSuccess: (_, user) => {
      notifySuccess(t.users.deleted(user.username))
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setDeleting(null)
    },
    onError: (error) => {
      notifyError(error)
      setDeleting(null)
    },
  })

  return (
    <Stack maw={700}>
      <Group justify="space-between">
        <Title order={2}>{t.users.title}</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setCreating(true)}>{t.users.newUser}</Button>
      </Group>

      <QueryState isPending={users.isPending} error={users.error}>
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t.users.username}</Table.Th>
              <Table.Th>{t.users.role}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {users.data?.content.map((u) => (
              <Table.Tr key={u.id}>
                <Table.Td>{u.username}{u.username === session?.username && <Text span c="dimmed">{t.users.you}</Text>}</Table.Td>
                <Table.Td><Badge color={u.role === 'ADMIN' ? 'brand' : 'gray'} variant="light">{t.account.roles[u.role]}</Badge></Table.Td>
                <Table.Td ta="right">
                  {u.username !== session?.username && (
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      <ActionIcon variant="subtle" aria-label={t.users.newPasswordFor(u.username)} onClick={() => setResetting(u)}>
                        <IconKey size={18} />
                      </ActionIcon>
                      <ActionIcon variant="subtle" color="red" aria-label={t.users.delete(u.username)} onClick={() => setDeleting(u)}>
                        <IconTrash size={18} />
                      </ActionIcon>
                    </Group>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </QueryState>

      {creating && <NewUserModal onClose={() => setCreating(false)} />}
      {resetting && <ResetPasswordModal user={resetting} onClose={() => setResetting(null)} />}
      {deleting && (
        <ConfirmModal opened onClose={() => setDeleting(null)} title={t.users.deleteTitle} confirmLabel={t.common.delete}
          loading={remove.isPending} onConfirm={() => remove.mutate(deleting)}>
          {t.users.deleteText(deleting.username)}
        </ConfirmModal>
      )}
    </Stack>
  )
}

function NewUserModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const form = useForm({
    initialValues: { username: '', password: '', role: 'CASHIER' as Role },
    validate: {
      username: (v) => (/^[a-z0-9._-]{3,50}$/.test(v.trim().toLowerCase()) ? null : t.users.usernameRule),
      password: (v) => (v.length >= 8 ? null : t.password.atLeast8),
    },
  })

  const save = useMutation({
    mutationFn: (values: typeof form.values) => api<User>('/api/users', { method: 'POST', body: values }),
    onSuccess: (user) => {
      notifySuccess(t.users.created(user.username))
      queryClient.invalidateQueries({ queryKey: ['users'] })
      onClose()
    },
    // 409: the username is taken, shown under its field
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) form.setFieldError('username', error.message)
      else showApiErrors(form, error)
    },
  })

  return (
    <Modal opened onClose={onClose} title={t.users.newUser}>
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <TextInput label={t.users.username} data-autofocus autoComplete="off" {...form.getInputProps('username')} />
          <PasswordInput label={t.login.password} autoComplete="new-password" {...form.getInputProps('password')} />
          <SegmentedControl data={[{ label: t.account.roles.CASHIER, value: 'CASHIER' }, { label: t.account.roles.ADMIN, value: 'ADMIN' }]}
            {...form.getInputProps('role')} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
            <Button type="submit" loading={save.isPending}>{t.users.createUser}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
