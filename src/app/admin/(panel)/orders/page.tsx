import { OrdersBoard } from "@/components/admin/orders-board";
import { listOrders } from "@/lib/store";

export default async function AdminOrdersPage() {
  const orders = await listOrders();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">הזמנות</h1>
        <p className="text-ash mt-2">
          כל ההזמנות שנכנסו מהאתר, כולל פרטי הלקוח והסטטוס.
        </p>
      </div>

      <OrdersBoard orders={orders} />
    </div>
  );
}
