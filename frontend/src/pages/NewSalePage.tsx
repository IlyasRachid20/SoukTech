import { useEffect, useRef, useState } from 'react'
import { ActionIcon, Alert, Badge, Button, Card, Group, Modal, NumberInput, Paper, Select, Stack, Table, Text, Title } from '@mantine/core'
import { useDebouncedValue, useHotkeys } from '@mantine/hooks'
import { IconShoppingCartCheck, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useBlocker } from 'react-router'
import { api } from '../api/client'
import type { Customer, Page, Product, Sale } from '../api/types'
import { Price } from '../components/Price'
import { ProductThumb } from '../components/ProductThumb'
import { formatMoney } from '../utils/format'
import { messageOf, notifySuccess } from '../utils/notify'
import { useRefreshStock } from '../utils/refresh'

interface CartLine {
  product: Product
  quantity: number
}

// The till, in focus mode (TillLayout): the sale's lines on the left, the ticket on the right.
// F2 goes back to the product search, F9 completes the sale; both work while typing.
export function NewSalePage() {
  const refresh = useRefreshStock()
  const productSearchRef = useRef<HTMLInputElement>(null)
  const [customerId, setCustomerId] = useState<string | null>(null)
  const [customerSearch, setCustomerSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [debouncedCustomerSearch] = useDebouncedValue(customerSearch, 250)
  const [debouncedProductSearch] = useDebouncedValue(productSearch, 250)
  const [cart, setCart] = useState<CartLine[]>([])
  const [lastSale, setLastSale] = useState<Sale | null>(null)

  const customers = useQuery({
    queryKey: ['customers', { search: debouncedCustomerSearch, picker: true }],
    queryFn: () => api<Page<Customer>>('/api/customers', { query: { search: debouncedCustomerSearch, size: 20, sort: 'name,asc' } }),
  })
  const products = useQuery({
    queryKey: ['products', { search: debouncedProductSearch, picker: true }],
    queryFn: () => api<Page<Product>>('/api/products', { query: { search: debouncedProductSearch, size: 20, sort: 'name,asc' } }),
  })

  // What an empty picker should say: loading, the API's error, or really nothing found
  function pickerMessage(query: { isFetching: boolean; error: Error | null }, nothingFound: string) {
    if (query.error) return `Could not load: ${messageOf(query.error)}`
    if (query.isFetching) return 'Loading…'
    return nothingFound
  }

  const total = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0)
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0)

  function addProduct(id: string | null) {
    const product = products.data?.content.find((p) => String(p.id) === id)
    if (!product) return
    setLastSale(null)
    setCart((lines) => {
      const existing = lines.find((l) => l.product.id === product.id)
      if (existing) {
        return lines.map((l) => (l === existing ? { ...l, quantity: Math.min(l.quantity + 1, product.quantity) } : l))
      }
      return [...lines, { product, quantity: 1 }]
    })
    setProductSearch('')
    // Ready for the next product
    productSearchRef.current?.focus()
  }

  // One request for the whole sale: the API saves everything or nothing (e.g. if stock ran out meanwhile)
  const checkout = useMutation({
    mutationFn: () =>
      api<Sale>('/api/sales', {
        method: 'POST',
        body: { customerId: Number(customerId), items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity })) },
      }),
    onSuccess: (sale) => {
      notifySuccess(`Sale #${sale.id} recorded: ${formatMoney(sale.total)}`)
      setLastSale(sale)
      setCart([])
      setCustomerId(null)
      setCustomerSearch('')
      refresh()
      productSearchRef.current?.focus()
    },
  })

  const canComplete = Boolean(customerId) && cart.length > 0
  function complete() {
    if (canComplete && !checkout.isPending) checkout.mutate()
  }

  // An empty list of tags: the shortcuts also work while the cursor is in a search field
  useHotkeys([
    ['F2', () => productSearchRef.current?.focus()],
    ['F9', complete],
  ], [])

  // A sale in progress isn't lost by a stray click: leaving the till asks first.
  // Logging out (or a session that ends) is never held back.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    cart.length > 0 && currentLocation.pathname !== nextLocation.pathname && nextLocation.pathname !== '/admin/login')
  // Closing the tab or reloading the page with a sale in progress: the browser asks too
  useEffect(() => {
    if (cart.length === 0) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [cart.length])

  const customerOptions = (customers.data?.content ?? []).map((c) => ({
    value: String(c.id),
    label: c.email ? `${c.name} (${c.email})` : c.name,
  }))
  const productOptions = (products.data?.content ?? []).map((p) => ({
    value: String(p.id),
    label: `${p.name} · ${formatMoney(p.price)}${p.previousPrice ? ` (was ${formatMoney(p.previousPrice)})` : ''} · ${
      p.quantity === 0 ? 'out of stock' : `${p.quantity} in stock`}`,
    disabled: p.quantity === 0,
  }))

  return (
    <div className="ts-till">
      <Stack gap="md" miw={0}>
        <Title order={2}>New sale</Title>

        {lastSale && (
          <Alert color="green" title={`Sale #${lastSale.id} recorded`}>
            {lastSale.items.length} line(s), total {formatMoney(lastSale.total)}. <Link to="/admin/sales">See all sales</Link>
          </Alert>
        )}

        <Select
          ref={productSearchRef}
          size="md"
          label="Add a product"
          placeholder="Search a product by name"
          autoFocus
          searchable
          data={productOptions}
          value={null}
          onChange={addProduct}
          searchValue={productSearch}
          onSearchChange={setProductSearch}
          nothingFoundMessage={pickerMessage(products, 'No product found')}
          filter={({ options }) => options}
          rightSectionWidth={44}
          aria-keyshortcuts="F2"
          rightSection={<kbd className="ts-kbd" aria-hidden="true">F2</kbd>}
          renderOption={({ option }) => {
            const product = products.data?.content.find((p) => String(p.id) === option.value)
            return (
              <Group gap="sm" wrap="nowrap">
                {product && <ProductThumb product={product} size={32} />}
                <span>{option.label}</span>
              </Group>
            )
          }}
        />

        <Card withBorder p={0}>
          {cart.length === 0 ? (
            <Text c="dimmed" p="lg">The cart is empty: add products above.</Text>
          ) : (
            <Table.ScrollContainer minWidth={560}>
              <Table verticalSpacing="sm" horizontalSpacing="md">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Product</Table.Th>
                    <Table.Th ta="right">Unit price</Table.Th>
                    <Table.Th w={130}>Quantity</Table.Th>
                    <Table.Th ta="right">Line total</Table.Th>
                    <Table.Th w={48} />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {cart.map((line) => (
                    <Table.Tr key={line.product.id}>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap">
                          <ProductThumb product={line.product} size={36} />
                          <Stack gap={2}>
                            <Text size="sm" fw={500}>{line.product.name}</Text>
                            <StockBadge product={line.product} />
                          </Stack>
                        </Group>
                      </Table.Td>
                      <Table.Td ta="right"><Price price={line.product.price} previousPrice={line.product.previousPrice} /></Table.Td>
                      <Table.Td>
                        <NumberInput
                          aria-label={`Quantity of ${line.product.name}`}
                          value={line.quantity}
                          min={1}
                          max={line.product.quantity}
                          allowDecimal={false}
                          clampBehavior="strict"
                          onChange={(value) =>
                            setCart((lines) => lines.map((l) => (l === line ? { ...l, quantity: Math.max(1, Number(value) || 1) } : l)))
                          }
                        />
                      </Table.Td>
                      <Table.Td ta="right" fw={600}>{formatMoney(line.product.price * line.quantity)}</Table.Td>
                      <Table.Td>
                        <ActionIcon variant="subtle" color="red" aria-label={`Remove ${line.product.name}`}
                          onClick={() => setCart((lines) => lines.filter((l) => l !== line))}>
                          <IconTrash size={18} />
                        </ActionIcon>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Card>
      </Stack>

      <Paper withBorder p="md" className="ts-till-ticket" aria-label="Ticket">
        <Stack gap="md">
          <Select
            label="Customer"
            placeholder="Search a customer"
            searchable
            data={customerOptions}
            value={customerId}
            onChange={setCustomerId}
            searchValue={customerSearch}
            onSearchChange={setCustomerSearch}
            nothingFoundMessage={pickerMessage(customers, 'No customer found: add them on the Customers page')}
            filter={({ options }) => options}
          />
          <Group justify="space-between" c="dimmed">
            <Text size="sm">Items</Text>
            <Text size="sm" className="tabular">{itemCount}</Text>
          </Group>

          {checkout.error && <Alert color="red" title="The sale was not recorded">{messageOf(checkout.error)}</Alert>}

          <Stack gap="sm" className="ts-till-pay">
            {/* One text, "Total: MAD 9,599.80": what the tests and the end-to-end tests read */}
            <Text fz={26} fw={700} lh={1.2} className="tabular"
              style={{ borderTop: '1px dashed var(--mantine-color-gray-4)', paddingTop: 12, letterSpacing: '-0.01em' }}>
              Total: {formatMoney(total)}
            </Text>
            <Button size="lg" fullWidth leftSection={<IconShoppingCartCheck size={20} />}
              rightSection={<kbd className="ts-kbd" aria-hidden="true">F9</kbd>} aria-keyshortcuts="F9"
              disabled={!canComplete} loading={checkout.isPending} onClick={complete}>
              Complete sale
            </Button>
            {!customerId && cart.length > 0 && <Text size="sm" c="dimmed">Choose the customer to complete the sale.</Text>}
          </Stack>
        </Stack>
      </Paper>

      <Modal opened={blocker.state === 'blocked'} onClose={() => blocker.reset?.()} title="Leave the till?">
        <Stack>
          <Text size="sm">
            The sale in progress ({itemCount} {itemCount === 1 ? 'item' : 'items'}, {formatMoney(total)}) hasn't been recorded.
            Leaving the till discards it.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => blocker.reset?.()}>Stay on the till</Button>
            <Button color="red" onClick={() => blocker.proceed?.()}>Discard the sale and leave</Button>
          </Group>
        </Stack>
      </Modal>
    </div>
  )
}

// How much stock is left, in words and colour: green, orange when low, never colour alone
function StockBadge({ product }: { product: Product }) {
  if (product.lowStock) {
    return <Badge size="sm" variant="light" color="orange" w="fit-content">{product.quantity} left</Badge>
  }
  return <Badge size="sm" variant="light" color="green" w="fit-content">{product.quantity} in stock</Badge>
}
