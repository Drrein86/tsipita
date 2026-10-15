"use client";

import { motion, useReducedMotion } from "motion/react";
import { useSyncExternalStore } from "react";

import {
  getLastOrderServerSnapshot,
  getLastOrderSnapshot,
  subscribeLastOrder,
} from "@/components/checkout/last-order";
import { LineDetails } from "@/components/cart/cart-line-row";
import { ButtonLink } from "@/components/ui/button";
import { CheckIcon, PhoneIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { lineTotal } from "@/lib/pricing";
import { toInternationalPhone } from "@/lib/utils";
import type { SiteSettings } from "@/lib/types";

export function OrderConfirmation({ settings }: { settings: SiteSettings }) {
  const { order, ready } = useSyncExternalStore(
    subscribeLastOrder,
    getLastOrderSnapshot,
    getLastOrderServerSnapshot,
  );
  const reduceMotion = useReducedMotion();

  if (!ready) {
    return (
      <div
        className="border-bone/10 bg-ink/50 h-72 animate-pulse rounded-[var(--radius-card)] border"
        aria-busy="true"
      />
    );
  }

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="border-bone/12 bg-ink/70 rounded-[var(--radius-card)] border p-7 text-center sm:p-10"
    >
      <motion.span
        initial={reduceMotion ? false : { scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.1 }}
        className="bg-brand text-bone mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full shadow-[0_12px_40px_-10px_rgba(245,30,50,0.9)]"
      >
        <CheckIcon className="h-8 w-8" />
      </motion.span>

      <h1 className="text-bone text-[clamp(2rem,7vw,3rem)] leading-none">
        ההזמנה נשלחה
      </h1>

      {order ? (
        <>
          <p className="text-ash mt-4">
            מספר ההזמנה שלך:{" "}
            <span className="text-bone num font-black">{order.reference}</span>
          </p>

          <div className="border-bone/10 mt-7 rounded-2xl border p-5 text-start">
            <ul className="divide-bone/10 divide-y">
              {order.lines.map((line) => (
                <li key={line.key} className="flex gap-3 py-2.5">
                  <span className="num text-ash shrink-0 text-sm font-bold">
                    {line.quantity}×
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-bone block font-semibold">
                      {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
                    </span>
                    <LineDetails line={line} />
                  </span>
                  <Price
                    amount={lineTotal(line)}
                    className="text-bone shrink-0 text-[0.95rem]"
                  />
                </li>
              ))}
            </ul>

            <dl className="border-bone/12 mt-4 space-y-1.5 border-t pt-4 text-[0.92rem]">
              <div className="flex items-baseline justify-between">
                <dt className="text-ash">סכום ביניים</dt>
                <dd><Price amount={order.totals.subtotal} className="text-bone" /></dd>
              </div>
              {order.totals.discount > 0 ? (
                <div className="flex items-baseline justify-between">
                  <dt className="text-smoke-gold">הנחה</dt>
                  <dd className="text-smoke-gold">−<Price amount={order.totals.discount} /></dd>
                </div>
              ) : null}
              {order.orderType === "delivery" ? (
                <div className="flex items-baseline justify-between">
                  <dt className="text-ash">דמי משלוח</dt>
                  <dd className="text-bone">
                    {order.totals.deliveryFee > 0 ? <Price amount={order.totals.deliveryFee} /> : "ללא עלות"}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between pt-1">
                <dt className="text-bone font-bold">סה״כ לתשלום</dt>
                <dd><Price amount={order.totals.total} className="text-bone text-2xl" /></dd>
              </div>
            </dl>

            <p className="text-bone border-bone/10 mt-4 border-t pt-4 text-[0.92rem]">
              <span className="text-ash">
                {order.orderType === "delivery" ? "משלוח אל: " : "איסוף עצמי"}
              </span>
              {order.address
                ? `${order.address.street} ${order.address.houseNumber}${order.address.apartment ? `, ${order.address.apartment}` : ""}, ${order.address.city}`
                : null}
            </p>
          </div>

          <p className="text-ash mt-5 text-[0.9rem] leading-relaxed">
            התשלום מתבצע בעת הקבלה. נציג המסעדה רואה את ההזמנה במערכת הניהול.
          </p>
        </>
      ) : (
        <p className="text-ash mt-4 leading-relaxed">
          לא נמצאו פרטי הזמנה בדפדפן הזה. אם ההזמנה נשלחה, היא נמצאת אצל
          המסעדה.
        </p>
      )}

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink href="/menu" size="lg">
          להזמנה נוספת
        </ButtonLink>
        {settings.phone ? (
          <ButtonLink
            href={`tel:${toInternationalPhone(settings.phone)}`}
            variant="outline"
            size="lg"
          >
            <PhoneIcon className="h-5 w-5" />
            לדבר איתנו
          </ButtonLink>
        ) : null}
      </div>
    </motion.div>
  );
}
