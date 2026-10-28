import { useState } from 'react'
import { Alert, Button, Center, Group, Paper, PasswordInput, Stack, Text, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Logo } from '../components/Logo'
import { t } from '../i18n'
import { paths } from '../paths'

// What a failed login says. Read from the status, not the API's text: a wrong password (401) and
// too many attempts (429, with the wait in Retry-After) always read the same, in the interface's language
function loginError(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) return t.login.wrongCredentials
  if (error instanceof ApiError && error.status === 429) return t.login.tooManyAttempts(Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60)))
  return error instanceof Error ? error.message : t.login.failed
}

export function LoginPage() {
  const { session, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const form = useForm({
    initialValues: { username: '', password: '' },
    validate: {
      username: (value) => (value.trim() ? null : t.login.enterUsername),
      password: (value) => (value ? null : t.login.enterPassword),
    },
  })

  const from = (location.state as { from?: string } | null)?.from ?? paths.admin.home
  if (session) return <Navigate to={from} replace />

  const submit = form.onSubmit(async ({ username, password }) => {
    setError(null)
    setLoading(true)
    try {
      await login(username, password)
      navigate(from, { replace: true })
    } catch (e) {
      setError(loginError(e))
    } finally {
      setLoading(false)
    }
  })

  return (
    <Center mih="100vh" p="md" bg="gray.0">
      <Paper withBorder shadow="sm" p="xl" radius="md" w={380}>
        <form onSubmit={submit}>
          <Stack>
            <div>
              <Group justify="center"><Logo subtitle={t.login.staffArea} /></Group>
              <Text c="dimmed" size="sm" mt="md" ta="center">{t.login.intro}</Text>
            </div>
            {error && <Alert color="red">{error}</Alert>}
            <TextInput label={t.login.username} autoComplete="username" {...form.getInputProps('username')} />
            <PasswordInput label={t.login.password} autoComplete="current-password" {...form.getInputProps('password')} />
            <Button type="submit" loading={loading}>{t.login.signIn}</Button>
          </Stack>
        </form>
      </Paper>
    </Center>
  )
}
