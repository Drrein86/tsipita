import { AddonsManager } from "@/components/admin/addons-manager";
import { requireAdmin } from "@/lib/auth";
import { getMenu } from "@/lib/store";

export default async function AdminAddonsPage() {
  await requireAdmin("menu.edit");
  const menu = await getMenu();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">אפשרויות</h1>
        <p className="text-ash mt-2">
          ירקות, רטבים, חריף, תוספות בתשלום ורכיבי ארוחה. רק מה שמוגדר כאן
          יוצע ללקוח, וכל חיוב מחושב מהן בשרת.
        </p>
      </div>

      <AddonsManager groups={menu.optionGroups} dishes={menu.dishes} />
    </div>
  );
}
