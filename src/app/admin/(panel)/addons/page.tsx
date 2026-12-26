import { AddonsManager } from "@/components/admin/addons-manager";
import { requireAdmin } from "@/lib/auth";
import { getMenu } from "@/lib/store";

export default async function AdminAddonsPage({ searchParams }: PageProps<"/admin/addons">) {
  await requireAdmin("menu.edit");
  const menu = await getMenu();
  const params = await searchParams;
  const group = Array.isArray(params.group) ? params.group[0] : params.group;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">סלטים, רטבים ותוספות</h1>
        <p className="text-ash mt-2">
          ירקות, רטבים, חריף, תוספות בתשלום ורכיבי ארוחה. רק מה שמוגדר כאן
          יוצע ללקוח, וכל חיוב מחושב מהן בשרת.
        </p>
      </div>

      <AddonsManager groups={menu.optionGroups} dishes={menu.dishes} initialGroup={group ?? "all"} />
    </div>
  );
}
