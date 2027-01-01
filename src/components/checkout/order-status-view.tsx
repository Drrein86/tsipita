"use client";

import { useEffect, useState, useTransition } from "react";

import { refreshOrderStatus, retryOrderPayment } from "@/app/actions/orders";
import { LineDetails } from "@/components/cart/cart-line-row";
import { Button, ButtonAnchor, ButtonLink } from "@/components/ui/button";
import { ChatIcon, CheckIcon, PhoneIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { flushPendingPurchase } from "@/components/layout/google-analytics";
import { buildOrderWhatsAppUrl } from "@/lib/orders/whatsapp-click";
import { lineTotal } from "@/lib/pricing";
import type { OrderStatus, PublicOrder } from "@/lib/types";
import { cn, toInternationalPhone } from "@/lib/utils";

const HEADLINE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "ממתינים לאישור התשלום",
  PENDING_CONFIRMATION: "ההזמנה התקבלה",
  CONFIRMED: "המסעדה אישרה את ההזמנה",
  PREPARING: "ההזמנה בהכנה",
  READY: "ההזמנה מוכנה",
  OUT_FOR_DELIVERY: "ההזמנה בדרך אליך",
  COMPLETED: "ההזמנה הושלמה",
  CANCELLED: "ההזמנה בוטלה",
};

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "PENDING_CONFIRMATION", label: "התקבלה" },
  { status: "CONFIRMED", label: "אושרה" },
  { status: "PREPARING", label: "בהכנה" },
  { status: "READY", label: "מוכנה" },
];

const ORDER: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
];

const FINAL: OrderStatus[] = ["COMPLETED", "CANCELLED"];

