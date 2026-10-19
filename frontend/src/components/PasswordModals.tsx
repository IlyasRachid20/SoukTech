import { Button, Group, Modal, PasswordInput, Stack, Text } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useMutation } from '@tanstack/react-query'
import { api, ApiError } from '../api/client'
import type { User } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { t } from '../i18n'
import { notifySuccess, showApiErrors } from '../utils/notify'

const atLeast8 = (value: string) => (value.length >= 8 ? null : t.password.atLeast8)

// Any logged-in user changes their own password. The other devices they are logged in on are
// logged out (the API stops accepting older tokens); this one keeps going with the new token.
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { changePassword } = useAuth()
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    validate: {
      currentPassword: (value) => (value ? null : t.password.enterCurrent),
      newPassword: atLeast8,
      confirmPassword: (value, values) => (value === values.newPassword ? null : t.password.different),
    },
  })

  const save = useMutation({
    mutationFn: (values: typeof form.values) => changePassword(values.currentPassword, values.newPassword),
    onSuccess: () => {
      notifySuccess(t.password.changed)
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
    <Modal opened onClose={onClose} title={t.password.title}>
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <PasswordInput label={t.password.current} data-autofocus autoComplete="current-password"
            {...form.getInputProps('currentPassword')} />
          <PasswordInput label={t.password.new} autoComplete="new-password" {...form.getInputProps('newPassword')} />
          <PasswordInput label={t.password.repeat} autoComplete="new-password" {...form.getInputProps('confirmPassword')} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
            <Button type="submit" loading={save.isPending}>{t.password.submit}</Button>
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
      notifySuccess(t.password.resetDone(user.username))
      onClose()
    },
    onError: (error) => showApiErrors(form, error),
  })

  return (
    <Modal opened onClose={onClose} title={t.password.resetTitle(user.username)}>
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <Text size="sm" c="dimmed">
            {t.password.resetIntro(user.username)}
          </Text>
          <PasswordInput label={t.password.new} data-autofocus autoComplete="new-password" {...form.getInputProps('password')} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
            <Button type="submit" loading={save.isPending}>{t.password.resetSubmit}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
