import type { OrderStatus } from '../api/types'
import { t } from '../i18n'

// What the staff reads for each status of an online order, and its colour
export const ORDER_STATUS: Record<OrderStatus, { label: string; color: string }> = {
  NEW: { label: t.orders.status.NEW, color: 'orange' },
  CONFIRMED: { label: t.orders.status.CONFIRMED, color: 'blue' },
  SHIPPED: { label: t.orders.status.SHIPPED, color: 'grape' },
  DELIVERED: { label: t.orders.status.DELIVERED, color: 'teal' },
  CANCELLED: { label: t.orders.status.CANCELLED, color: 'gray' },
  RETURNED: { label: t.orders.status.RETURNED, color: 'red' },
}
