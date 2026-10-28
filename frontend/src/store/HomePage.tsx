import { Anchor, Box, Button, Card, Container, Group, Image, SimpleGrid, Skeleton, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { useDocumentTitle } from '@mantine/hooks'
import { IconArrowLeft, IconArrowRight, IconCash, IconMail, IconShieldCheck, IconTruckDelivery } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../api/client'
import { QueryState } from '../components/QueryState'
import { HomeSkeleton } from './Skeletons'
import { DIRECTION, t } from '../i18n'
import { paths } from '../paths'
import { SHOP } from '../shop'
import { ProductGrid } from './ProductCard'
import { ProductPicture } from './ProductBits'
import type { ShopHome, ShopProduct } from './types'

const FEATURES = [
  { icon: IconCash, ...t.shop.home.features.cash },
  { icon: IconTruckDelivery, ...t.shop.home.features.delivery },
  { icon: IconShieldCheck, ...t.shop.home.features.warranty },
  { icon: IconMail, title: t.shop.home.features.questions, text: SHOP.email },
]

export function HomePage() {
  useDocumentTitle(t.shop.home.title(SHOP.name, SHOP.tagline))
  const home = useQuery({ queryKey: ['shop', 'home'], queryFn: () => api<ShopHome>('/api/shop/home') })
  // The hero shows the three most expensive products on the home page: usually phones
  const showcase = uniquePictures([...(home.data?.bestSellers ?? []), ...(home.data?.deals ?? [])]
    .sort((a, b) => b.price - a.price)).slice(0, 3)

  // A best seller that can't be bought only disappoints: the ones in stock come first on the shelf
  const inStock = (home.data?.bestSellers ?? []).filter((p) => p.availability !== 'OUT_OF_STOCK')
  // Whole rows of four, so the grid never ends on a hole (fewer than four are shown as they are)
  const bestSellers = inStock.length >= 4 ? inStock.slice(0, inStock.length - (inStock.length % 4)) : inStock

  return (
    <>
      <Box bg="radial-gradient(55% 70% at 88% 12%, #dfe6ff 0%, transparent 65%), radial-gradient(45% 55% at 0% 100%, #eaf0ff 0%, transparent 70%), #f8faff">
        <Container size="lg" py={{ base: 40, md: 64 }}>
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={48}>
            <Stack justify="center" gap="lg">
              <Text c="brand.7" fw={600} size="sm" className="shop-eyebrow">{t.shop.home.eyebrow}</Text>
              <Title order={1} fz={{ base: 36, md: 56 }} lh={1.05} fw={700} style={{ letterSpacing: '-0.03em', textWrap: 'balance' }}>
                {t.shop.home.heroTitle}<Text span inherit c="brand.6">{t.shop.home.heroAccent}</Text>
              </Title>
              <Text c="dimmed" size="lg" maw={460}>
                {t.shop.home.heroText}
              </Text>
              <Group>
                <Button size="md" component={Link} to={paths.shop.catalog} rightSection={DIRECTION === 'rtl' ? <IconArrowLeft size={18} /> : <IconArrowRight size={18} />}>{t.shop.home.shopNow}</Button>
                {home.data?.deals.length ? (
                  <Button size="md" variant="default" component="a" href="#deals">{t.shop.home.seeDeals}</Button>
                ) : null}
              </Group>
            </Stack>
            <Showcase pictures={showcase} loading={home.isPending} />
          </SimpleGrid>
        </Container>
      </Box>

      <Container size="lg">
        <Card withBorder radius="xl" mt={-28} p="lg" shadow="md" style={{ borderColor: 'transparent' }}>
          <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <Group key={title} gap="sm" wrap="nowrap">
                <ThemeIcon size={44} radius="xl" variant="light"><Icon size={22} /></ThemeIcon>
                <div>
                  <Text fw={600} size="sm">{title}</Text>
                  <Text c="dimmed" size="xs">{text}</Text>
                </div>
              </Group>
            ))}
          </SimpleGrid>
        </Card>

        <QueryState isPending={home.isPending} error={home.error} fallback={<HomeSkeleton />}>
          {home.data && (
            <Stack gap={56} mt={56}>
              {home.data.deals.length > 0 && (
                <Box component="section" id="deals" aria-labelledby="deals-title" bg="brand.0" p={{ base: 'md', sm: 'xl' }}
                  style={{ scrollMarginTop: 90, borderRadius: 24 }}>
                  <SectionTitle id="deals-title" title={t.shop.home.deals} subtitle={t.shop.home.dealsHint} link={{ to: paths.shop.catalog, label: t.shop.home.allProducts }} />
                  <ProductGrid products={home.data.deals} />
                </Box>
              )}

              <section aria-labelledby="categories-title">
                <SectionTitle id="categories-title" title={t.shop.home.byCategory} link={{ to: paths.shop.catalog, label: t.shop.home.allProducts }} />
                <SimpleGrid cols={{ base: 2, sm: 4 }}>
                  {home.data.categories.map((category) => (
                    <Card key={category.id} component={Link} to={paths.shop.category(category.slug)} withBorder radius="xl" padding="sm" className="shop-cat">
                      <Card.Section><ProductPicture url={category.imageUrl} alt="" /></Card.Section>
                      <Text fw={600} mt="sm">{category.name}</Text>
                      <Text size="xs" c="dimmed">{t.shop.home.productCount(category.productCount)}</Text>
                    </Card>
                  ))}
                </SimpleGrid>
              </section>

              {bestSellers.length > 0 && (
                <section aria-labelledby="best-title">
                  <SectionTitle id="best-title" title={t.shop.home.bestSellers} subtitle={t.shop.home.bestSellersHint} />
                  <ProductGrid products={bestSellers} />
                </section>
              )}
            </Stack>
          )}
        </QueryState>
      </Container>
    </>
  )
}

function SectionTitle({ id, title, subtitle, link }: { id: string; title: string; subtitle?: string; link?: { to: string; label: string } }) {
  return (
    <Group justify="space-between" align="flex-end" mb="md">
      <div>
        <Title order={2} id={id} fz={26}>{title}</Title>
        {subtitle && <Text c="dimmed" size="sm">{subtitle}</Text>}
      </div>
      {link && <Anchor component={Link} to={link.to} fw={500} size="sm">{link.label} {DIRECTION === 'rtl' ? '←' : '→'}</Anchor>}
    </Group>
  )
}

// Three product pictures arranged on a card, for the hero
function Showcase({ pictures, loading }: { pictures: string[]; loading: boolean }) {
  // Held in place while the home data loads, so the hero doesn't change shape when the pictures arrive
  if (loading) return <Skeleton h={{ base: 260, md: 360 }} radius={32} />
  if (pictures.length === 0) return null
  return (
    <Box pos="relative" h={{ base: 260, md: 360 }}>
      <Card radius={32} shadow="xl" pos="absolute" inset={0} p={0} style={{ overflow: 'hidden' }}>
        <Image src={pictures[0]} alt="" h="100%" fit="cover" />
      </Card>
      {pictures.slice(1).map((url, index) => (
        <Card key={url} radius={20} shadow="lg" p={0} pos="absolute" w={{ base: 110, md: 150 }} h={{ base: 110, md: 150 }}
          style={{ overflow: 'hidden', border: '4px solid white', bottom: -20, ...(index === 0 ? { left: 12 } : { right: 12 }) }}>
          <Image src={url} alt="" h="100%" fit="cover" />
        </Card>
      ))}
    </Box>
  )
}

function uniquePictures(products: ShopProduct[]): string[] {
  return [...new Set(products.map((p) => p.imageUrl).filter((url): url is string => url !== null))]
}
