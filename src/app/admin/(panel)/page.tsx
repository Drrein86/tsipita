import Link from "next/link";
import type { ReactNode } from "react";

import { OrderingSwitch } from "@/components/admin/ordering-switch";
import { Price } from "@/components/ui/price";
import { dashboardData } from "@/lib/admin/dashboard";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/auth/permissions";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orders/status";
import { referenceOf } from "@/lib/orders/repo";
import { getPrisma } from "@/lib/prisma";
import { getSettings } from "@/lib/store";

export default async function AdminDashboardPage({ searchParams }: PageProps<"/admin">) {
  const user = await requireAdmin();
  const settings = await getSettings();
  const data = await dashboardData(getPrisma(), settings);
  const denied = (await searchParams).denied === "1";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">סקירה</h1>
        <p className="text-ash mt-2">מה שצריך לדעת עכשיו. כל המספרים מחושבים מהזמנות שנשמרו במערכת.</p>
      </div>

      {denied ? (
        <p role="alert" className="border-brand/50 bg-brand/10 text-bone rounded-xl border px-4 py-3 text-sm font-semibold">
          אין לך הרשאה למסך שביקשת.
        </p>
      ) : null}

      <OrderingSwitch accepting={settings.acceptingOrders} canEdit={can(user.role, "settings.edit")} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="הזמנות פתוחות" value={data.openTotal} href="/admin/orders" />
        <Stat
          label="מכירות היום"
          value={<Price amount={data.sales.today.total} className="text-bone text-3xl" />}
          note={`${data.sales.today.count} הזמנות`}
        />
        <Stat
          label="מכירות השבוע"
          value={<Price amount={data.sales.week.total} className="text-bone text-3xl" />}
          note={`${data.sales.week.count} הזמנות`}
        />
        <Stat
          label="מכירות החודש"
          value={<Price amount={data.sales.month.total} className="text-bone text-3xl" />}
          note={`${data.sales.month.count} הזמנות`}
        />
        <Stat label="ממוצע הזמנה (חודש)" value={<Price amount={data.averageOrder} className="text-bone text-3xl" />} />
        <Stat label="ביטולים החודש" value={data.cancelledMonth} />
        <Stat label="תשלומים שנכשלו (שבוע)" value={data.paymentFailures} tone={data.paymentFailures > 0 ? "warn" : undefined} />
        <Stat
          label="התראות שנכשלו / תקועות"
          value={`${data.notifications.failed} / ${data.notifications.stuck}`}
          tone={data.notifications.failed + data.notifications.stuck > 0 ? "warn" : undefined}
          href="/admin/orders?notifications=failed"
          note={data.notifications.waiting > 0 ? `${data.notifications.waiting} ממתינות להגדרת ערוץ` : undefined}
        />
      </div>

      {data.warnings.length > 0 ? (
        <section className="border-smoke-gold/40 bg-smoke-gold/8 rounded-[var(--radius-card)] border p-5">
          <h2 className="text-bone text-xl leading-none">דורש תשומת לב</h2>
          <ul className="text-ash mt-3 space-y-1.5 text-[0.92rem]">
            {data.warnings.map((warning) => (
              <li key={warning.text}>
                {warning.text} —{" "}
                <Link href={warning.href} className="text-brand underline">
                  לטיפול
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-bone text-2xl leading-none">הזמנות אחרונות</h2>
            <Link href="/admin/orders" className="text-brand text-sm font-bold underline">
              לכל ההזמנות
            </Link>
          </div>
          {data.recent.length === 0 ? (
            <p className="text-ash">עוד לא נכנסו הזמנות.</p>
          ) : (
            <ul className="divide-bone/10 divide-y">
              {data.recent.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="hover:bg-bone/5 -mx-2 flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3"
                  >
                    <div>
                      <p className="text-bone font-bold">
                        <span className="num">{referenceOf(order.number)}</span> · {order.customerName}
                      </p>
                      <p className="text-ash text-[0.82rem]">
                        {order.orderType === "DELIVERY" ? "משלוח" : "איסוף עצמי"} ·{" "}
                        <span className="num">
                          {new Date(order.createdAt).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}
                        </span>{" "}
                        · {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="border-bone/20 text-ash rounded-full border px-3 py-1 text-[0.78rem] font-bold">
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <Price amount={order.total} className="text-bone" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
          <h2 className="text-bone mb-4 text-2xl leading-none">הנמכרים ביותר החודש</h2>
          {data.topProducts.length === 0 ? (
            <p className="text-ash">אין עדיין נתונים לחודש הזה.</p>
          ) : (
            <ol className="space-y-3">
              {data.topProducts.map((product, index) => (
                <li key={product.name} className="flex items-center justify-between gap-3">
                  <span className="text-bone font-semibold">
                    <span className="num text-ash me-2">{index + 1}.</span>
                    {product.name}
                  </span>
                  <span className="text-ash text-[0.85rem]">
                    <span className="num">{product.quantity}</span> יח׳ · <Price amount={product.revenue} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  note,
  href,
  tone,
}: {
  label: string;
  value: ReactNode;
  note?: string;
  href?: string;
  tone?: "warn";
}) {
  const body = (
    <>
      <p className="text-ash text-[0.82rem] font-bold">{label}</p>
      <p className="text-bone num mt-2 text-3xl font-black">{value}</p>
      {note ? <p className="text-ash mt-1 text-[0.78rem]">{note}</p> : null}
    </>
  );
  const className = `block rounded-2xl border p-5 ${tone === "warn" ? "border-brand/50 bg-brand/8" : "border-bone/12 bg-ink/60"}`;
  return href ? (
    <Link href={href} className={`${className} hover:border-bone/30 transition-colors`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
