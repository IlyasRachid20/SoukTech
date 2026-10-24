import { useState } from 'react'
import { Badge, Button, Drawer, Group, Pagination, Stack, Table, Text, Title } from '@mantine/core'
import { IconPlus, IconPrinter } from '@tabler/icons-react'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { Page, Sale } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { ConfirmModal } from '../components/ConfirmModal'
import { QueryState } from '../components/QueryState'
import { t } from '../i18n'
import { paths } from '../paths'
import { formatDateTime, formatMoney } from '../utils/format'
import { notifyError, notifySuccess } from '../utils/notify'
import { ORDER_STATUS } from '../utils/orderStatus'
import { useRefreshStock } from '../utils/refresh'

export function SalesPage() {
  const { isAdmin } = useAuth()
  const refresh = useRefreshStock()
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Sale | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const sales = useQuery({
    queryKey: ['sales', { page }],
    queryFn: () => api<Page<Sale>>('/api/sales', { query: { page: page - 1, size: 20 } }),
    placeholderData: keepPreviousData,
  })

  // Admins only: deleting a sale puts all its items back in stock
  const cancel = useMutation({
    mutationFn: (sale: Sale) => api(`/api/sales/${sale.id}`, { method: 'DELETE' }),
    onSuccess: (_, sale) => {
      notifySuccess(t.sales.cancelled(sale.id))
      setConfirmCancel(false)
      setSelected(null)
      refresh()
    },
    onError: notifyError,
  })

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>{t.sales.title}</Title>
        <Button component={Link} to={paths.admin.till} leftSection={<IconPlus size={16} />}>{t.sales.newSale}</Button>
      </Group>

      <QueryState isPending={sales.isPending} error={sales.error}>
        {sales.data && (
          <>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t.sales.number}</Table.Th>
                  <Table.Th>{t.common.date}</Table.Th>
                  <Table.Th>{t.common.customer}</Table.Th>
                  <Table.Th ta="right">{t.sales.items}</Table.Th>
                  <Table.Th ta="right">{t.common.total}</Table.Th>
                  <Table.Th>{t.sales.payment}</Table.Th>
                  <Table.Th>{t.sales.where}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {sales.data.content.map((s) => (
                  <Table.Tr key={s.id} onClick={() => setSelected(s)} style={{ cursor: 'pointer' }}>
                    <Table.Td>{s.id}</Table.Td>
                    <Table.Td>{formatDateTime(s.saleDate)}</Table.Td>
                    <Table.Td>{s.customer?.name ?? t.sales.walkIn}</Table.Td>
                    <Table.Td ta="right">{s.items.reduce((n, i) => n + i.quantity, 0)}</Table.Td>
                    <Table.Td ta="right" fw={600}>{formatMoney(s.total)}</Table.Td>
                    <Table.Td>{t.payment[s.paymentMethod]}</Table.Td>
                    <Table.Td><SaleBadge sale={s} /></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            {sales.data.content.length === 0 && <Text c="dimmed">{t.sales.none}</Text>}
            {sales.data.page.totalPages > 1 && <Pagination total={sales.data.page.totalPages} value={page} onChange={setPage} />}
          </>
        )}
      </QueryState>

      <Drawer opened={selected !== null} onClose={() => setSelected(null)} position="right" title={selected ? t.sales.sale(selected.id) : ''}>
        {selected && (
          <Stack>
            <Text size="sm" c="dimmed">{formatDateTime(selected.saleDate)} · {selected.customer?.name ?? t.sales.walkIn} · {t.payment[selected.paymentMethod]}</Text>
            <Table>
              <Table.Tbody>
                {selected.items.map((item) => (
                  <Table.Tr key={item.id}>
                    <Table.Td>{item.quantity} × {item.product.name}</Table.Td>
                    <Table.Td ta="right">{formatMoney(item.lineTotal)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            <Text fw={700} ta="right">{t.sales.totalLine(formatMoney(selected.total))}</Text>
            <Button component="a" href={paths.admin.receipt(selected.id)} target="_blank" rel="noopener" variant="default"
              leftSection={<IconPrinter size={16} />}>{t.sales.receipt}</Button>
            {selected.channel === 'ONLINE' && (
              <Text size="sm" c="dimmed">{t.sales.onlineNote(selected.orderNumber ?? '')}</Text>
            )}
            {isAdmin && selected.channel === 'STORE' && (
              <Button color="red" variant="light" onClick={() => setConfirmCancel(true)}>{t.sales.cancelSale}</Button>
            )}
          </Stack>
        )}
      </Drawer>

      {selected && confirmCancel && (
        <ConfirmModal opened onClose={() => setConfirmCancel(false)} title={t.sales.cancelTitle(selected.id)}
          confirmLabel={t.sales.cancelConfirm} loading={cancel.isPending} onConfirm={() => cancel.mutate(selected)}>
          {t.sales.cancelText(selected.items.length)}
        </ConfirmModal>
      )}
    </Stack>
  )
}

// Counter sale, or online order with its status
function SaleBadge({ sale }: { sale: Sale }) {
  if (sale.channel === 'STORE') return <Badge variant="light" color="gray">{t.sales.counter}</Badge>
  const status = ORDER_STATUS[sale.status as keyof typeof ORDER_STATUS]
  return <Badge variant="light" color={status.color}>{t.sales.online(status.label)}</Badge>
}
