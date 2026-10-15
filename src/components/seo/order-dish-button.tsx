"use client";

import { useMenu } from "@/components/menu/menu-provider";
import { Button } from "@/components/ui/button";

/** Opens the existing dish dialog. Ordering itself is unchanged. */
export function OrderDishButton({
  dishId,
  children = "להזמנה",
  size = "md",
}: {
  dishId: string;
  children?: string;
  size?: "sm" | "md" | "lg";
}) {
  const { openDish } = useMenu();

  return (
    <Button type="button" size={size} onClick={() => openDish({ dishId })}>
      {children}
    </Button>
  );
}