export function OrderStatusView({
  token,
  initial,
  paymentReturn,
  phone,
  whatsapp,
}: {
  token: string;
  initial: PublicOrder;
  paymentReturn: "return" | "failed" | "cancelled" | null;
  phone: string | null;
  whatsapp?: string | null;
}) {
  const [order, setOrder] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (FINAL.includes(order.status)) return;
    const interval = order.status === "PENDING_PAYMENT" ? 4000 : 15000;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const result = await refreshOrderStatus(token);
        if (result.ok) setOrder(result.order);
      } catch {
        // Offline for a moment; the next tick tries again.
      }
    }, interval);
    return () => window.clearInterval(timer);
  }, [order.status, token]);

  const awaitingPayment = order.status === "PENDING_PAYMENT";

  // Back from online payment with the order placed: report the purchase
  // once (the checkout stored it before redirecting to the provider).
  useEffect(() => {
    if (!awaitingPayment && order.status !== "CANCELLED") {
      flushPendingPurchase(order.reference, order.paymentStatus);
    }
  }, [awaitingPayment, order.status, order.reference, order.paymentStatus]);
  const paymentFailed = awaitingPayment && (order.paymentStatus === "FAILED" || order.paymentStatus === "CANCELLED");
  const placed = !awaitingPayment && order.status !== "CANCELLED";
  const steps = order.orderType === "delivery" ? [...STEPS, { status: "OUT_FOR_DELIVERY" as const, label: "בדרך" }] : STEPS;
  const currentIndex = ORDER.indexOf(order.status);

  return (
    <div className="card-surface p-7 sm:p-10" data-testid="order-status">
      <div className="text-center">
        {placed ? (
          <span className="text-bone mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(135deg,#ff2a3d,#a80e1e)] shadow-[0_18px_44px_-12px_rgba(245,30,50,0.9)]">
            <CheckIcon className="h-10 w-10" />
          </span>
        ) : null}
        <h1 className="display-title text-[clamp(2.2rem,7vw,3.25rem)]" aria-live="polite">
          {paymentFailed ? "התשלום לא הושלם" : HEADLINE[order.status]}
        </h1>
        <p className="text-ash mt-4">
          מספר הזמנה:{" "}
          <span className="text-bone num font-black" data-testid="order-reference">
            {order.reference}
          </span>
        </p>
        {order.estimatedReadyAt && placed && !FINAL.includes(order.status) ? (
          <p className="text-ash mt-2 text-[0.92rem]">
            זמן מוכנות משוער:{" "}
            <span className="text-bone num font-bold">
              {new Date(order.estimatedReadyAt).toLocaleTimeString("he-IL", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Jerusalem",
              })}
            </span>
          </p>
        ) : null}
      </div>

      {awaitingPayment ? (
        <div className="border-gold/30 bg-gold/[0.06] mt-7 rounded-3xl border p-5 text-center">
          {paymentFailed ? (
            <>
              <p className="text-bone font-semibold">
                {paymentReturn === "cancelled" || order.paymentStatus === "CANCELLED"
                  ? "התשלום בוטל. ההזמנה עדיין לא נשלחה למסעדה."
                  : "התשלום נדחה. לא חויבת, וההזמנה עדיין לא נשלחה למסעדה."}
              </p>
              <Button
                type="button"
                size="lg"
                className="mt-4"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    setError(null);
                    const result = await retryOrderPayment(token);
                    if (result.ok) window.location.assign(result.paymentUrl);
                    else setError(result.error);
                  })
                }
              >
                {pending ? "פותח עמוד תשלום…" : "לנסות לשלם שוב"}
              </Button>
            </>
          ) : (
            <p className="text-bone font-semibold" role="status">
              מחכים לאישור מספק הסליקה. המסך יתעדכן לבד — אין צורך לרענן או לשלם שוב.
            </p>
          )}
          {error ? (
            <p role="alert" className="text-brand-text mt-3 text-[0.9rem] font-semibold">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      {placed ? (
        <ol className="mt-8 flex items-center justify-between gap-2" aria-label="התקדמות ההזמנה">
          {steps.map((step) => {
            const done = currentIndex >= ORDER.indexOf(step.status);
            return (
              <li key={step.status} className="flex flex-1 flex-col items-center gap-2 text-center">
                <span
                  className={cn(
                    "h-2 w-full rounded-full",
                    done ? "bg-brand" : "bg-bone/15",
                  )}
                  aria-hidden="true"
                />
                <span className={cn("text-[0.8rem] font-bold", done ? "text-bone" : "text-ash")}>
                  {step.label}
                  <span className="sr-only">{done ? " (בוצע)" : ""}</span>
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}

      {order.status === "CANCELLED" ? (
        <p className="text-ash mt-6 text-center leading-relaxed">
          {order.paymentStatus === "REFUND_PENDING"
            ? "החיוב יוחזר לאמצעי התשלום. לשאלות אפשר להתקשר למסעדה."
            : order.paymentStatus === "REFUNDED"
              ? "הכסף הוחזר לאמצעי התשלום."
              : "לשאלות אפשר להתקשר למסעדה."}
        </p>
      ) : null}

      <div className="border-bone/10 bg-bone/[0.025] mt-8 rounded-3xl border p-5">
        <ul className="divide-bone/10 divide-y">
          {order.lines.map((line) => (
            <li key={line.key} className="flex gap-3 py-2.5">
              <span className="num text-ash shrink-0 text-sm font-bold">{line.quantity}×</span>
              <span className="min-w-0 flex-1">
                <span className="text-bone block font-semibold">
                  {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
                </span>
                <LineDetails line={line} />
              </span>
              <Price amount={lineTotal(line)} className="text-bone shrink-0 text-[0.95rem]" />
            </li>
          ))}
        </ul>

        <dl className="border-bone/12 mt-4 space-y-1.5 border-t pt-4 text-[0.92rem]">
          <div className="flex items-baseline justify-between">
            <dt className="text-ash">סכום ביניים</dt>
            <dd>
              <Price amount={order.totals.subtotal} className="text-bone" />
            </dd>
          </div>
          {order.totals.discount > 0 ? (
            <div className="flex items-baseline justify-between">
              <dt className="text-smoke-gold">הנחה</dt>
              <dd className="text-smoke-gold">
                −<Price amount={order.totals.discount} />
              </dd>
            </div>
          ) : null}
          {order.orderType === "delivery" ? (
            <div className="flex items-baseline justify-between">
              <dt className="text-ash">דמי משלוח</dt>
              <dd className="text-bone">
                {order.totals.deliveryFee > 0 ? <Price amount={order.totals.deliveryFee} /> : "ללא עלות"}
              </dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="text-bone font-bold">
              {order.paymentStatus === "PAID" ? "שולם" : order.paymentMethod === "online" ? "לתשלום באשראי" : "לתשלום בקבלה"}
            </dt>
            <dd>
              <Price amount={order.totals.total} className="text-bone text-2xl" />
            </dd>
          </div>
        </dl>

        <p className="text-bone border-bone/10 mt-4 border-t pt-4 text-[0.92rem]">
          <span className="text-ash">{order.orderType === "delivery" ? "משלוח אל: " : "איסוף עצמי"}</span>
          {order.address
            ? `${order.address.street} ${order.address.houseNumber}${order.address.apartment ? `, ${order.address.apartment}` : ""}, ${order.address.city}`
            : null}
        </p>
      </div>

      {placed ? (
        <div className="mt-8 space-y-3 text-center">
          <ButtonAnchor
            href={buildOrderWhatsAppUrl(order, whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            size="lg"
            className="w-full sm:w-auto"
            data-testid="whatsapp-order-share"
            aria-describedby="whatsapp-order-hint"
          >
            <ChatIcon className="h-5 w-5" />
            שליחת ההזמנה בוואטסאפ
          </ButtonAnchor>
          <p id="whatsapp-order-hint" className="text-ash text-[0.88rem] leading-relaxed">
            ההזמנה כבר נשמרה אצלנו. הכפתור פותח WhatsApp עם הודעה מוכנה — לחצו שליחה שם כדי להעביר אותה גם בוואטסאפ.
          </p>
        </div>
      ) : null}

      <p className="text-ash/80 mt-5 text-center text-[0.82rem]">
        שמרו את הקישור לעמוד הזה כדי לעקוב אחרי ההזמנה.
      </p>

      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink href="/menu" size="lg" variant="outline">
          להזמנה נוספת
        </ButtonLink>
        {phone ? (
          <ButtonLink href={`tel:${toInternationalPhone(phone)}`} variant="outline" size="lg">
            <PhoneIcon className="h-5 w-5" />
            לדבר איתנו
          </ButtonLink>
        ) : null}
      </div>
    </div>
  );
}
