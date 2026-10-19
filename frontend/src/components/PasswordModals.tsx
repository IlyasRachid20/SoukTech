import { Button, Group, Modal, PasswordInput, Stack, Text } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useMutation } from '@tanstack/react-query'
import { api, ApiError } from '../api/client'
import type { User } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { notifySuccess, showApiErrors } from '../utils/notify'

const atLeast8 = (value: string) => (value.length >= 8 ? null : 'At least 8 characters')

// Any logged-in user changes their own password. The other devices they are logged in on are
// logged out (the API stops accepting older tokens); this one keeps going with the new token.
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { changePassword } = useAuth()
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    validate: {
      currentPassword: (value) => (value ? null : 'Enter your current password'),
      newPassword: atLeast8,
      confirmPassword: (value, values) => (value === values.newPassword ? null : 'The two passwords are different'),
    },
  })

  const save = useMutation({
    mutationFn: (values: typeof form.values) => changePassword(values.currentPassword, values.newPassword),
    onSuccess: () => {
      notifySuccess('Password changed: your other devices are logged out')
      onClose()
    },
    // The API's 400s name the field they are about
    onError: (error) => {
      if (error instanceof ApiError && error.message.startsWith('The current password')) {
        form.setFieldError('currentPassword', error.message)
      } else if (error instanceof ApiError && error.message.startsWith('The new password')) {
        form.setFieldError('newPassword', error.message)
      } else {
        showApiErrors(form, error)
      }
    },
  })

  return (
    <Modal opened onClose={onClose} title="Change my password">
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <PasswordInput label="Current password" data-autofocus autoComplete="current-password"
            {...form.getInputProps('currentPassword')} />
          <PasswordInput label="New password" autoComplete="new-password" {...form.getInputProps('newPassword')} />
          <PasswordInput label="New password again" autoComplete="new-password" {...form.getInputProps('confirmPassword')} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Change password</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

// An admin sets a new password for someone else (forgotten password, a cashier leaving the till).
// Wherever that person is logged in, they are logged out.
export function ResetPasswordModal({ user, onClose }: { user: User; onClose: () => void }) {
  const form = useForm({
    initialValues: { password: '' },
    validate: { password: atLeast8 },
  })

  const save = useMutation({
    mutationFn: ({ password }: typeof form.values) =>
      api(`/api/users/${user.id}/password`, { method: 'PUT', body: { password } }),
    onSuccess: () => {
      notifySuccess(`New password set for ${user.username}`)
      onClose()
    },
    onError: (error) => showApiErrors(form, error),
  })

  return (
    <Modal opened onClose={onClose} title={`New password for ${user.username}`}>
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <Text size="sm" c="dimmed">
            {user.username} will be logged out wherever they are logged in, and will sign in with this password.
          </Text>
          <PasswordInput label="New password" data-autofocus autoComplete="new-password" {...form.getInputProps('password')} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Set password</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
