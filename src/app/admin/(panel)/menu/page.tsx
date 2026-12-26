import { CategoriesManager } from "@/components/admin/categories-manager";
import { MenuManager } from "@/components/admin/menu-manager";
import { requireAdmin } from "@/lib/auth";
import { getMenu } from "@/lib/store";

export default async function AdminMenuPage({ searchParams }: PageProps<"/admin/menu">) {
  await requireAdmin("menu.edit");
  const menu = await getMenu();
  const params = await searchParams;
  const category = Array.isArray(params.category) ? params.category[0] : params.category;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">מנות, שתייה ותוספות</h1>
        <p className="text-ash mt-2">
          מחירים, לחמים ווריאנטים, תמונות, זמינות והסתרה — כל שינוי מתעדכן באתר מיד לאחר השמירה.
        </p>
      </div>

      <MenuManager
        dishes={menu.dishes}
        categories={menu.categories}
        optionGroups={menu.optionGroups}
        initialCategory={category ?? "all"}
      />
      <CategoriesManager categories={menu.categories} dishes={menu.dishes} />
    </div>
  );
}
