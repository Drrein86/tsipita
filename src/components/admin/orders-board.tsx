import Link from "next/link";

import { OrderActions } from "@/components/admin/order-actions";
import { LineDetails } from "@/components/cart/cart-line-row";
import { Price } from "@/components/ui/price";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orders/status";
import { lineTotal } from "@/lib/pricing";
import type { DeliveryAddress, Order, OrderStatus } from "@/lib/types";
import { cn, toInternationalPhone } from "@/lib/utils";

export function formatAddress(address: DeliveryAddress): string {
  return [`${address.street} ${address.houseNumber}`, address.apartment, address.city].filter(Boolean).join(", ");
}

export const STATUS_STYLES: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "border-bone/20 text-ash",
  PENDING_CONFIRMATION: "border-brand text-bone bg-brand-dark/15",
  CONFIRMED: "border-smoke-gold/50 text-bone bg-smoke-gold/10",
  PREPARING: "border-smoke-gold/50 text-bone bg-smoke-gold/10",
  READY: "border-smoke-gold/60 text-bone bg-smoke-gold/15",
  OUT_FOR_DELIVERY: "border-smoke-gold/50 text-bone bg-smoke-gold/10",
  COMPLETED: "border-bone/20 text-ash",
  CANCELLED: "border-bone/15 text-ash/60",
};

type BoardOrder = Order & { notifications: { status: string }[] };

function notificationSummary(rows: { status: string }[]): string | null {
  if (rows.some((row) => row.status === "FAILED")) return "התראה נכשלה";
  if (rows.some((row) => row.status === "PENDING" || row.status === "PROCESSING")) return "התראות בתור";
  return null;
}

export function OrdersBoard({ orders, canRefund }: { orders: BoardOrder[]; canRefund: boolean }) {
  return (
    <ul className="space-y-4">
      {orders.map((order) => {
        const notice = notificationSummary(order.notifications);
        return (
          <li
            key={order.id}
            className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5"
            data-testid="admin-order"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-bone text-2xl leading-none">
                  <Link href={`/admin/orders/${order.id}`} className="hover:underline">
                    <span className="num">{order.reference}</span>
                  </Link>
                </h2>
                <p className="text-ash mt-1.5 text-[0.88rem]">
                  <span className="num">
                    {new Date(order.createdAt).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}
                  </span>
                  {" · "}
                  {order.orderType === "delivery" ? "משלוח" : "איסוף עצמי"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {notice ? (
                  <span className="border-brand/60 text-bone rounded-full border px-3 py-1 text-[0.78rem] font-bold">
                    {notice}
                  </span>
                ) : null}
                <span className="border-bone/20 text-ash rounded-full border px-3 py-1 text-[0.78rem] font-bold">
                  {order.paymentMethod === "online" ? "אשראי" : "מזומן/בקבלה"} · {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                </span>
                <span className={cn("rounded-full border px-3 py-1 text-[0.78rem] font-bold", STATUS_STYLES[order.status])}>
                  {ORDER_STATUS_LABELS[order.status]}
                </span>
              </div>
            </div>

            <dl className="mt-4 grid gap-3 text-[0.9rem] sm:grid-cols-2">
              <div>
                <dt className="text-ash">לקוח</dt>
                <dd className="text-bone font-semibold">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-ash">טלפון</dt>
                <dd>
                  <a href={`tel:${toInternationalPhone(order.phone)}`} className="text-bone num font-semibold underline">
                    {order.phone}
                  </a>
                </dd>
              </div>
              {order.address ? (
                <div className="sm:col-span-2">
                  <dt className="text-ash">כתובת</dt>
                  <dd className="text-bone font-semibold">
                    {formatAddress(order.address)}
                    {order.address.courierNote ? (
                      <span className="text-ash mt-1 block text-[0.82rem] font-normal">
                        לשליח: {order.address.courierNote}
                      </span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
            </dl>

            {order.note ? (
              <p className="border-bone/10 text-ash mt-3 rounded-xl border px-4 py-2.5 text-[0.88rem]">הערה: {order.note}</p>
            ) : null}

            <ul className="divide-bone/10 mt-4 divide-y">
              {order.lines.map((line) => (
                <li key={line.key} className="flex gap-3 py-2.5">
                  <span className="num text-ash shrink-0 text-sm font-bold">{line.quantity}×</span>
                  <span className="min-w-0 flex-1">
                    <span className="text-bone block font-semibold">
                      {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
                    </span>
                    <LineDetails line={line} />
                  </span>
                  <Price amount={lineTotal(line)} className="text-bone shrink-0 text-[0.92rem]" />
                </li>
              ))}
            </ul>

            <div className="border-bone/12 mt-4 flex flex-wrap items-start justify-between gap-3 border-t pt-4">
              <div className="flex items-baseline gap-2">
                <span className="text-ash text-[0.88rem]">סה״כ</span>
                <Price amount={order.totals.total} className="text-bone text-2xl" />
                {order.totals.discount > 0 ? (
                  <span className="text-brand-text text-[0.8rem]">
                    (הנחה <Price amount={order.totals.discount} className="text-brand-text" />)
                  </span>
                ) : null}
              </div>
              <OrderActions
                order={{
                  id: order.id,
                  reference: order.reference,
                  status: order.status,
                  orderType: order.orderType,
                  paymentStatus: order.paymentStatus,
                  paymentMethod: order.paymentMethod,
                }}
                canRefund={canRefund}
                compact
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
