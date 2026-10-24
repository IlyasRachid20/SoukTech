import { Button, Group, Modal, NumberInput, Select, Stack, Switch, Table, Text, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useCategories } from '../api/categories'
import { api } from '../api/client'
import type { PriceChange, Product } from '../api/types'
import { formatActor, formatDateTime, formatMoney } from '../utils/format'
import { QueryState } from './QueryState'
import { t } from '../i18n'
import { notifySuccess, showApiErrors } from '../utils/notify'
import { useRefreshStock } from '../utils/refresh'

interface ModalProps {
  opened: boolean
  onClose: () => void
}

// Create (product = null) or edit a product. Stock is changed with restock / correction instead.
export function ProductFormModal({ opened, onClose, product }: ModalProps & { product: Product | null }) {
  const refresh = useRefreshStock()
  const categories = useCategories()
  const form = useForm({
    initialValues: {
      name: product?.name ?? '',
      categoryId: product?.category ? String(product.category.id) : (null as string | null),
      description: product?.description ?? '',
      published: product?.published ?? true,
      price: product?.price ?? ('' as number | string),
      purchasePrice: product?.purchasePrice ?? ('' as number | string),
      quantity: 0 as number | string,
      minQuantity: product?.minQuantity ?? (0 as number | string),
    },
    validate: {
      name: (v) => (v.trim() ? null : t.common.enterName),
      price: (v) => (v === '' || Number(v) < 0 ? t.products.form.enterPrice : null),
    },
  })

  const save = useMutation({
    mutationFn: (values: typeof form.values) => {
      const body = {
        name: values.name,
        price: Number(values.price),
        purchasePrice: values.purchasePrice === '' ? null : Number(values.purchasePrice),
        minQuantity: Number(values.minQuantity) || 0,
        categoryId: values.categoryId ? Number(values.categoryId) : null,
        description: values.description.trim() || null,
        published: values.published,
      }
      return product
        ? api<Product>(`/api/products/${product.id}`, { method: 'PUT', body })
        : api<Product>('/api/products', { method: 'POST', body: { ...body, quantity: Number(values.quantity) || 0 } })
    },
    onSuccess: (saved) => {
      notifySuccess(product ? t.common.updated(saved.name) : t.products.created(saved.name))
      refresh()
      onClose()
    },
    onError: (error) => showApiErrors(form, error),
  })

  return (
    <Modal opened={opened} onClose={onClose} title={product ? t.products.form.editTitle(product.name) : t.products.form.newTitle}>
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <TextInput label={t.common.name} data-autofocus {...form.getInputProps('name')} />
          <Select
            label={t.products.category}
            placeholder={t.products.form.noCategory}
            clearable
            data={(categories.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
            {...form.getInputProps('categoryId')}
          />
          <Textarea label={t.products.form.description} placeholder={t.products.form.descriptionPlaceholder}
            rows={3} maxLength={2000} {...form.getInputProps('description')} />
          <NumberInput label={t.products.form.price} min={0} decimalScale={2} fixedDecimalScale {...form.getInputProps('price')} />
          <NumberInput label={t.products.form.purchasePrice} description={t.products.form.purchasePriceHint} min={0} decimalScale={2} fixedDecimalScale
            {...form.getInputProps('purchasePrice')} />
          {!product && <NumberInput label={t.products.form.initialStock} min={0} allowDecimal={false} {...form.getInputProps('quantity')} />}
          <NumberInput label={t.products.form.minimum} min={0} allowDecimal={false} {...form.getInputProps('minQuantity')} />
          <Switch label={t.products.form.published} description={t.products.form.publishedHint}
            {...form.getInputProps('published', { type: 'checkbox' })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
            <Button type="submit" loading={save.isPending}>{product ? t.common.save : t.products.form.create}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

// Every price change of a product: when, from what to what, and who changed it
export function PriceHistoryModal({ onClose, product }: { onClose: () => void; product: Product }) {
  const history = useQuery({
    queryKey: ['products', product.id, 'price-history'],
    queryFn: () => api<PriceChange[]>(`/api/products/${product.id}/price-history`),
  })

  return (
    <Modal opened onClose={onClose} title={t.products.priceHistory.title(product.name)} size="lg">
      <QueryState isPending={history.isPending} error={history.error}>
        {history.data?.length ? (
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t.common.date}</Table.Th>
                <Table.Th ta="right">{t.products.priceHistory.oldPrice}</Table.Th>
                <Table.Th ta="right">{t.products.priceHistory.newPrice}</Table.Th>
                <Table.Th>{t.common.by}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {history.data.map((c) => (
                <Table.Tr key={c.id}>
                  <Table.Td>{formatDateTime(c.changedAt)}</Table.Td>
                  <Table.Td ta="right">{formatMoney(c.oldPrice)}</Table.Td>
                  <Table.Td ta="right" c={c.newPrice < c.oldPrice ? 'green.8' : 'red.8'}>{formatMoney(c.newPrice)}</Table.Td>
                  <Table.Td>{formatActor(c.changedBy)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        ) : (
          <Text c="dimmed" size="sm">{t.products.priceHistory.unchanged}</Text>
        )}
        <Text c="dimmed" size="xs" mt="md">
          {t.products.priceHistory.rule}
        </Text>
      </QueryState>
    </Modal>
  )
}

// Goods received (restock, always adds) or a correction (count, damage, loss: + or -, reason required)
export function StockChangeModal({ opened, onClose, product, mode }: ModalProps & { product: Product; mode: 'restock' | 'adjust' }) {
  const refresh = useRefreshStock()
  const isRestock = mode === 'restock'
  const form = useForm({
    initialValues: { quantity: '' as number | string, reason: '' },
    validate: {
      quantity: (v) =>
        v === '' ? t.products.stockChange.enterQuantity
          : isRestock && Number(v) < 1 ? t.products.stockChange.atLeast1
            : !isRestock && Number(v) === 0 ? t.products.stockChange.notZero : null,
      reason: (v) => (!isRestock && !v.trim() ? t.products.stockChange.explain : null),
    },
  })

  const save = useMutation({
    mutationFn: ({ quantity, reason }: typeof form.values) =>
      isRestock
        ? api<Product>(`/api/products/${product.id}/restock`, { method: 'POST', body: { quantity: Number(quantity), reason: reason || null } })
        : api<Product>(`/api/products/${product.id}/adjustments`, { method: 'POST', body: { quantityChange: Number(quantity), reason } }),
    onSuccess: (saved) => {
      notifySuccess(t.products.stockChange.done(saved.name, saved.quantity))
      refresh()
      onClose()
    },
    onError: (error) => showApiErrors(form, error),
  })

  return (
    <Modal opened={opened} onClose={onClose} title={isRestock ? t.products.stockChange.restockTitle(product.name) : t.products.stockChange.adjustTitle(product.name)}>
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <Text size="sm" c="dimmed">{t.products.stockChange.current(product.quantity)}</Text>
          <NumberInput
            label={isRestock ? t.products.stockChange.received : t.products.stockChange.change}
            allowDecimal={false}
            min={isRestock ? 1 : undefined}
            data-autofocus
            {...form.getInputProps('quantity')}
          />
          <TextInput
            label={isRestock ? t.products.stockChange.reasonOptional : t.products.stockChange.reason}
            placeholder={isRestock ? t.products.stockChange.restockPlaceholder : t.products.stockChange.adjustPlaceholder}
            {...form.getInputProps('reason')}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
            <Button type="submit" loading={save.isPending}>{isRestock ? t.products.stockChange.addToStock : t.products.stockChange.apply}</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
