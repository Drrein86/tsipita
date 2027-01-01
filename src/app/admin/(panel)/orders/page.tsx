import Link from "next/link";

import { AutoRefresh } from "@/components/admin/auto-refresh";
import { OrdersBoard } from "@/components/admin/orders-board";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/auth/permissions";
import { israelMidnight } from "@/lib/admin/dashboard";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orders/status";
import { listOrders, type OrderFilter } from "@/lib/orders/repo";
import { getPrisma } from "@/lib/prisma";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

const STATUS_VALUES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];
const PAYMENT_VALUES = Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[];

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function dateParam(value: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

const controlClass =
  "border-bone/12 bg-coal/60 text-bone focus:border-brand h-10 rounded-xl border px-3 text-sm outline-none";

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const user = await requireAdmin("orders.view");
  const params = await searchParams;

  const query = one(params.q).slice(0, 60);
  const statusParam = one(params.status) || "active";
  const status: OrderFilter["status"] =
    statusParam === "all" || statusParam === "active"
      ? statusParam
      : STATUS_VALUES.includes(statusParam as OrderStatus)
        ? (statusParam as OrderStatus)
        : "active";
  const payment = PAYMENT_VALUES.includes(one(params.payment) as PaymentStatus) ? (one(params.payment) as PaymentStatus) : undefined;
  const type = one(params.type) === "delivery" || one(params.type) === "pickup" ? (one(params.type) as "delivery" | "pickup") : undefined;
  const from = dateParam(one(params.from));
  const to = dateParam(one(params.to));
  const notificationsFailed = one(params.notifications) === "failed";
  const page = Math.max(1, Number(one(params.page)) || 1);

  const toEnd = to ? new Date(israelMidnight(to).getTime() + 86_400_000) : undefined;
  const result = await listOrders(getPrisma(), {
    query: query || undefined,
    status: notificationsFailed ? "all" : status,
    paymentStatus: payment,
    orderType: type,
    from: from ? israelMidnight(from) : undefined,
    to: toEnd,
    notificationsFailed,
    page,
    pageSize: 20,
  });

  const pageLink = (target: number) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      const v = one(value);
      if (v && key !== "page") next.set(key, v);
    }
    next.set("page", String(target));
    return `/admin/orders?${next}`;
  };

  return (
    <div className="space-y-6">
      {status === "active" && !query && page === 1 ? <AutoRefresh seconds={20} /> : null}
      <div>
        <h1 className="text-bone text-4xl leading-none">הזמנות</h1>
        <p className="text-ash mt-2">
          {status === "active" ? "הזמנות פתוחות — המסך מתרענן אוטומטית." : "חיפוש וסינון בכל ההזמנות."}
        </p>
      </div>

      <form method="get" className="border-bone/12 bg-ink/60 flex flex-wrap items-end gap-3 rounded-2xl border p-4" role="search">
        <label className="flex flex-col gap-1">
          <span className="text-ash text-[0.78rem] font-bold">חיפוש</span>
          <input name="q" defaultValue={query} placeholder="מספר, שם או טלפון" className={`${controlClass} w-56`} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-ash text-[0.78rem] font-bold">סטטוס</span>
          <select name="status" defaultValue={status} className={controlClass}>
            <option value="active">פתוחות</option>
            <option value="all">הכול</option>
            {STATUS_VALUES.map((value) => (
              <option key={value} value={value}>
                {ORDER_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-ash text-[0.78rem] font-bold">תשלום</span>
          <select name="payment" defaultValue={payment ?? ""} className={controlClass}>
            <option value="">הכול</option>
            {PAYMENT_VALUES.map((value) => (
              <option key={value} value={value}>
                {PAYMENT_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-ash text-[0.78rem] font-bold">סוג</span>
          <select name="type" defaultValue={type ?? ""} className={controlClass}>
            <option value="">הכול</option>
            <option value="pickup">איסוף</option>
            <option value="delivery">משלוח</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-ash text-[0.78rem] font-bold">מתאריך</span>
          <input type="date" name="from" defaultValue={from ?? ""} className={controlClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-ash text-[0.78rem] font-bold">עד תאריך</span>
          <input type="date" name="to" defaultValue={to ?? ""} className={controlClass} />
        </label>
        <button type="submit" className="bg-brand-dark text-bone h-10 rounded-full px-5 text-sm font-black">
          סינון
        </button>
        <Link href="/admin/orders" className="text-ash hover:text-bone h-10 px-2 text-sm font-bold leading-10">
          איפוס
        </Link>
      </form>

      {notificationsFailed ? (
        <p className="text-ash text-sm">מוצגות הזמנות שיש בהן התראה שנכשלה.</p>
      ) : null}

      <p className="text-ash text-sm">
        <span className="num">{result.total}</span> הזמנות
      </p>

      {result.orders.length === 0 ? (
        <p className="border-bone/12 bg-ink/60 text-ash rounded-[var(--radius-card)] border px-5 py-10 text-center">
          {status === "active" && !query ? "אין הזמנות פתוחות כרגע." : "לא נמצאו הזמנות שמתאימות לחיפוש."}
        </p>
      ) : (
        <OrdersBoard orders={result.orders} canRefund={can(user.role, "orders.refund")} />
      )}

      {result.pages > 1 ? (
        <nav aria-label="דפדוף" className="flex items-center justify-center gap-3">
          {page > 1 ? (
            <Link href={pageLink(page - 1)} className="text-brand-text font-bold underline">
              הקודם
            </Link>
          ) : null}
          <span className="text-ash num text-sm">
            {page} / {result.pages}
          </span>
          {page < result.pages ? (
            <Link href={pageLink(page + 1)} className="text-brand-text font-bold underline">
              הבא
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
