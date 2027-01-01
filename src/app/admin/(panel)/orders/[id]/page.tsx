import Link from "next/link";
import { notFound } from "next/navigation";

import { NotificationList } from "@/components/admin/notification-list";
import { OrderActions } from "@/components/admin/order-actions";
import { formatAddress, STATUS_STYLES } from "@/components/admin/orders-board";
import { PrintButton } from "@/components/admin/print-button";
import { LineDetails } from "@/components/cart/cart-line-row";
import { Price } from "@/components/ui/price";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/auth/permissions";
import { fromAgorot } from "@/lib/money";
import { getOrderDetail } from "@/lib/orders/repo";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orders/status";
import { lineTotal, variantDisplayLabel } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";
import type { OrderStatus, PaymentStatus } from "@/lib/types";
import { cn, toInternationalPhone } from "@/lib/utils";

const ACTOR_TEXT: Record<string, string> = {
  SYSTEM: "מערכת",
  CUSTOMER: "לקוח",
  ADMIN: "צוות",
  PROVIDER: "ספק סליקה",
};

const PAYMENT_ATTEMPT_TEXT: Record<string, string> = {
  CREATED: "נוצר",
  PENDING: "ממתין",
  SUCCEEDED: "הצליח",
  FAILED: "נכשל",
  CANCELLED: "בוטל",
  REFUNDED: "הוחזר",
};

function describeValue(type: string, value: string | null): string {
  if (!value) return "";
  if (type === "PAYMENT_STATUS_CHANGED") return PAYMENT_STATUS_LABELS[value as PaymentStatus] ?? value;
  return ORDER_STATUS_LABELS[value as OrderStatus] ?? value;
}

