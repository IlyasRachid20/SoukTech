import { Button, Container, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'
import { t } from '../i18n'
import { paths } from '../paths'

export function StoreNotFoundPage() {
  return (
    <Container size="sm" py={80}>
      <Stack align="center">
        <Title order={1} fz={30}>{t.shop.notFound.title}</Title>
        <Text c="dimmed">{t.shop.notFound.text}</Text>
        <Button component={Link} to={paths.shop.catalog}>{t.shop.notFound.back}</Button>
      </Stack>
    </Container>
  )
}
