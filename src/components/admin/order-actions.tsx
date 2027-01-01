"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  refundOrderAction,
  setOrderPaymentAction,
  updateOrderStatusAction,
  type ActionResult,
} from "@/app/actions/admin";
import { StatusMessage } from "@/components/admin/ui";
import { allowedManualPayment, allowedNextStatuses, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orders/status";
import type { OrderStatus, OrderType, PaymentMethod, PaymentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "אישור הזמנה",
  PREPARING: "התחלת הכנה",
  READY: "מוכנה",
  OUT_FOR_DELIVERY: "יצאה למשלוח",
  COMPLETED: "הושלמה",
};

export type OrderActionTarget = {
  id: string;
  reference: string;
  status: OrderStatus;
  orderType: OrderType;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
};

export function OrderActions({
  order,
  canRefund,
  compact = false,
}: {
  order: OrderActionTarget;
  canRefund: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  const next = allowedNextStatuses(order).filter((status) => status !== "CANCELLED");
  const canCancel = allowedNextStatuses(order).includes("CANCELLED");
  // Marking a manual refund needs the refund permission, same as a provider refund.
  const manualPayments = allowedManualPayment(order.paymentStatus, order.paymentMethod).filter(
    (status) => status !== "REFUNDED" || canRefund,
  );
  const refundable = canRefund && order.paymentMethod === "online" && ["PAID", "REFUND_PENDING"].includes(order.paymentStatus);

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const result = await action();
      setState(result);
      if (result.ok) {
        setCancelling(false);
        setReason("");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-3 print:hidden">
      <div className="flex flex-wrap gap-2">
        {next.map((status) => (
          <button
            key={status}
            type="button"
            disabled={pending}
            onClick={() => run(() => updateOrderStatusAction(order.id, status))}
            className="bg-brand-dark text-bone hover:bg-brand-dark/85 rounded-full px-4 py-2 text-sm font-black transition-colors disabled:opacity-60"
          >
            {ACTION_LABELS[status] ?? ORDER_STATUS_LABELS[status]}
          </button>
        ))}

        {manualPayments.map((status) => (
          <button
            key={status}
            type="button"
            disabled={pending}
            onClick={() => {
              const text =
                status === "PAID"
                  ? `לסמן שהתשלום על ${order.reference} התקבל?`
                  : `לסמן שהכסף על ${order.reference} הוחזר ללקוח מחוץ למערכת?`;
              if (window.confirm(text)) run(() => setOrderPaymentAction(order.id, status));
            }}
            className="border-smoke-gold/50 text-bone hover:bg-smoke-gold/10 rounded-full border px-4 py-2 text-sm font-bold transition-colors disabled:opacity-60"
          >
            {status === "PAID" ? "סימון כשולם" : `סימון: ${PAYMENT_STATUS_LABELS[status]}`}
          </button>
        ))}

        {refundable ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (window.confirm(`לבצע החזר כספי מלא דרך ספק הסליקה עבור ${order.reference}?`)) {
                run(() => refundOrderAction(order.id));
              }
            }}
            className="border-brand/60 text-bone hover:bg-brand-dark/15 rounded-full border px-4 py-2 text-sm font-bold transition-colors disabled:opacity-60"
          >
            החזר כספי
          </button>
        ) : null}

        {canCancel && !cancelling ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => setCancelling(true)}
            className={cn(
              "text-ash hover:text-bone rounded-full border border-transparent px-4 py-2 text-sm font-bold underline-offset-4 hover:underline",
              compact && "px-2",
            )}
          >
            ביטול הזמנה
          </button>
        ) : null}
      </div>

      {cancelling ? (
        <form
          className="border-brand/40 bg-brand/5 space-y-2 rounded-xl border p-3"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => updateOrderStatusAction(order.id, "CANCELLED", reason));
          }}
        >
          <label htmlFor={`cancel-${order.id}`} className="text-bone block text-sm font-bold">
            סיבת הביטול (חובה, נשמרת בהיסטוריה{order.paymentStatus === "PAID" ? "; התשלום יסומן להחזר" : ""})
          </label>
          <input
            id={`cancel-${order.id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
            required
            className="border-bone/12 bg-coal/60 text-bone focus:border-brand h-10 w-full rounded-lg border px-3 outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending || reason.trim().length < 2}
              className="bg-brand-dark text-bone rounded-full px-4 py-2 text-sm font-black disabled:opacity-60"
            >
              אישור ביטול
            </button>
            <button type="button" onClick={() => setCancelling(false)} className="text-ash px-3 text-sm font-bold">
              חזרה
            </button>
          </div>
        </form>
      ) : null}

      <StatusMessage state={state} />
    </div>
  );
}
