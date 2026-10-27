import { MealsManager } from "@/components/admin/meals-manager";
import { requireAdmin } from "@/lib/auth";
import { getMenu } from "@/lib/store";

export default async function AdminMealsPage() {
  await requireAdmin("menu.edit");
  const menu = await getMenu();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">ארוחות</h1>
        <p className="text-ash mt-2">
          מגדירים לאילו מנות אפשר להוסיף ארוחה, ממה היא מורכבת ומה המחיר.
        </p>
      </div>

      <MealsManager
        meals={menu.meals}
        dishes={menu.dishes}
        optionGroups={menu.optionGroups}
      />
    </div>
  );
}
