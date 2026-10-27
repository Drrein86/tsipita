import { MenuManager } from "@/components/admin/menu-manager";
import { requireAdmin } from "@/lib/auth";
import { getMenu } from "@/lib/store";

export default async function AdminMenuPage() {
  await requireAdmin("menu.edit");
  const menu = await getMenu();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">תפריט</h1>
        <p className="text-ash mt-2">
          כל שינוי כאן מתעדכן באתר מיד לאחר השמירה.
        </p>
      </div>

      <MenuManager
        dishes={menu.dishes}
        categories={menu.categories}
        optionGroups={menu.optionGroups}
      />
    </div>
  );
}
