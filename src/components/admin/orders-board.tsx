"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { updateOrderStatusAction } from "@/app/actions/admin";
import { StatusMessage } from "@/components/admin/ui";
import { LineDetails } from "@/components/cart/cart-line-row";
import { Price } from "@/components/ui/price";
import { lineTotal } from "@/lib/pricing";
import { toInternationalPhone } from "@/lib/utils";
import type { DeliveryAddress, Order, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatAddress(address: DeliveryAddress): string {
  return [
    `${address.street} ${address.houseNumber}`,
    address.apartment,
    address.city,
  ]
    .filter(Boolean)
    .join(", ");
}

const STATUSES: { value: OrderStatus; label: string }[] = [
  { value: "new", label: "חדשה" },
  { value: "confirmed", label: "אושרה" },
  { value: "preparing", label: "בהכנה" },
  { value: "ready", label: "מוכנה" },
  { value: "completed", label: "הושלמה" },
  { value: "cancelled", label: "בוטלה" },
];

const STATUS_STYLES: Record<OrderStatus, string> = {
  new: "border-brand text-bone bg-brand/15",
  confirmed: "border-smoke-gold/50 text-bone bg-smoke-gold/10",
  preparing: "border-smoke-gold/50 text-bone bg-smoke-gold/10",
  ready: "border-smoke-gold/60 text-bone bg-smoke-gold/15",
  completed: "border-bone/20 text-ash",
  cancelled: "border-bone/15 text-ash/60",
};

export function OrdersBoard({ orders }: { orders: Order[] }) {
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [state, setState] = useState<
    { ok: boolean; message?: string; error?: string } | null
  >(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const visible =
    filter === "open"
      ? orders.filter(
          (order) => !["completed", "cancelled"].includes(order.status),
        )
      : orders;

  function changeStatus(id: string, status: string) {
    startTransition(async () => {
      const result = await updateOrderStatusAction(id, status);
      setState(result);
      if (result.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {(["open", "all"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-bold transition-colors",
              filter === value
                ? "border-brand bg-brand text-bone"
                : "border-bone/20 text-ash hover:text-bone",
            )}
          >
            {value === "open" ? "פתוחות" : "הכול"}
          </button>
        ))}
      </div>

      <StatusMessage state={state} />

      {visible.length === 0 ? (
        <p className="border-bone/12 bg-ink/60 text-ash rounded-[var(--radius-card)] border px-5 py-10 text-center">
          {orders.length === 0
            ? "עוד לא נכנסו הזמנות."
            : "אין הזמנות פתוחות כרגע."}
        </p>
      ) : (
        <ul className="space-y-4">
          {visible.map((order) => (
            <li
              key={order.id}
              className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-bone text-2xl leading-none">
                    <span className="num">{order.reference}</span>
                  </h2>
                  <p className="text-ash mt-1.5 text-[0.88rem]">
                    <span className="num">
                      {new Date(order.createdAt).toLocaleString("he-IL")}
                    </span>
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full border px-3 py-1 text-[0.78rem] font-bold",
                    STATUS_STYLES[order.status],
                  )}
                >
                  {STATUSES.find((item) => item.value === order.status)?.label ??
                    order.status}
                </span>
              </div>

              <dl className="mt-4 grid gap-3 text-[0.9rem] sm:grid-cols-2">
                <div>
                  <dt className="text-ash">לקוח</dt>
                  <dd className="text-bone font-semibold">
                    {order.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-ash">טלפון</dt>
                  <dd>
                    <a
                      href={`tel:${toInternationalPhone(order.phone)}`}
                      className="text-bone num font-semibold underline"
                    >
                      {order.phone}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-ash">סוג הזמנה</dt>
                  <dd className="text-bone font-semibold">
                    {order.orderType === "delivery" ? "משלוח" : "איסוף עצמי"}
                  </dd>
                </div>
                {order.address ? (
                  <div>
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
                <p className="border-bone/10 text-ash mt-3 rounded-xl border px-4 py-2.5 text-[0.88rem]">
                  הערה: {order.note}
                </p>
              ) : null}

              <ul className="divide-bone/10 mt-4 divide-y">
                {order.lines.map((line) => (
                  <li key={line.key} className="flex gap-3 py-2.5">
                    <span className="num text-ash shrink-0 text-sm font-bold">
                      {line.quantity}×
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-bone block font-semibold">
                        {line.meal
                          ? `${line.meal.name} ${line.dishName}`
                          : line.dishName}
                      </span>
                      <LineDetails line={line} />
                    </span>
                    <Price
                      amount={lineTotal(line)}
                      className="text-bone shrink-0 text-[0.92rem]"
                    />
                  </li>
                ))}
              </ul>

              <div className="border-bone/12 mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <div className="flex items-baseline gap-2">
                  <span className="text-ash text-[0.88rem]">סה״כ</span>
                  <Price
                    amount={order.totals.total}
                    className="text-bone text-2xl"
                  />
                  {order.totals.discount > 0 ? (
                    <span className="text-brand text-[0.8rem]">
                      (הנחה{" "}
                      <Price
                        amount={order.totals.discount}
                        className="text-brand"
                      />
                      )
                    </span>
                  ) : null}
                </div>

                <label className="flex items-center gap-2">
                  <span className="text-ash text-[0.85rem] font-bold">
                    סטטוס
                  </span>
                  <select
                    value={order.status}
                    disabled={isPending}
                    onChange={(event) =>
                      changeStatus(order.id, event.target.value)
                    }
                    className="border-bone/15 bg-coal/60 text-bone focus:border-brand h-10 rounded-xl border px-3 text-sm outline-none"
                  >
                    {STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