function when(date: Date): string {
  return date.toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
}

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const user = await requireAdmin("orders.view");
  const { id } = await params;
  const detail = await getOrderDetail(getPrisma(), id);
  if (!detail) notFound();
  const { order, events, payments, notifications } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="text-ash hover:text-bone text-sm font-bold print:hidden">
            → לכל ההזמנות
          </Link>
          <h1 className="text-bone mt-2 text-4xl leading-none">
            הזמנה <span className="num">{order.reference}</span>
          </h1>
          <p className="text-ash mt-2 text-[0.9rem]">
            <span className="num">{when(new Date(order.createdAt))}</span> ·{" "}
            {order.orderType === "delivery" ? "משלוח" : "איסוף עצמי"} ·{" "}
            {order.paymentMethod === "online" ? "תשלום מקוון" : "תשלום בקבלה"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("rounded-full border px-3 py-1 text-[0.85rem] font-bold", STATUS_STYLES[order.status])}>
            {ORDER_STATUS_LABELS[order.status]}
          </span>
          <span className="border-bone/20 text-ash rounded-full border px-3 py-1 text-[0.85rem] font-bold">
            {PAYMENT_STATUS_LABELS[order.paymentStatus]}
          </span>
          <PrintButton />
        </div>
      </div>

      <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6 print:border-0 print:p-0">
        <OrderActions
          order={{
            id: order.id,
            reference: order.reference,
            status: order.status,
            orderType: order.orderType,
            paymentStatus: order.paymentStatus,
            paymentMethod: order.paymentMethod,
          }}
          canRefund={can(user.role, "orders.refund")}
        />
        {order.cancelReason ? <p className="text-ash mt-3 text-sm">סיבת ביטול: {order.cancelReason}</p> : null}

        <dl className="mt-5 grid gap-4 text-[0.95rem] sm:grid-cols-2">
          <div>
            <dt className="text-ash text-[0.85rem]">לקוח</dt>
            <dd className="text-bone font-bold">{order.customerName}</dd>
          </div>
          <div>
            <dt className="text-ash text-[0.85rem]">טלפון</dt>
            <dd>
              <a href={`tel:${toInternationalPhone(order.phone)}`} className="text-bone num font-bold underline">
                {order.phone}
              </a>
            </dd>
          </div>
          {order.email ? (
            <div>
              <dt className="text-ash text-[0.85rem]">מייל</dt>
              <dd className="text-bone font-semibold" dir="ltr">
                {order.email}
              </dd>
            </div>
          ) : null}
          {order.address ? (
            <div className="sm:col-span-2">
              <dt className="text-ash text-[0.85rem]">כתובת למשלוח</dt>
              <dd className="text-bone font-bold">
                {formatAddress(order.address)}
                {order.address.courierNote ? (
                  <span className="text-ash mt-1 block text-[0.85rem] font-normal">לשליח: {order.address.courierNote}</span>
                ) : null}
              </dd>
            </div>
          ) : null}
          {order.estimatedReadyAt ? (
            <div>
              <dt className="text-ash text-[0.85rem]">זמן מוכנות משוער</dt>
              <dd className="text-bone num font-semibold">{when(new Date(order.estimatedReadyAt))}</dd>
            </div>
          ) : null}
        </dl>

        {order.note ? (
          <p className="border-bone/15 text-bone mt-4 rounded-xl border px-4 py-3 text-[0.95rem]">הערה: {order.note}</p>
        ) : null}

        <ul className="divide-bone/10 mt-5 divide-y">
          {order.lines.map((line) => (
            <li key={line.key} className="flex gap-3 py-3">
              <span className="num text-bone shrink-0 text-lg font-black">{line.quantity}×</span>
              <span className="min-w-0 flex-1">
                <span className="text-bone block text-lg font-bold">
                  {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
                  {variantDisplayLabel(line.variantLabel) ? <span className="text-ash font-normal"> · {variantDisplayLabel(line.variantLabel)}</span> : null}
                </span>
                <LineDetails line={line} />
              </span>
              <Price amount={lineTotal(line)} className="text-bone shrink-0" />
            </li>
          ))}
        </ul>

        <dl className="border-bone/12 mt-4 space-y-1 border-t pt-4 text-[0.92rem]">
          <div className="flex justify-between">
            <dt className="text-ash">סכום ביניים</dt>
            <dd>
              <Price amount={order.totals.subtotal} className="text-bone" />
            </dd>
          </div>
          {order.totals.discount > 0 ? (
            <div className="flex justify-between">
              <dt className="text-ash">הנחה{order.promotionTitle ? ` (${order.promotionTitle})` : ""}</dt>
              <dd>
                −<Price amount={order.totals.discount} className="text-brand-text" />
              </dd>
            </div>
          ) : null}
          {order.totals.deliveryFee > 0 ? (
            <div className="flex justify-between">
              <dt className="text-ash">דמי משלוח</dt>
              <dd>
                <Price amount={order.totals.deliveryFee} className="text-bone" />
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between text-lg">
            <dt className="text-bone font-bold">סה״כ</dt>
            <dd>
              <Price amount={order.totals.total} className="text-bone text-2xl" />
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-2 print:hidden">
        <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5">
          <h2 className="text-bone mb-3 text-xl leading-none">היסטוריה</h2>
          <ol className="space-y-2.5 text-[0.88rem]">
            {events.map((event) => (
              <li key={event.id} className="border-bone/10 border-s-2 ps-3">
                <p className="text-bone font-semibold">
                  {event.type === "CREATED"
                    ? "ההזמנה נקלטה"
                    : event.type === "PAYMENT_STATUS_CHANGED"
                      ? `תשלום: ${describeValue(event.type, event.fromValue)} ← ${describeValue(event.type, event.toValue)}`
                      : `${describeValue(event.type, event.fromValue)} ← ${describeValue(event.type, event.toValue)}`}
                </p>
                <p className="text-ash text-[0.8rem]">
                  <span className="num">{when(event.createdAt)}</span> · {ACTOR_TEXT[event.actorType] ?? event.actorType}
                  {event.actorLabel ? ` (${event.actorLabel})` : ""}
                  {event.reason ? ` · ${event.reason}` : ""}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-bone/12 bg-ink/60 space-y-5 rounded-[var(--radius-card)] border p-5">
          <div>
            <h2 className="text-bone mb-3 text-xl leading-none">התראות</h2>
            <NotificationList
              canResend={can(user.role, "orders.update")}
              rows={notifications.map((row) => ({
                id: row.id,
                channel: row.channel,
                audience: row.audience,
                template: row.template,
                status: row.status,
                attempts: row.attempts,
                lastError: row.lastError,
                sentAt: row.sentAt?.toISOString() ?? null,
              }))}
            />
          </div>
          {payments.length > 0 ? (
            <div>
              <h2 className="text-bone mb-3 text-xl leading-none">ניסיונות תשלום</h2>
              <ul className="divide-bone/10 divide-y text-[0.88rem]">
                {payments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="text-bone">
                      {payment.provider} · {PAYMENT_ATTEMPT_TEXT[payment.status] ?? payment.status}
                      {payment.failureReason ? <span className="text-ash"> · {payment.failureReason}</span> : null}
                    </span>
                    <span className="text-ash">
                      <Price amount={fromAgorot(payment.amountAgorot)} /> · <span className="num">{when(payment.createdAt)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
