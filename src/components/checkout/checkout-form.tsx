"use client";

import {
  rememberPendingPurchase,
  trackBeginCheckout,
  trackOrderPlaced,
  type AnalyticsItem,
} from "@/components/layout/google-analytics";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { submitOrder } from "@/app/actions/orders";
import { LineDetails } from "@/components/cart/cart-line-row";
import {
  CartSkeleton,
  EmptyCartPanel,
} from "@/components/cart/cart-placeholders";
import { CartSummary } from "@/components/cart/cart-summary";
import { usePricedCart } from "@/components/cart/use-priced-cart";
import { Button } from "@/components/ui/button";
import {
  CardIcon,
  CashIcon,
  CheckIcon,
  DeliveryIcon,
  PinIcon,
} from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import {
  activePromotion,
  activeZones,
  computeTotals,
  effectiveMinimum,
  findZone,
  lineChoiceOf,
  lineTotal,
} from "@/lib/pricing";
import { radioGroupKeyDown } from "@/lib/radio-keys";
import type { CartLine, OrderType, Promotion, SiteSettings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { addressSchema, checkoutSchema } from "@/lib/validation";

type FieldErrors = Record<string, string>;
type Step = "details" | "review";
type PayMethod = "cash" | "online";

const EMPTY_ADDRESS = {
  city: "",
  street: "",
  houseNumber: "",
  apartment: "",
  courierNote: "",
};

export type PaymentOptions = { cash: boolean; online: boolean; sandbox: boolean };

function analyticsItems(lines: CartLine[]): AnalyticsItem[] {
  return lines.map((line) => ({
    item_id: line.dishId,
    item_name: line.dishName,
    item_variant: line.variantLabel,
    price: line.unitPrice,
    quantity: line.quantity,
  }));
}


export function CheckoutForm({
  settings,
  promotion,
  ordering,
  payment,
}: {
  settings: SiteSettings;
  promotion: Promotion | null;
  ordering: { ok: true } | { ok: false; message: string };
  payment: PaymentOptions;
}) {
  const { priced, orderable, hasUnavailable, hydrated, clear, replaceAll } =
    usePricedCart();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (!hydrated || orderable.length === 0 || checkoutTracked.current) return;
    checkoutTracked.current = true;
    trackBeginCheckout(
      orderable.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
      analyticsItems(orderable),
    );
  }, [hydrated, orderable]);
  const [isPending, startTransition] = useTransition();

  const zones = activeZones(settings);
  const canDeliver = zones.length > 0;
  const canPickup = settings.pickupEnabled;
  const payMethods: PayMethod[] = [
    ...(payment.cash ? (["cash"] as const) : []),
    ...(payment.online ? (["online"] as const) : []),
  ];

  const [step, setStep] = useState<Step>("details");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PayMethod | null>(payMethods.length === 1 ? payMethods[0] : null);
  const [orderType, setOrderType] = useState<OrderType>(canPickup ? "pickup" : "delivery");
  const noFulfillment = !canPickup && !canDeliver;
  const [redirecting, setRedirecting] = useState(false);
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const attemptKey = useRef<{ key: string; signature: string } | null>(null);

  if (!hydrated) {
    return <CartSkeleton label="טוען את ההזמנה" />;
  }

  if (priced.length === 0) {
    return (
      <EmptyCartPanel
        title="אין מה להזמין"
        body="הסל ריק, אז אין מה לשלם עליו."
      />
    );
  }

  const delivering = orderType === "delivery" && canDeliver;
  const zone = delivering ? findZone(settings, address.city) : null;
  const deliveryFee = delivering ? zone?.fee : undefined;
  const live = promotion ? activePromotion([promotion]) : null;
  const totals = computeTotals(orderable, { promotion: live, deliveryFee: deliveryFee ?? 0 });
  const minimum = effectiveMinimum(settings, zone);
  const belowMinimum = minimum > 0 && totals.subtotal < minimum;

  function payload() {
    const body = {
      customerName,
      phone,
      email: email || null,
      paymentMethod,
      orderType: delivering ? ("delivery" as const) : ("pickup" as const),
      address: delivering ? address : null,
      note: note || null,
      lines: orderable.map(lineChoiceOf),
      expectedTotal: totals.total,
    };
    const signature = JSON.stringify(body);
    if (!attemptKey.current || attemptKey.current.signature !== signature) {
      attemptKey.current = { key: crypto.randomUUID(), signature };
    }
    return { ...body, idempotencyKey: attemptKey.current.key };
  }

  function setField(key: keyof typeof EMPTY_ADDRESS, value: string) {
    setAddress((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[`address.${key}`]) return current;
      const next = { ...current };
      delete next[`address.${key}`];
      return next;
    });
  }

  function focusFirstError(errors: FieldErrors) {
    const first = Object.keys(errors)[0];
    if (!first) return;
    requestAnimationFrame(() => {
      const element = document.getElementById(first.replace(".", "-"));
      element?.focus();
      element?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  /** Same schemas the server uses, so the guest sees every problem at once. */
  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    const parsed = checkoutSchema.safeParse(payload());
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (key && key !== "lines" && !errors[key]) errors[key] = issue.message;
      }
    }
    if (delivering) {
      const parsedAddress = addressSchema.safeParse(address);
      if (!parsedAddress.success) {
        for (const issue of parsedAddress.error.issues) {
          const key = `address.${issue.path.join(".")}`;
          if (!errors[key]) errors[key] = issue.message;
        }
      }
      if (address.city && !zone) errors["address.city"] = "אין משלוחים לעיר הזו";
    }
    return errors;
  }

  function goToReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError("יש להשלים את השדות המסומנים");
      focusFirstError(errors);
      return;
    }
    setStep("review");
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function send() {
    setError(null);
    setNotice(null);

    startTransition(async () => {
      let result: Awaited<ReturnType<typeof submitOrder>>;
      try {
        result = await submitOrder(payload());
      } catch {
        setError("לא הצלחנו להתחבר לשרת, וההזמנה לא נשלחה. הסל נשמר — אפשר לנסות שוב.");
        return;
      }

      if (result.ok) {
        const placed = {
          transactionId: result.reference,
          value: result.total,
          items: analyticsItems(orderable),
        };
        // The server has stored the order. Only now is the cart emptied.
        clear();
        setRedirecting(true);
        if (result.paymentUrl) {
          // Report the purchase only after payment is confirmed on return.
          rememberPendingPurchase(placed);
          window.location.assign(result.paymentUrl);
        } else {
          trackOrderPlaced(placed);
          router.push(result.statusUrl);
        }
        return;
      }

      if (result.code === "price_changed") {
        replaceAll(result.lines);
        setNotice(result.error);
        // The cart is priced against the menu this page loaded with; fetch the current one.
        router.refresh();
        return;
      }

      setError(result.error);
      if (result.code === "line_unavailable") router.refresh();
      if (result.code === "invalid") {
        const errors = result.fieldErrors ?? {};
        setFieldErrors(errors);
        setStep("details");
        focusFirstError(errors);
      }
    });
  }

  const closed = !ordering.ok;
  const noPayment = payMethods.length === 0;
  const sendBlocked = isPending || redirecting || belowMinimum || hasUnavailable || closed || noPayment || noFulfillment;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div>
        <ol className="glass-bar mb-6 flex items-center gap-3 rounded-full p-2 ps-4 text-sm font-bold" aria-label="שלבי ההזמנה">
          <StepPill index={1} label="פרטים" active={step === "details"} done={step === "review"} />
          <span aria-hidden="true" className="bg-bone/15 h-px flex-1" />
          <StepPill index={2} label="אישור ושליחה" active={step === "review"} done={false} />
        </ol>

        {!ordering.ok ? (
          <p
            role="alert"
            data-testid="ordering-closed"
            className="border-brand/45 text-bone mb-6 rounded-3xl border bg-[linear-gradient(135deg,rgba(245,30,50,0.16),rgba(205,169,110,0.06))] px-5 py-4 font-semibold"
          >
            {ordering.message}
          </p>
        ) : noPayment ? (
          <p role="alert" className="border-brand/45 text-bone mb-6 rounded-3xl border bg-[linear-gradient(135deg,rgba(245,30,50,0.16),rgba(205,169,110,0.06))] px-5 py-4 font-semibold">
            לא ניתן להזמין כרגע באתר. אפשר להתקשר אלינו.
          </p>
        ) : null}

        <AnimatePresence mode="wait" initial={false}>
          {step === "details" ? (
            <motion.form
              key="details"
              id="checkout-details"
              onSubmit={goToReview}
              noValidate
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <fieldset className="card-surface p-5 sm:p-6">
                <legend className="font-display text-bone float-start mb-1 w-full text-[1.6rem] leading-tight">הפרטים שלך</legend>
                <div className="clear-both mt-4 grid gap-4 sm:grid-cols-2">
                  <Field
                    id="customerName"
                    label="שם מלא"
                    value={customerName}
                    onChange={setCustomerName}
                    autoComplete="name"
                    required
                    error={fieldErrors.customerName}
                  />
                  <Field
                    id="phone"
                    label="טלפון"
                    value={phone}
                    onChange={setPhone}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="050-0000000"
                    dir="ltr"
                    required
                    error={fieldErrors.phone}
                  />
                  <Field
                    id="email"
                    label="מייל (לא חובה — לאישור ועדכונים)"
                    value={email}
                    onChange={setEmail}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    dir="ltr"
                    className="sm:col-span-2"
                    error={fieldErrors.email}
                  />
                </div>
              </fieldset>

              <fieldset className="card-surface p-5 sm:p-6">
                <legend className="font-display text-bone float-start mb-1 w-full text-[1.6rem] leading-tight">איך לקבל</legend>
                <div role="radiogroup" aria-label="אופן קבלת ההזמנה" onKeyDown={radioGroupKeyDown} className="clear-both mt-4 grid gap-3 sm:grid-cols-2">
                  {canPickup ? (
                    <OrderTypeOption
                      active={!delivering}
                      icon={<PinIcon className="h-6 w-6" />}
                      title="איסוף עצמי"
                      description={
                        settings.street && settings.city
                          ? `${settings.street}, ${settings.city}`
                          : "מגיעים למסעדה ולוקחים חם."
                      }
                      onSelect={() => setOrderType("pickup")}
                    />
                  ) : null}
                  {canDeliver ? (
                    <OrderTypeOption
                      active={delivering}
                      icon={<DeliveryIcon className="h-6 w-6" />}
                      title="משלוח"
                      description={settings.deliveryNote ?? "לערים שבהן אנחנו מבצעים משלוחים."}
                      onSelect={() => setOrderType("delivery")}
                    />
                  ) : null}
                </div>
                {noFulfillment ? (
                  <p role="alert" className="text-brand-text mt-3 text-[0.9rem] font-semibold">
                    כרגע אין אפשרות לקבל הזמנה באתר. אפשר להתקשר אלינו.
                  </p>
                ) : !canDeliver ? (
                  <p className="text-ash mt-3 text-[0.85rem]">כרגע ניתן להזמין לאיסוף עצמי בלבד.</p>
                ) : !canPickup ? (
                  <p className="text-ash mt-3 text-[0.85rem]">כרגע ניתן להזמין למשלוח בלבד.</p>
                ) : null}

                {delivering ? (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="address-city" className="text-bone mb-2 block text-[0.95rem] font-bold">
                        עיר <span className="text-brand-text">*</span>
                      </label>
                      <select
                        id="address-city"
                        value={address.city}
                        onChange={(event) => setField("city", event.target.value)}
                        aria-invalid={fieldErrors["address.city"] ? true : undefined}
                        aria-describedby={fieldErrors["address.city"] ? "address-city-error" : "address-city-hint"}
                        aria-required="true"
                        className="field-input"
                      >
                        <option value="">בחירת עיר</option>
                        {zones.map((item) => (
                          <option key={item.id} value={item.city}>
                            {item.city}
                          </option>
                        ))}
                      </select>
                      {fieldErrors["address.city"] ? (
                        <p id="address-city-error" className="text-brand-text mt-1.5 text-[0.82rem]">
                          {fieldErrors["address.city"]}
                        </p>
                      ) : (
                        <p id="address-city-hint" className="text-ash mt-1.5 text-[0.8rem]">
                          {zone ? (
                            <>
                              דמי משלוח ל{zone.city}:{" "}
                              {zone.fee > 0 ? <Price amount={zone.fee} /> : "ללא עלות"}
                              {zone.minOrder > 0 ? (
                                <>
                                  {" "}· מינימום <Price amount={zone.minOrder} />
                                </>
                              ) : null}
                            </>
                          ) : (
                            "משלוחים רק לערים שברשימה."
                          )}
                        </p>
                      )}
                    </div>
                    <Field
                      id="address-street"
                      label="רחוב"
                      value={address.street}
                      onChange={(value) => setField("street", value)}
                      autoComplete="address-line1"
                      required
                      error={fieldErrors["address.street"]}
                    />
                    <Field
                      id="address-houseNumber"
                      label="מספר בית"
                      value={address.houseNumber}
                      onChange={(value) => setField("houseNumber", value)}
                      inputMode="numeric"
                      dir="ltr"
                      required
                      error={fieldErrors["address.houseNumber"]}
                    />
                    <Field
                      id="address-apartment"
                      label="כניסה / קומה / דירה"
                      value={address.apartment}
                      onChange={(value) => setField("apartment", value)}
                      autoComplete="address-line2"
                      placeholder="לדוגמה: כניסה ב׳, קומה 3, דירה 12"
                      error={fieldErrors["address.apartment"]}
                    />
                    <Field
                      id="address-courierNote"
                      label="הערה לשליח"
                      value={address.courierNote}
                      onChange={(value) => setField("courierNote", value)}
                      placeholder="לדוגמה: קוד לשער 1234"
                      maxLength={160}
                      error={fieldErrors["address.courierNote"]}
                    />
                  </div>
                ) : null}

                <div className="mt-5">
                  <label htmlFor="note" className="text-bone mb-2 block text-[0.95rem] font-bold">
                    הערות להזמנה
                  </label>
                  <textarea
                    id="note"
                    value={note}
                    onChange={(event) => setNote(event.target.value.slice(0, 300))}
                    rows={3}
                    placeholder="לדוגמה: להתקשר כשמגיעים"
                    className="field-input resize-none"
                  />
                </div>
              </fieldset>

              <PaymentChoice
                delivering={delivering}
                sandbox={payment.sandbox}
                methods={payMethods}
                value={paymentMethod}
                onChange={(method) => {
                  setPaymentMethod(method);
                  setFieldErrors((current) => {
                    const next = { ...current };
                    delete next.paymentMethod;
                    return next;
                  });
                }}
                error={fieldErrors.paymentMethod}
              />
            </motion.form>
          ) : (
            <motion.section
              key="review"
              aria-labelledby="review-heading"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="card-surface space-y-6 p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="review-heading" className="font-display text-bone text-3xl leading-tight">
                  בדיקה אחרונה לפני שליחה
                </h2>
                <button
                  type="button"
                  onClick={() => setStep("details")}
                  className="chip !min-h-11 shrink-0"
                >
                  עריכת הפרטים
                </button>
              </div>

              <dl className="grid gap-3 sm:grid-cols-2">
                <ReviewItem label="שם">{customerName}</ReviewItem>
                <ReviewItem label="טלפון">
                  <span dir="ltr">{phone}</span>
                </ReviewItem>
                <ReviewItem label="קבלה">
                  {delivering ? "משלוח" : "איסוף עצמי"}
                </ReviewItem>
                {delivering ? (
                  <ReviewItem label="כתובת">
                    {address.street} {address.houseNumber}
                    {address.apartment ? `, ${address.apartment}` : ""}, {address.city}
                    {address.courierNote ? (
                      <span className="text-ash block text-sm">לשליח: {address.courierNote}</span>
                    ) : null}
                  </ReviewItem>
                ) : null}
                {note ? <ReviewItem label="הערות">{note}</ReviewItem> : null}
                {email ? (
                  <ReviewItem label="מייל">
                    <span dir="ltr">{email}</span>
                  </ReviewItem>
                ) : null}
                <ReviewItem label="תשלום">
                  {paymentMethod === "online" ? "באשראי, בעמוד מאובטח של ספק הסליקה" : "בעת הקבלה"}
                </ReviewItem>
              </dl>

              <ul className="divide-bone/10 divide-y" aria-label="המנות בהזמנה">
                {orderable.map((line) => (
                  <li key={line.key} className="flex gap-3 py-3">
                    <span className="num text-brand-text shrink-0 font-black">{line.quantity}×</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-bone font-bold">
                        {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
                      </p>
                      <LineDetails line={line} />
                    </div>
                    <Price amount={lineTotal(line)} className="text-bone shrink-0" />
                  </li>
                ))}
              </ul>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      <aside className="card-surface p-6 lg:sticky lg:top-24">
        <p className="eyebrow">סיכום</p>
        <h2 className="display-title mt-2 mb-4 text-3xl">ההזמנה</h2>

        {step === "details" ? (
          <ul className="divide-bone/10 mb-5 divide-y lg:max-h-72 lg:overflow-y-auto">
            {priced.map(({ line, status }) => (
              <li key={line.key} className="flex gap-3 py-3">
                <span className="num text-ash shrink-0 text-sm font-bold">{line.quantity}×</span>
                <span className="min-w-0 flex-1">
                  <span className="text-bone block truncate font-semibold">
                    {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
                  </span>
                  <LineDetails line={line} className="text-[0.78rem]" />
                  {status === "unavailable" ? (
                    <span className="text-brand-text block text-[0.78rem] font-bold">לא זמינה</span>
                  ) : null}
                </span>
                <Price amount={lineTotal(line)} className="text-bone shrink-0 text-[0.95rem]" />
              </li>
            ))}
          </ul>
        ) : null}

        <CartSummary
          lines={orderable}
          promotion={promotion}
          settings={settings}
          deliveryFee={delivering && zone ? zone.fee : undefined}
        />

        {belowMinimum ? (
          <p className="text-brand-text mt-4 text-[0.85rem] font-semibold">
            המינימום להזמנה{zone ? ` למשלוח ל${zone.city}` : ""} הוא{" "}
            <Price amount={minimum} className="text-brand-text" />
          </p>
        ) : null}

        {hasUnavailable ? (
          <p role="alert" className="text-brand-text mt-4 text-[0.85rem] font-semibold">
            יש בסל מנה שאינה זמינה. <Link href="/cart" className="underline">לעדכון הסל</Link>
          </p>
        ) : null}

        {notice ? (
          <p
            role="status"
            className="border-gold/50 bg-gold/10 text-bone mt-4 rounded-2xl border px-4 py-3 text-[0.9rem] font-semibold"
          >
            {notice}
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            data-testid="checkout-error"
            className="border-brand/50 bg-brand-dark/10 text-bone mt-4 rounded-2xl border px-4 py-3 text-[0.9rem] font-semibold"
          >
            {error}
          </p>
        ) : null}

        {step === "details" ? (
          <Button
            type="submit"
            form="checkout-details"
            size="lg"
            className="mt-5 w-full"
            disabled={belowMinimum || hasUnavailable || closed || noPayment || noFulfillment}
          >
            להמשך לאישור ההזמנה
          </Button>
        ) : (
          <>
            <Button
              type="button"
              size="lg"
              className="mt-5 w-full"
              onClick={send}
              disabled={sendBlocked}
              data-testid="send-order"
            >
              {redirecting ? (
                paymentMethod === "online" ? "מעבר לתשלום…" : "ההזמנה נקלטה…"
              ) : isPending ? (
                "שולח הזמנה…"
              ) : paymentMethod === "online" ? (
                <>
                  להמשך לתשלום — <Price amount={totals.total} />
                </>
              ) : (
                <>
                  שליחת ההזמנה — <Price amount={totals.total} />
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2 w-full"
              onClick={() => setStep("details")}
              disabled={isPending}
            >
              חזרה לעריכה
            </Button>
          </>
        )}

        <p className="text-ash/70 mt-3 text-center text-[0.75rem]">
          {paymentMethod === "online"
            ? "פרטי האשראי מוזנים רק בעמוד של ספק הסליקה. ההזמנה עוברת למסעדה אחרי אישור התשלום."
            : "ההזמנה נקלטה רק כשמסך הסטטוס מציג את מספר ההזמנה."}
        </p>
      </aside>
    </div>
  );
}

function StepPill({
  index,
  label,
  active,
  done,
}: {
  index: number;
  label: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={cn("flex items-center gap-2", active || done ? "text-bone" : "text-ash")}
    >
      <span
        className={cn(
          "num flex h-9 w-9 items-center justify-center rounded-full border text-sm font-black",
          active
            ? "bg-brand-dark border-brand text-bone shadow-[0_10px_22px_-8px_rgba(245,30,50,0.9)]"
            : done
              ? "border-brand bg-brand/15 text-brand-text"
              : "border-bone/20 text-ash",
        )}
      >
        {done ? <CheckIcon className="h-4 w-4" /> : index}
      </span>
      {label}
    </li>
  );
}

function ReviewItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-bone/[0.08] bg-bone/[0.03] rounded-2xl border p-4">
      <dt className="text-gold text-[0.8rem] font-bold">{label}</dt>
      <dd className="text-bone mt-1 font-bold">{children}</dd>
    </div>
  );
}

function PaymentChoice({
  delivering,
  sandbox,
  methods,
  value,
  onChange,
  error,
}: {
  delivering: boolean;
  sandbox: boolean;
  methods: PayMethod[];
  value: PayMethod | null;
  onChange: (method: PayMethod) => void;
  error?: string;
}) {
  return (
    <fieldset className="card-surface p-5 sm:p-6">
      <legend className="font-display text-bone float-start mb-1 w-full text-[1.6rem] leading-tight">תשלום</legend>
      {methods.length === 0 ? (
        <p className="text-ash clear-both mt-4">אין כרגע אמצעי תשלום זמין באתר.</p>
      ) : (
        <div
          role="radiogroup"
          id="paymentMethod"
          tabIndex={-1}
          aria-label="אמצעי תשלום"
          onKeyDown={radioGroupKeyDown}
          aria-describedby={error ? "paymentMethod-error" : undefined}
          className="clear-both mt-4 grid gap-3 sm:grid-cols-2"
        >
          {methods.includes("cash") ? (
            <OrderTypeOption
              active={value === "cash"}
              icon={<CashIcon className="h-6 w-6" />}
              title="תשלום בעת הקבלה"
              description={delivering ? "משלמים לשליח כשההזמנה מגיעה." : "משלמים במסעדה בעת האיסוף."}
              onSelect={() => onChange("cash")}
            />
          ) : null}
          {methods.includes("online") ? (
            <OrderTypeOption
              active={value === "online"}
              icon={<CardIcon className="h-6 w-6" />}
              title="אשראי עכשיו"
              description="תשלום בעמוד מאובטח של ספק הסליקה. איננו שומרים פרטי כרטיס."
              onSelect={() => onChange("online")}
            />
          ) : null}
        </div>
      )}
      {sandbox && methods.includes("online") ? (
        <p className="text-smoke-gold mt-3 text-[0.82rem] font-semibold">
          סביבת בדיקות: תשלום באשראי כאן אינו מחייב כסף אמיתי.
        </p>
      ) : null}
      {error ? (
        <p id="paymentMethod-error" className="text-brand-text mt-2 text-[0.82rem]">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  required,
  className,
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-bone mb-2 block text-[0.95rem] font-bold">
        {label}
        {required ? <span className="text-brand-text"> *</span> : null}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="field-input"
        {...rest}
      />
      {error ? (
        <p id={`${id}-error`} className="text-brand-text mt-1.5 text-[0.82rem]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function OrderTypeOption({
  active,
  title,
  description,
  icon,
  onSelect,
}: {
  active: boolean;
  title: string;
  description: string;
  icon?: React.ReactNode;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={cn(
        "relative min-h-28 rounded-3xl border p-5 text-start transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.99]",
        active
          ? "border-brand/80 bg-[linear-gradient(145deg,rgba(245,30,50,0.18),rgba(205,169,110,0.07))] shadow-[inset_0_1px_0_rgba(248,242,231,0.1),0_18px_36px_-22px_rgba(245,30,50,0.7)]"
          : "border-bone/12 bg-bone/[0.025] hover:border-bone/30",
      )}
    >
      {active ? (
        <span className="bg-brand-dark text-bone absolute top-3 end-3 flex h-7 w-7 items-center justify-center rounded-full shadow-[0_10px_22px_-8px_rgba(245,30,50,0.9)]">
          <CheckIcon className="h-4 w-4" />
        </span>
      ) : null}
      {icon ? (
        <span
          className={cn(
            "mb-3 flex h-12 w-12 items-center justify-center rounded-2xl",
            active ? "bg-brand-dark text-bone" : "bg-bone/[0.06] text-gold",
          )}
        >
          {icon}
        </span>
      ) : null}
      <span className="font-display text-bone block text-[1.35rem] leading-tight">
        {title}
      </span>
      <span className="text-ash mt-1.5 block text-[0.9rem] leading-snug">
        {description}
      </span>
    </button>
  );
}
