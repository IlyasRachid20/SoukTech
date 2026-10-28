import type { ReactNode } from 'react'
import { Alert, Center, Loader } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { t } from '../i18n'

// Shows a loader while data loads (or the given fallback, such as a skeleton) and the API's error message if it fails
export function QueryState({ isPending, error, children, fallback }: { isPending: boolean; error: Error | null; children: ReactNode; fallback?: ReactNode }) {
  if (error) {
    return (
      <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t.common.loadFailedTitle}>
        {error.message}
      </Alert>
    )
  }
  if (isPending) {
    if (fallback) return fallback
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }
  return children
}
