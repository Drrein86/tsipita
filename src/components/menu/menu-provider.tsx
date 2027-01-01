"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import dynamic from "next/dynamic";

import { trackViewItem } from "@/components/layout/google-analytics";
import type { CartLine, LineChoice, MenuData } from "@/lib/types";

/** The dialog only matters after a tap, so its code stays out of the first bundle. */
const DishDialog = dynamic(
  () => import("@/components/menu/dish-dialog").then((mod) => mod.DishDialog),
  { ssr: false },
);

/** Unfinished choices for a dish, kept while the guest browses the menu. */
export type DishDraft = Omit<LineChoice, "dishId" | "variantId"> & {
  variantId: string | null;
};

type DialogRequest = {
  dishId: string;
  /** Opens with this meal already switched on (from a combo card). */
  mealId?: string | null;
  /** Editing an existing cart line instead of adding a new one. */
  editing?: CartLine;
};

type MenuContextValue = {
  menu: MenuData;
  request: DialogRequest | null;
  openDish: (request: DialogRequest) => void;
  closeDish: () => void;
  readDraft: (dishId: string) => DishDraft | undefined;
  saveDraft: (dishId: string, draft: DishDraft) => void;
  clearDraft: (dishId: string) => void;
};

const MenuContext = createContext<MenuContextValue | null>(null);

export function MenuProvider({
  menu,
  children,
}: {
  menu: MenuData;
  children: ReactNode;
}) {
  const [request, setRequest] = useState<DialogRequest | null>(null);
  const drafts = useRef(new Map<string, DishDraft>());

  const openDish = useCallback(
    (next: DialogRequest) => {
      // Editing a cart line is not a fresh view of the dish.
      if (!next.editing) {
        const dish = menu.dishes.find((candidate) => candidate.id === next.dishId);
        if (dish) {
          trackViewItem({
            item_id: dish.id,
            item_name: dish.name,
            price: Math.min(...dish.variants.map((variant) => variant.price)),
            quantity: 1,
          });
        }
      }
      setRequest(next);
    },
    [menu],
  );
  const closeDish = useCallback(() => setRequest(null), []);
  const readDraft = useCallback((dishId: string) => drafts.current.get(dishId), []);
  const saveDraft = useCallback((dishId: string, draft: DishDraft) => {
    drafts.current.set(dishId, draft);
  }, []);
  const clearDraft = useCallback((dishId: string) => {
    drafts.current.delete(dishId);
  }, []);

  const value = useMemo(
    () => ({ menu, request, openDish, closeDish, readDraft, saveDraft, clearDraft }),
    [menu, request, openDish, closeDish, readDraft, saveDraft, clearDraft],
  );

  return (
    <MenuContext value={value}>
      {children}
      <DishDialog />
    </MenuContext>
  );
}

export function useMenu() {
  const context = useContext(MenuContext);
  if (!context) throw new Error("useMenu must be used inside <MenuProvider>");
  return context;
}
