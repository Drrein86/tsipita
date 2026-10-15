import Link from "next/link";

import { Price } from "@/components/ui/price";
import { getMenu, getSettings, listOrders, listReviews } from "@/lib/store";

const STATUS_LABELS: Record<string, string> = {
  new: "חדשה",
  confirmed: "אושרה",
  preparing: "בהכנה",
  ready: "מוכנה",
  completed: "הושלמה",
  cancelled: "בוטלה",
};

export default async function AdminDashboardPage() {
  const [orders, menu, settings, reviews] = await Promise.all([
    listOrders(),
    getMenu(),
    getSettings(),
    listReviews(),
  ]);

  const openOrders = orders.filter(
    (order) => !["completed", "cancelled"].includes(order.status),
  );
  const revenue = orders
    .filter((order) => order.status === "completed")
    .reduce((sum, order) => sum + order.totals.total, 0);

  const missingDetails = [
    !settings.phone && "טלפון",
    !settings.street && "כתובת",
    !settings.openingHours.some((hour) => hour.opens && hour.closes) &&
      "שעות פעילות",
  ].filter(Boolean) as string[];

  const dishesWithoutImage = menu.dishes.filter((dish) => !dish.imageUrl);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">סקירה</h1>
        <p className="text-ash mt-2">מה שצריך לדעת עכשיו.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="הזמנות פתוחות" value={String(openOrders.length)} />
        <Stat label="סך ההזמנות" value={String(orders.length)} />
        <Stat label="מנות פעילות" value={String(
          menu.dishes.filter((dish) => dish.isAvailable).length,
        )} />
        <Stat
          label="הכנסות מהזמנות שהושלמו"
          value={<Price amount={revenue} className="text-bone text-3xl" />}
        />
      </div>

      {(missingDetails.length > 0 || dishesWithoutImage.length > 0) && (
        <section className="border-smoke-gold/40 bg-smoke-gold/8 rounded-[var(--radius-card)] border p-5">
          <h2 className="text-bone text-xl leading-none">
            מה עוד צריך להשלים
          </h2>
          <ul className="text-ash mt-3 space-y-1.5 text-[0.92rem]">
            {missingDetails.length > 0 ? (
              <li>
                פרטי עסק חסרים: {missingDetails.join(", ")} —{" "}
                <Link href="/admin/settings" className="text-brand underline">
                  להגדרות
                </Link>
              </li>
            ) : null}
            {dishesWithoutImage.length > 0 ? (
              <li>
                <span className="num">{dishesWithoutImage.length}</span> מנות
                ללא תמונה —{" "}
                <Link href="/admin/menu" className="text-brand underline">
                  לתפריט
                </Link>
              </li>
            ) : null}
            {reviews.length === 0 ? (
              <li>
                לא הוזנו ביקורות, ולכן אזור הביקורות באתר מוסתר —{" "}
                <Link href="/admin/reviews" className="text-brand underline">
                  לביקורות
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      )}

      <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-bone text-2xl leading-none">הזמנות אחרונות</h2>
          <Link
            href="/admin/orders"
            className="text-brand text-sm font-bold underline"
          >
            לכל ההזמנות
          </Link>
        </div>

        {orders.length === 0 ? (
          <p className="text-ash">עוד לא נכנסו הזמנות.</p>
        ) : (
          <ul className="divide-bone/10 divide-y">
            {orders.slice(0, 6).map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-bone font-bold">
                    <span className="num">{order.reference}</span> ·{" "}
                    {order.customerName}
                  </p>
                  <p className="text-ash text-[0.82rem]">
                    {order.orderType === "delivery" ? "משלוח" : "איסוף עצמי"} ·{" "}
                    <span className="num">
                      {new Date(order.createdAt).toLocaleString("he-IL")}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="border-bone/20 text-ash rounded-full border px-3 py-1 text-[0.78rem] font-bold">
                    {STATUS_LABELS[order.status] ?? order.status}
                  </span>
                  <Price amount={order.totals.total} className="text-bone" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="border-bone/12 bg-ink/60 rounded-2xl border p-5">
      <p className="text-ash text-[0.82rem] font-bold">{label}</p>
      <p className="text-bone num mt-2 text-3xl font-black">{value}</p>
    </div>
  );
}
