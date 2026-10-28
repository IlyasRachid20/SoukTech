import { useState } from 'react'
import { Alert, Box, Button, Card, Container, Divider, Grid, Group, Stack, Text, Textarea, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useDocumentTitle } from '@mantine/hooks'
import { IconCash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router'
import { api, ApiError } from '../api/client'
import { SHOP } from '../shop'
import { formatMoney } from '../utils/format'
import { t } from '../i18n'
import { paths } from '../paths'
import { messageOf } from '../utils/notify'
import { DeliveryLine } from './CartPage'
import { useCart } from './cart/useCart'
import { useShopInfo } from './queries'
import { deliveryFeeFor, type OrderView } from './types'

// The order form: who and where. No account and no card: the customer pays cash on delivery.
export function CheckoutPage() {
  useDocumentTitle(`${t.shop.checkout.title} · ${SHOP.name}`)
  const cart = useCart()
  const info = useShopInfo()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const form = useForm({
    initialValues: { name: '', phone: '', city: '', address: '', note: '' },
    validate: {
      name: (v) => (v.trim() ? null : t.shop.checkout.enterName),
      phone: (v) => (v.replace(/\D/g, '').length >= 9 ? null : t.shop.checkout.enterPhone),
      city: (v) => (v.trim() ? null : t.shop.checkout.enterCity),
      address: (v) => (v.trim() ? null : t.shop.checkout.enterAddress),
    },
  })

  const placeOrder = useMutation({
    mutationFn: (values: typeof form.values) => api<OrderView>('/api/shop/orders', {
      method: 'POST',
      body: { ...values, items: cart.lines.map((line) => ({ productId: line.productId, quantity: line.quantity })) },
    }),
    onMutate: () => setError(null),
    // To the confirmation first, then the cart is emptied (an empty cart on this page sends back to the cart)
    onSuccess: (order) => {
      navigate(paths.shop.order(order.orderNumber), { replace: true, state: { order } })
      cart.clear()
    },
    // Field errors go under the fields; a stock or limit problem is shown above the button
    onError: (e) => {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length > 0) form.setErrors(e.fieldErrors)
      else setError(messageOf(e))
    },
  })

  if (cart.lines.length === 0 && !placeOrder.isSuccess) {
    return <Navigate to={paths.shop.cart} replace />
  }
  const deliveryFee = info.data ? deliveryFeeFor(cart.subtotal, info.data) : 0

  return (
    <Container size="lg" pt="xl">
      <Title order={1} fz={30} mb="lg">{t.shop.checkout.title}</Title>
      <form id="checkout-form" onSubmit={form.onSubmit((values) => placeOrder.mutate(values))}>
        <Grid gap="xl">
          <Grid.Col span={{ base: 12, md: 7 }}>
            <Card withBorder radius="lg" p="lg">
              <Stack>
                <Text fw={700}>{t.shop.checkout.details}</Text>
                <TextInput label={t.shop.checkout.fullName} autoComplete="name" {...form.getInputProps('name')} />
                <TextInput label={t.shop.checkout.phone} description={t.shop.checkout.phoneHint} type="tel"
                  autoComplete="tel" placeholder="06 12 34 56 78" {...form.getInputProps('phone')} />
                <TextInput label={t.shop.checkout.city} autoComplete="address-level2" placeholder={t.shop.checkout.cityPlaceholder} {...form.getInputProps('city')} />
                <TextInput label={t.shop.checkout.address} autoComplete="street-address" {...form.getInputProps('address')} />
                <Textarea label={t.shop.checkout.note} placeholder={t.shop.checkout.notePlaceholder} rows={2} maxLength={500}
                  {...form.getInputProps('note')} />
              </Stack>
            </Card>
          </Grid.Col>

          <Grid.Col span={{ base: 12, md: 5 }}>
            <Card withBorder radius="lg" p="lg">
              <Stack>
                <Text fw={700}>{t.shop.checkout.yourOrder}</Text>
                {cart.lines.map((line) => (
                  <Group key={line.productId} justify="space-between" wrap="nowrap">
                    <Text size="sm">{line.quantity} × {line.name}</Text>
                    <Text size="sm" fw={500}>{formatMoney(line.price * line.quantity)}</Text>
                  </Group>
                ))}
                <Divider />
                <Group justify="space-between">
                  <Text c="dimmed">{t.shop.checkout.items}</Text>
                  <Text>{formatMoney(cart.subtotal)}</Text>
                </Group>
                {info.data && <DeliveryLine subtotal={cart.subtotal} deliveryFee={deliveryFee} freeFrom={info.data.freeDeliveryFrom} />}
                <Divider />
                <Group justify="space-between">
                  <Text fw={700}>{t.shop.checkout.toPay}</Text>
                  <Text fw={800} fz="xl">{formatMoney(cart.subtotal + deliveryFee)}</Text>
                </Group>
                {error && <Alert color="red" title={t.shop.checkout.notPlaced}>{error}</Alert>}
                <Button type="submit" size="md" loading={placeOrder.isPending} leftSection={<IconCash size={18} />}>
                  {t.shop.checkout.place}
                </Button>
                <Text size="xs" c="dimmed" ta="center">{t.shop.checkout.nothingNow}</Text>
              </Stack>
            </Card>
          </Grid.Col>
        </Grid>
      </form>

      {/* Phone: the total and the button stay in view, whichever field is being filled */}
      <Box hiddenFrom="md" h={64} aria-hidden />
      <Box hiddenFrom="md" className="buy-bar buy-bar--flush">
        <Text fw={800} fz="lg">{formatMoney(cart.subtotal + deliveryFee)}</Text>
        <Button type="submit" form="checkout-form" loading={placeOrder.isPending} leftSection={<IconCash size={18} />}
          aria-label={t.shop.checkout.placeNamed(formatMoney(cart.subtotal + deliveryFee))}>
          {t.shop.checkout.placeShort}
        </Button>
      </Box>
    </Container>
  )
}
