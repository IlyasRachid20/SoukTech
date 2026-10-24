import { useState } from 'react'
import { AreaChart } from '@mantine/charts'
import { Badge, Button, Card, Group, Progress, SegmentedControl, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core'
import { IconDownload } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { api, download } from '../api/client'
import type { CategorySales, DailySales, Page, Product, SalesSummary, TopProduct } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { QueryState } from '../components/QueryState'
import { t } from '../i18n'
import { daysAgo, formatCompact, formatDay, formatInteger, formatMoney } from '../utils/format'

const PERIODS = [7, 30, 90].map((days) => ({ label: t.dashboard.days(days), value: String(days) }))

type Range = { from: string; to: string }

export function DashboardPage() {
  const { isAdmin } = useAuth()
  const [days, setDays] = useState('30')
  const range = { from: daysAgo(Number(days) - 1), to: daysAgo(0) }

  // Reports are admin-only in the API, so cashiers only see the low stock
  if (!isAdmin) {
    return (
      <Stack>
        <Title order={2}>{t.dashboard.title}</Title>
        <LowStock />
      </Stack>
    )
  }
  return (
    <Stack>
      <Title order={2}>{t.dashboard.title}</Title>
      <SalesReports days={days} onDaysChange={setDays} range={range} />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <SalesByCategory range={range} />
        <LowStock />
      </SimpleGrid>
    </Stack>
  )
}

function SalesReports({ days, onDaysChange, range }: { days: string; onDaysChange: (days: string) => void; range: Range }) {
  const summary = useQuery({
    queryKey: ['reports', 'summary', range],
    queryFn: () => api<SalesSummary>('/api/reports/summary', { query: range }),
  })
  const byDay = useQuery({
    queryKey: ['reports', 'sales-by-day', range],
    queryFn: () => api<DailySales[]>('/api/reports/sales-by-day', { query: range }),
  })
  const top = useQuery({
    queryKey: ['reports', 'top-products', range],
    queryFn: () => api<TopProduct[]>('/api/reports/top-products', { query: { ...range, limit: 5 } }),
  })

  return (
    <Stack>
      <Group justify="space-between">
        <SegmentedControl data={PERIODS} value={days} onChange={onDaysChange} aria-label={t.dashboard.period} />
        <Button variant="light" leftSection={<IconDownload size={16} />}
          onClick={() => download('/api/reports/sales.csv', range)}>
          {t.dashboard.exportCsv}
        </Button>
      </Group>

      <QueryState isPending={summary.isPending} error={summary.error}>
        {summary.data && (
          <SimpleGrid cols={{ base: 2, md: 5 }}>
            <Kpi label={t.dashboard.revenue} value={formatMoney(summary.data.revenue)}
              hint={t.dashboard.online(formatMoney(summary.data.onlineRevenue), summary.data.onlineSalesCount)} />
            <Kpi label={t.dashboard.profit} value={formatMoney(summary.data.profit)}
              hint={summary.data.revenueWithoutCost > 0 ? t.dashboard.profitHint(formatMoney(summary.data.revenueWithoutCost)) : t.dashboard.profitAllKnown} />
            <Kpi label={t.dashboard.salesCount} value={formatInteger(summary.data.salesCount)} />
            <Kpi label={t.dashboard.itemsSold} value={formatInteger(summary.data.itemsSold)} />
            <Kpi label={t.dashboard.averageSale} value={formatMoney(summary.data.averageSale)} />
          </SimpleGrid>
        )}
      </QueryState>

      <SimpleGrid cols={{ base: 1, lg: 3 }}>
        <Card withBorder style={{ gridColumn: 'span 2' }}>
          <Text fw={600} mb="sm">{t.dashboard.revenuePerDay}</Text>
          <QueryState isPending={byDay.isPending} error={byDay.error}>
            <AreaChart
              h={260}
              data={(byDay.data ?? []).map((d) => ({ day: formatDay(d.date), revenue: d.revenue }))}
              dataKey="day"
              series={[{ name: 'revenue', label: t.dashboard.revenueSeries, color: 'brand.6' }]}
              curveType="monotone"
              withDots={false}
              valueFormatter={formatMoney}
              // The full "36 000,00 DH" doesn't fit the axis: short amounts there, full ones in the tooltip
              yAxisProps={{ tickFormatter: formatCompact, width: 48 }}
            />
          </QueryState>
        </Card>

        <Card withBorder>
          <Text fw={600} mb="sm">{t.dashboard.bestSellers}</Text>
          <QueryState isPending={top.isPending} error={top.error}>
            {top.data?.length ? (
              <Table>
                <Table.Tbody>
                  {top.data.map((p) => (
                    <Table.Tr key={p.productId}>
                      <Table.Td>{p.name}</Table.Td>
                      <Table.Td ta="right">{t.dashboard.sold(formatInteger(p.quantitySold))}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            ) : (
              <Text c="dimmed" size="sm">{t.dashboard.noSales}</Text>
            )}
          </QueryState>
        </Card>
      </SimpleGrid>
    </Stack>
  )
}

// Each category's share of the revenue, biggest first
function SalesByCategory({ range }: { range: Range }) {
  const byCategory = useQuery({
    queryKey: ['reports', 'sales-by-category', range],
    queryFn: () => api<CategorySales[]>('/api/reports/sales-by-category', { query: range }),
  })
  const total = (byCategory.data ?? []).reduce((sum, c) => sum + c.revenue, 0)

  return (
    <Card withBorder>
      <Text fw={600} mb="sm">{t.dashboard.byCategory}</Text>
      <QueryState isPending={byCategory.isPending} error={byCategory.error}>
        {byCategory.data?.length ? (
          <Stack gap="md">
            {byCategory.data.map((c) => {
              const share = total > 0 ? Math.round((c.revenue / total) * 100) : 0
              // Products without a category: the API groups them, the name is the interface's
              const name = c.categoryId === null ? t.common.uncategorized : c.name
              return (
                <div key={c.categoryId ?? 'none'}>
                  <Group justify="space-between" mb={4} wrap="nowrap">
                    <Text size="sm">{name}</Text>
                    <Text size="sm" fw={500}>
                      {formatMoney(c.revenue)} <Text span size="xs" c="dimmed">· {share}{'\u00a0'}%</Text>
                    </Text>
                  </Group>
                  <Progress value={share} aria-label={t.dashboard.share(name, share)} />
                </div>
              )
            })}
          </Stack>
        ) : (
          <Text c="dimmed" size="sm">{t.dashboard.noSales}</Text>
        )}
      </QueryState>
    </Card>
  )
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card withBorder>
      <Text size="sm" c="dimmed">{label}</Text>
      <Text fw={700} fz="xl">{value}</Text>
      {hint && <Text size="xs" c="dimmed">{hint}</Text>}
    </Card>
  )
}

function LowStock() {
  const lowStock = useQuery({
    queryKey: ['products', 'low-stock'],
    queryFn: () => api<Page<Product>>('/api/products/low-stock', { query: { size: 10 } }),
  })

  return (
    <Card withBorder>
      <Group justify="space-between" mb="sm">
        <Text fw={600}>{t.dashboard.lowStock}</Text>
        {lowStock.data && <Badge color={lowStock.data.page.totalElements ? 'red' : 'green'}>
          {t.dashboard.toReorder(lowStock.data.page.totalElements)}
        </Badge>}
      </Group>
      <QueryState isPending={lowStock.isPending} error={lowStock.error}>
        {lowStock.data?.content.length ? (
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t.common.product}</Table.Th>
                <Table.Th ta="right">{t.products.inStock}</Table.Th>
                <Table.Th ta="right">{t.products.minimum}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {lowStock.data.content.map((p) => (
                <Table.Tr key={p.id}>
                  <Table.Td>{p.name}</Table.Td>
                  <Table.Td ta="right" c={p.quantity === 0 ? 'red' : undefined} fw={p.quantity === 0 ? 700 : undefined}>
                    {p.quantity}
                  </Table.Td>
                  <Table.Td ta="right">{p.minQuantity}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        ) : (
          <Text c="dimmed" size="sm">{t.dashboard.allAboveMinimum}</Text>
        )}
      </QueryState>
    </Card>
  )
}
