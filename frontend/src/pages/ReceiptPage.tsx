import { Button, Center, Loader, Text } from '@mantine/core'
import { IconPrinter } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import type { Sale } from '../api/types'
import { t } from '../i18n'
import { paths } from '../paths'
import { LogoMark } from '../components/LogoMark'
import { SHOP } from '../shop'
import { formatDateTime, formatMoney } from '../utils/format'
import { messageOf } from '../utils/notify'

// A sale's receipt: a narrow column that fits a thermal printer (80 mm) and prints alone,
// without the buttons around it (see .ts-receipt in app.css)
export function ReceiptPage() {
  const { id } = useParams()
  const sale = useQuery({ queryKey: ['sale', id], queryFn: () => api<Sale>(`/api/sales/${id}`) })

  if (sale.isPending) return <Center py="xl"><Loader /></Center>
  if (sale.error) return <Center py="xl"><Text c="red">{t.common.couldNotLoad(messageOf(sale.error))}</Text></Center>

  const s = sale.data
  return (
    <div className="ts-receipt-page">
      <div className="ts-receipt-actions">
        <Button leftSection={<IconPrinter size={16} />} onClick={() => window.print()}>{t.receipt.print}</Button>
        <Button component={Link} to={paths.admin.sales} variant="default">{t.receipt.back}</Button>
      </div>
      <article className="ts-receipt" aria-label={t.receipt.title(s.id)}>
        <div className="ts-receipt-logo"><LogoMark tone="mono" compact height={46} /></div>
        <h1>{SHOP.name}</h1>
        <p className="ts-receipt-muted">{SHOP.email}</p>
        <p>
          {t.receipt.title(s.id)}
          <br />
          {formatDateTime(s.saleDate)}
        </p>
        {s.customer && <p>{t.receipt.customer(s.customer.name)}</p>}
        <table>
          <tbody>
            {s.items.map((item) => (
              <tr key={item.id}>
                <td>
                  {item.quantity} × {item.product.name}
                  {item.quantity > 1 && <div className="ts-receipt-muted">{formatMoney(item.unitPrice)}</div>}
                </td>
                <td className="ts-receipt-amount">{formatMoney(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="ts-receipt-total">
          <span>{t.receipt.total}</span>
          <span>{formatMoney(s.total)}</span>
        </p>
        <p>{t.receipt.paidBy(t.payment[s.paymentMethod])}</p>
        <p className="ts-receipt-muted ts-receipt-thanks">{t.receipt.thanks}</p>
      </article>
    </div>
  )
}
