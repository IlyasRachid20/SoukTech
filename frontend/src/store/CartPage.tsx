import { useEffect } from 'react'
import { ActionIcon, Alert, Anchor, Box, Button, Card, Container, Divider, Grid, Group, NumberInput, Stack, Text, Title } from '@mantine/core'
import { useDocumentTitle } from '@mantine/hooks'
import { IconShoppingBag, IconTrash } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { Page } from '../api/types'
import { SHOP } from '../shop'
import { formatMoney } from '../utils/format'
import { t } from '../i18n'
import { paths } from '../paths'
import { useCart } from './cart/useCart'
import { AvailabilityText, ProductPicture } from './ProductBits'
import { useShopInfo } from './queries'
import { deliveryFeeFor, productPath, type ShopProduct } from './types'

// The cart, checked against the shop's latest prices and stock
export function CartPage() {
  useDocumentTitle(`${t.shop.cart.title} · ${SHOP.name}`)
  const cart = useCart()
  const info = useShopInfo()
  const ids = cart.lines.map((line) => line.productId)
  const latest = useQuery({
    queryKey: ['shop', 'cart', ids],
    queryFn: () => api<Page<ShopProduct>>('/api/shop/products', { query: { ids: ids.join(','), size: 100 } }),
    enabled: ids.length > 0,
  })
  const { refresh } = cart
  useEffect(() => {
    if (latest.data) refresh(latest.data.content)
  }, [latest.data, refresh])

  const productOf = (id: number) => latest.data?.content.find((p) => p.id === id)
  // Gone from the shop (hidden or deleted) or sold out since it was added
  const unavailable = latest.data
    ? cart.lines.filter((line) => (productOf(line.productId)?.availability ?? 'OUT_OF_STOCK') === 'OUT_OF_STOCK')
    : []

  if (cart.lines.length === 0) {
    return (
      <Container size="sm" py={80}>
        <Stack align="center">
          <IconShoppingBag size={56} color="var(--mantine-color-gray-4)" />
          <Title order={1} fz={28}>{t.shop.cart.empty}</Title>
          <Text c="dimmed">{t.shop.cart.emptyHint}</Text>
          <Button component={Link} to={paths.shop.catalog} size="md">{t.shop.cart.start}</Button>
        </Stack>
      </Container>
    )
  }

  return (
    <Container size="lg" pt="xl">
      <Title order={1} fz={30} mb="lg">{t.shop.cart.title}</Title>
      <Grid gap="xl">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Card withBorder radius="lg">
            <Stack>
              {cart.lines.map((line, index) => {
                const product = productOf(line.productId)
                return (
                  <div key={line.productId}>
                    {index > 0 && <Divider mb="md" />}
                    <Group wrap="nowrap" align="flex-start">
                      <div style={{ width: 88, flex: 'none', borderRadius: 10, overflow: 'hidden' }}>
                        <ProductPicture url={line.imageUrl} alt="" ratio={1} />
                      </div>
                      <Stack gap={6} style={{ flex: 1 }}>
                        <Anchor component={Link} to={productPath({ id: line.productId, slug: line.slug })} c="dark.8" fw={600}>
                          {line.name}
                        </Anchor>
                        <Text size="sm" c="dimmed">{t.shop.cart.each(formatMoney(line.price))}</Text>
                        {product
                          ? <AvailabilityText availability={product.availability} onlyLeft={product.onlyLeft} />
                          : latest.data && <Text size="sm" c="red.7">{t.shop.cart.unavailable}</Text>}
                        <Group gap="xs">
                          <NumberInput size="sm" w={100} min={1} max={Math.max(line.maxQuantity, 1)} value={line.quantity}
                            allowDecimal={false} clampBehavior="strict" aria-label={t.shop.cart.quantityOf(line.name)}
                            onChange={(value) => cart.setQuantity(line.productId, Number(value) || 1)} />
                          <ActionIcon variant="subtle" color="red" size={36} aria-label={t.shop.cart.remove(line.name)} onClick={() => cart.remove(line.productId)}>
                            <IconTrash size={18} />
                          </ActionIcon>
                        </Group>
                      </Stack>
                      <Text fw={700}>{formatMoney(line.price * line.quantity)}</Text>
                    </Group>
                  </div>
                )
              })}
            </Stack>
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card withBorder radius="lg">
            <Stack>
              <Text fw={700}>{t.shop.cart.summary}</Text>
              <Group justify="space-between">
                <Text c="dimmed">{t.shop.cart.items(cart.count)}</Text>
                <Text>{formatMoney(cart.subtotal)}</Text>
              </Group>
              {info.data && <DeliveryLine subtotal={cart.subtotal} deliveryFee={deliveryFeeFor(cart.subtotal, info.data)}
                freeFrom={info.data.freeDeliveryFrom} />}
              <Divider />
              <Group justify="space-between">
                <Text fw={700}>{t.common.total}</Text>
                <Text fw={800} fz="xl">{formatMoney(cart.subtotal + (info.data ? deliveryFeeFor(cart.subtotal, info.data) : 0))}</Text>
              </Group>
              {unavailable.length > 0 && (
                <Alert color="orange" variant="light">
                  {t.shop.cart.removeUnavailable}
                </Alert>
              )}
              <Button size="md" component={Link} to={paths.shop.checkout} disabled={unavailable.length > 0 || latest.isPending}>
                {t.shop.cart.checkout}
              </Button>
              <Text size="xs" c="dimmed" ta="center">{t.shop.cart.payOnDelivery}</Text>
              <Button variant="subtle" component={Link} to={paths.shop.catalog}>{t.shop.cart.continue}</Button>
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>

      {/* Phone: the total and the next step stay in view while going through the lines */}
      <Box hiddenFrom="md" h={64} aria-hidden />
      <Box hiddenFrom="md" className="buy-bar buy-bar--flush">
        <Text fw={800} fz="lg">{formatMoney(cart.subtotal + (info.data ? deliveryFeeFor(cart.subtotal, info.data) : 0))}</Text>
        <Button component={Link} to={paths.shop.checkout} disabled={unavailable.length > 0 || latest.isPending}
          aria-label={t.shop.cart.checkoutNamed(formatMoney(cart.subtotal + (info.data ? deliveryFeeFor(cart.subtotal, info.data) : 0)))}>
          {t.shop.cart.checkout}
        </Button>
      </Box>
    </Container>
  )
}

// "Livraison 30,00 DH", with how much more to spend for free delivery
export function DeliveryLine({ subtotal, deliveryFee, freeFrom }: { subtotal: number; deliveryFee: number; freeFrom: number }) {
  return (
    <div>
      <Group justify="space-between">
        <Text c="dimmed">{t.shop.cart.delivery}</Text>
        <Text c={deliveryFee === 0 ? 'teal.7' : undefined} fw={deliveryFee === 0 ? 600 : undefined}>
          {deliveryFee === 0 ? t.shop.cart.free : formatMoney(deliveryFee)}
        </Text>
      </Group>
      {deliveryFee > 0 && (
        <Text size="xs" c="dimmed">{t.shop.cart.freeFrom(formatMoney(freeFrom), formatMoney(freeFrom - subtotal))}</Text>
      )}
    </div>
  )
}
