import type { ReactNode } from 'react'
import { AspectRatio, Card, Container, Grid, Group, SimpleGrid, Skeleton, Stack, VisuallyHidden } from '@mantine/core'
import { t } from '../i18n'

// What the shop shows while its data loads: the shape of the page that is coming, in the same sizes,
// so nothing jumps when the content arrives. Screen readers hear one "loading", not a hundred grey boxes.
function Busy({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-busy="true">
      <VisuallyHidden>{t.shop.loading}</VisuallyHidden>
      <div aria-hidden>{children}</div>
    </div>
  )
}

function ProductCardSkeleton() {
  return (
    <Card withBorder radius="xl" padding="md" h="100%">
      <Card.Section>
        <AspectRatio ratio={4 / 3}><Skeleton radius={0} /></AspectRatio>
      </Card.Section>
      <Stack gap={8} mt="md">
        <Skeleton h={10} w="40%" />
        <Skeleton h={16} />
        <Skeleton h={16} w="70%" />
        <Skeleton h={22} w="45%" mt={4} />
        <Skeleton h={12} w="35%" />
      </Stack>
      <Skeleton h={36} mt="md" />
    </Card>
  )
}

function Cards({ count, columns }: { count: number; columns: 3 | 4 }) {
  return (
    <SimpleGrid cols={{ base: 2, sm: 3, md: columns }} spacing={{ base: 'sm', sm: 'lg' }}>
      {Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)}
    </SimpleGrid>
  )
}

// The shop page's grid of products
export function ProductGridSkeleton({ count = 6, columns = 3 }: { count?: number; columns?: 3 | 4 }) {
  return <Busy><Cards count={count} columns={columns} /></Busy>
}

// The home page under the hero: categories, then a shelf of products
export function HomeSkeleton() {
  return (
    <Busy>
      <Stack gap={56} mt={56}>
        <div>
          <Skeleton h={28} w={220} mb="md" />
          <SimpleGrid cols={{ base: 2, sm: 4 }}>
            {Array.from({ length: 4 }, (_, i) => (
              <Card key={i} withBorder radius="xl" padding="sm">
                <Card.Section><AspectRatio ratio={4 / 3}><Skeleton radius={0} /></AspectRatio></Card.Section>
                <Skeleton h={16} w="60%" mt="sm" />
                <Skeleton h={10} w="30%" mt={8} />
              </Card>
            ))}
          </SimpleGrid>
        </div>
        <div>
          <Skeleton h={28} w={260} mb="md" />
          <Cards count={4} columns={4} />
        </div>
      </Stack>
    </Busy>
  )
}

// A product page: breadcrumb, picture and thumbnails, then the details and the buttons
export function ProductPageSkeleton() {
  return (
    <Busy>
      <Stack gap="xl">
        <Skeleton h={14} w={260} />
        <Grid gap={40}>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <AspectRatio ratio={1}><Skeleton radius="xl" /></AspectRatio>
            <SimpleGrid cols={6} mt="sm" spacing="xs">
              {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} h={64} radius="md" />)}
            </SimpleGrid>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Stack gap="md">
              <Skeleton h={12} w={100} />
              <Skeleton h={36} w="80%" />
              <Skeleton h={30} w="40%" />
              <Skeleton h={14} w="30%" />
              <Group align="flex-end" wrap="nowrap">
                <Skeleton h={36} w={110} />
                <Skeleton h={42} style={{ flex: 1 }} />
              </Group>
              <Skeleton h={42} />
              <Skeleton h={84} radius="md" />
              <Skeleton h={14} />
              <Skeleton h={14} />
              <Skeleton h={14} w="60%" />
            </Stack>
          </Grid.Col>
        </Grid>
      </Stack>
    </Busy>
  )
}

// While a page's code is downloaded: we don't know yet which page, so a title and a shelf
export function PageSkeleton() {
  return (
    <Container size="lg" pt="xl">
      <Busy>
        <Skeleton h={32} w={280} mb="lg" />
        <Cards count={4} columns={4} />
      </Busy>
    </Container>
  )
}
