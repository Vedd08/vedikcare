import { customerEmail } from '../../server/customer-auth.js'
import { stageFor } from '../../server/courier.js'
import { db, must } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import type { OrderRow } from '../../server/types.js'
import type { MyOrder } from '../../src/shared/order-status.js'

type Row = Pick<
  OrderRow,
  'order_no' | 'public_token' | 'created_at' | 'qty' | 'total_paise' | 'payment_status' | 'fulfilment_status' | 'packed_at' | 'shipped_at' | 'delivered_at' | 'courier_status' | 'courier_etd'
>

export function toMyOrder(o: Row): MyOrder {
  const problem = !!o.courier_status && stageFor(o.courier_status) === 'problem'
  const done = o.fulfilment_status === 'delivered'
  return {
    orderNo: o.order_no,
    token: o.public_token,
    createdAt: o.created_at,
    qty: o.qty,
    totalPaise: o.total_paise,
    paymentStatus: o.payment_status as MyOrder['paymentStatus'],
    fulfilmentStatus: o.fulfilment_status,
    packedAt: o.packed_at,
    shippedAt: o.shipped_at,
    deliveredAt: o.delivered_at,
    courierStatus: done || problem || !o.courier_status ? null : o.courier_status.charAt(0).toUpperCase() + o.courier_status.slice(1).toLowerCase(),
    courierEtd: done || problem ? null : o.courier_etd,
    problem: !done && problem,
  }
}

/**
 * GET /api/account/orders — the signed-in customer's confirmed orders, newest first (up to 20).
 *   200 { orders: MyOrder[] } · 401 not signed in
 */
export async function GET(request: Request) {
  try {
    const email = customerEmail(request)
    if (!email) return json({ error: 'Please sign in.' }, { status: 401 })
    const rows = must(
      await db()
        .from('orders')
        .select('order_no, public_token, created_at, qty, total_paise, payment_status, fulfilment_status, packed_at, shipped_at, delivered_at, courier_status, courier_etd')
        .eq('email', email)
        .in('payment_status', ['paid', 'cod', 'refunded', 'partially_refunded'])
        .order('created_at', { ascending: false })
        .limit(20),
      'my orders',
    ) as Row[]
    return json({ orders: rows.map(toMyOrder) })
  } catch (err) {
    log('my_orders_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'We couldn’t load your orders. Please try again.' }, { status: 500 })
  }
}
