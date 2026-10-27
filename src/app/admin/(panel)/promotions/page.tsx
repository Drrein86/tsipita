import { PromotionsManager } from "@/components/admin/promotions-manager";
import { requireAdmin } from "@/lib/auth";
import { getMenu } from "@/lib/store";

export default async function AdminPromotionsPage() {
  await requireAdmin("menu.edit");
  const menu = await getMenu();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">מבצעים</h1>
        <p className="text-ash mt-2">
          מבצע פעיל מוצג כפס באתר ומוחל על סכום ההזמנה.
        </p>
      </div>

      <PromotionsManager promotions={menu.promotions} />
    </div>
  );
}
