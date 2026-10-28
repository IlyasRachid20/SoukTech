import { useState } from 'react'
import { Alert, Button, Card, Container, Divider, Group, Stack, Stepper, Text, TextInput, ThemeIcon, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useDocumentTitle, useMediaQuery } from '@mantine/hooks'
import { IconCircleCheck } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { api } from '../api/client'
import { SHOP } from '../shop'
import { formatDateTime, formatMoney } from '../utils/format'
import { messageOf } from '../utils/notify'
import { t } from '../i18n'
import { paths } from '../paths'
import { ORDER_STATUS_LABELS, type OrderStatus, type OrderView } from './types'

// Right after checkout: the confirmation (the order comes with the navigation, nothing is
// fetched). Opened later from a link, it asks for the phone number to show the order.
export function OrderPage() {
  const { number = '' } = useParams()
  const placed = (useLocation().state as { order?: OrderView } | null)?.order
  useDocumentTitle(`${t.shop.order.documentTitle(number)} · ${SHOP.name}`)

  if (placed?.orderNumber !== number) {
    return <TrackPage initialNumber={number} />
  }
  return (
    <Container size="md" pt="xl">
      <Stack>
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={48} radius="xl" color="teal"><IconCircleCheck size={28} /></ThemeIcon>
          <div>
            <Title order={1} fz={28}>{t.shop.order.thanks(placed.delivery.name.split(' ')[0])}</Title>
            <Text c="dimmed">{t.shop.order.placedBefore}<b>{placed.orderNumber}</b>{t.shop.order.placedAfter}</Text>
          </div>
        </Group>
        <Alert color="blue" variant="light">
          {t.shop.order.next(placed.delivery.phone, placed.delivery.city, formatMoney(placed.total))}
        </Alert>
        <OrderDetails order={placed} />
        <Group>
          <Button component={Link} to={paths.shop.catalog}>{t.shop.order.continue}</Button>
          <Button variant="default" component={Link} to={paths.shop.track}>{t.shop.order.track}</Button>
        </Group>
      </Stack>
    </Container>
  )
}

// Order number + the phone used: strangers can't read someone else's order
export function TrackPage({ initialNumber = '' }: { initialNumber?: string }) {
  useDocumentTitle(`${t.shop.order.trackTitle} · ${SHOP.name}`)
  const [order, setOrder] = useState<OrderView | null>(null)
  const form = useForm({
    initialValues: { orderNumber: initialNumber, phone: '' },
    validate: {
      orderNumber: (v) => (v.trim() ? null : t.shop.order.enterNumber),
      phone: (v) => (v.trim() ? null : t.shop.order.enterPhone),
    },
  })
  const track = useMutation({
    mutationFn: (values: typeof form.values) => api<OrderView>('/api/shop/orders/track', { method: 'POST', body: values }),
    onSuccess: setOrder,
  })

  return (
    <Container size="md" pt="xl">
      <Stack>
        <Title order={1} fz={28}>{t.shop.order.trackTitle}</Title>
        <Card withBorder radius="lg">
          <form onSubmit={form.onSubmit((values) => track.mutate(values))}>
            <Group align="flex-end">
              <TextInput label={t.shop.order.number} placeholder="TS-7K3F9Q" style={{ flex: 1 }} {...form.getInputProps('orderNumber')} />
              <TextInput label={t.shop.order.phone} type="tel" placeholder="06 12 34 56 78" style={{ flex: 1 }} {...form.getInputProps('phone')} />
              <Button type="submit" loading={track.isPending}>{t.shop.order.show}</Button>
            </Group>
          </form>
          {track.error && <Alert color="red" mt="md">{messageOf(track.error)}</Alert>}
        </Card>
        {order && <OrderDetails order={order} />}
      </Stack>
    </Container>
  )
}

const STEPS: OrderStatus[] = ['NEW', 'CONFIRMED', 'SHIPPED', 'DELIVERED']

function OrderDetails({ order }: { order: OrderView }) {
  const ended = order.status === 'CANCELLED' || order.status === 'RETURNED'
  // Four steps in a row don't fit a phone: they wrap in two rows, which reads as two separate lines
  const narrow = useMediaQuery('(max-width: 36em)')
  const when = (status: OrderStatus) => order.history.find((step) => step.status === status)?.at

  return (
    <Card withBorder radius="lg" p="lg">
      <Stack>
        <Group justify="space-between">
          <Text fw={700}>{t.shop.order.orderTitle(order.orderNumber)}</Text>
          <Text size="sm" c="dimmed">{t.shop.order.placedOn(formatDateTime(order.placedAt))}</Text>
        </Group>
        {ended ? (
          <Alert color="gray">{t.shop.order.ended(ORDER_STATUS_LABELS[order.status])}</Alert>
        ) : (
          <Stepper active={STEPS.indexOf(order.status) + 1} size="sm" allowNextStepsSelect={false} orientation={narrow ? 'vertical' : 'horizontal'}>
            {STEPS.map((status) => (
              <Stepper.Step key={status} label={ORDER_STATUS_LABELS[status]}
                description={when(status) ? formatDateTime(when(status)!) : undefined} />
            ))}
          </Stepper>
        )}
        <Divider />
        {order.items.map((item) => (
          <Group key={item.productId} justify="space-between" wrap="nowrap">
            <Text size="sm">{item.quantity} × {item.name}</Text>
            <Text size="sm">{formatMoney(item.lineTotal)}</Text>
          </Group>
        ))}
        <Group justify="space-between">
          <Text size="sm" c="dimmed">{t.shop.order.delivery}</Text>
          <Text size="sm">{order.deliveryFee === 0 ? t.shop.order.free : formatMoney(order.deliveryFee)}</Text>
        </Group>
        <Group justify="space-between">
          <Text fw={700}>{t.shop.order.toPay}</Text>
          <Text fw={800}>{formatMoney(order.total)}</Text>
        </Group>
        <Divider />
        <Text size="sm" c="dimmed">
          {t.shop.order.deliveryTo(order.delivery.name, order.delivery.address, order.delivery.city)}
        </Text>
      </Stack>
    </Card>
  )
}
