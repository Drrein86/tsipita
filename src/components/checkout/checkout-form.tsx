"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { submitOrder } from "@/app/actions/orders";
import { LineDetails } from "@/components/cart/cart-line-row";
import {
  CartSkeleton,
  EmptyCartPanel,
} from "@/components/cart/cart-placeholders";
import { CartSummary } from "@/components/cart/cart-summary";
import { usePricedCart } from "@/components/cart/use-priced-cart";
import { saveLastOrder } from "@/components/checkout/last-order";
import { Button } from "@/components/ui/button";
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
import type { OrderType, Promotion, SiteSettings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { addressSchema, checkoutSchema } from "@/lib/validation";

type FieldErrors = Record<string, string>;
type Step = "details" | "review";

const EMPTY_ADDRESS = {
  city: "",
  street: "",
  houseNumber: "",
  apartment: "",
  courierNote: "",
};

export function CheckoutForm({
  settings,
  promotion,
}: {
  settings: SiteSettings;
  promotion: Promotion | null;
}) {
  const { priced, orderable, hasUnavailable, hydrated, clear, replaceAll } =
    usePricedCart();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [isPending, startTransition] = useTransition();

  const zones = activeZones(settings);
  const canDeliver = zones.length > 0;

  const [step, setStep] = useState<Step>("details");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [orderType, setOrderType] = useState<OrderType>("pickup");
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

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
    return {
      customerName,
      phone,
      orderType: delivering ? "delivery" : "pickup",
      address: delivering ? address : null,
      note: note || null,
      lines: orderable.map(lineChoiceOf),
      expectedTotal: totals.total,
    } as const;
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
        saveLastOrder(result.order);
        clear();
        router.push("/order/confirmed");
        return;
      }

      if (result.code === "price_changed") {
        replaceAll(result.lines);
        setNotice(result.error);
        return;
      }

      setError(result.error);
      if (result.code === "invalid") {
        const errors = result.fieldErrors ?? {};
        setFieldErrors(errors);
        setStep("details");
        focusFirstError(errors);
      }
    });
  }

  const sendBlocked =
    isPending || belowMinimum || hasUnavailable || !settings.acceptingOrders;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div>
        <ol className="mb-6 flex items-center gap-3 text-sm font-bold" aria-label="שלבי ההזמנה">
          <StepPill index={1} label="פרטים" active={step === "details"} done={step === "review"} />
          <span aria-hidden="true" className="bg-bone/15 h-px w-8" />
          <StepPill index={2} label="אישור ושליחה" active={step === "review"} done={false} />
        </ol>

        {!settings.acceptingOrders ? (
          <p
            role="alert"
            className="border-brand/40 bg-brand/10 text-bone mb-6 rounded-2xl border px-5 py-4 font-semibold"
          >
            ההזמנות סגורות כרגע.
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
              <fieldset className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
                <legend className="text-bone px-2 text-xl">הפרטים שלך</legend>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
                </div>
              </fieldset>

              <fieldset className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
                <legend className="text-bone px-2 text-xl">איך לקבל</legend>
                <div role="radiogroup" aria-label="אופן קבלת ההזמנה" className="mt-4 grid gap-3 sm:grid-cols-2">
                  <OrderTypeOption
                    active={!delivering}
                    title="איסוף עצמי"
                    description={
                      settings.street && settings.city
                        ? `מ${settings.street}, ${settings.city}`
                        : "מגיעים לדוכן ולוקחים חם."
                    }
                    onSelect={() => setOrderType("pickup")}
                  />
                  {canDeliver ? (
                    <OrderTypeOption
                      active={delivering}
                      title="משלוח"
                      description={settings.deliveryNote ?? "לערים שבהן אנחנו מבצעים משלוחים."}
                      onSelect={() => setOrderType("delivery")}
                    />
                  ) : null}
                </div>
                {!canDeliver ? (
                  <p className="text-ash mt-3 text-[0.85rem]">
                    כרגע ניתן להזמין לאיסוף עצמי בלבד.
                  </p>
                ) : null}

                {delivering ? (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="address-city" className="text-bone mb-2 block text-sm font-bold">
                        עיר <span className="text-brand">*</span>
                      </label>
                      <select
                        id="address-city"
                        value={address.city}
                        onChange={(event) => setField("city", event.target.value)}
                        aria-invalid={fieldErrors["address.city"] ? true : undefined}
                        aria-describedby={fieldErrors["address.city"] ? "address-city-error" : "address-city-hint"}
                        className={cn(
                          "bg-coal/60 text-bone focus:border-brand h-12 w-full rounded-xl border px-4 outline-none transition-colors",
                          fieldErrors["address.city"] ? "border-brand" : "border-bone/12",
                        )}
                      >
                        <option value="">בחירת עיר</option>
                        {zones.map((item) => (
                          <option key={item.id} value={item.city}>
                            {item.city}
                          </option>
                        ))}
                      </select>
                      {fieldErrors["address.city"] ? (
                        <p id="address-city-error" className="text-brand mt-1.5 text-[0.82rem]">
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
                  <label htmlFor="note" className="text-bone mb-2 block text-sm font-bold">
                    הערות להזמנה
                  </label>
                  <textarea
                    id="note"
                    value={note}
                    onChange={(event) => setNote(event.target.value.slice(0, 300))}
                    rows={3}
                    placeholder="לדוגמה: להתקשר כשמגיעים"
                    className="border-bone/12 bg-coal/60 text-bone placeholder:text-ash/60 focus:border-brand w-full resize-none rounded-xl border px-4 py-3 outline-none transition-colors"
                  />
                </div>
              </fieldset>

              <PaymentNote />
            </motion.form>
          ) : (
            <motion.section
              key="review"
              aria-labelledby="review-heading"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="border-bone/12 bg-ink/60 space-y-6 rounded-[var(--radius-card)] border p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="review-heading" className="text-bone text-2xl">
                  בדיקה אחרונה לפני שליחה
                </h2>
                <button
                  type="button"
                  onClick={() => setStep("details")}
                  className="text-ash hover:text-bone text-sm font-bold underline underline-offset-4"
                >
                  עריכת הפרטים
                </button>
              </div>

              <dl className="grid gap-4 sm:grid-cols-2">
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
                <ReviewItem label="תשלום">בעת הקבלה, במסעדה</ReviewItem>
              </dl>

              <ul className="divide-bone/10 divide-y" aria-label="המנות בהזמנה">
                {orderable.map((line) => (
                  <li key={line.key} className="flex gap-3 py-3">
                    <span className="num text-brand shrink-0 font-black">{line.quantity}×</span>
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

      <aside className="border-bone/12 bg-ink/70 rounded-[var(--radius-card)] border p-6 lg:sticky lg:top-24">
        <h2 className="text-bone mb-4 text-2xl leading-none">ההזמנה</h2>

        {step === "details" ? (
          <ul className="divide-bone/10 mb-5 max-h-72 divide-y overflow-y-auto">
            {priced.map(({ line, status }) => (
              <li key={line.key} className="flex gap-3 py-3">
                <span className="num text-ash shrink-0 text-sm font-bold">{line.quantity}×</span>
                <span className="min-w-0 flex-1">
                  <span className="text-bone block truncate font-semibold">
                    {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
                  </span>
                  <LineDetails line={line} className="text-[0.78rem]" />
                  {status === "unavailable" ? (
                    <span className="text-brand block text-[0.78rem] font-bold">לא זמינה</span>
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
          <p className="text-brand mt-4 text-[0.85rem] font-semibold">
            המינימום להזמנה{zone ? ` למשלוח ל${zone.city}` : ""} הוא{" "}
            <Price amount={minimum} className="text-brand" />
          </p>
        ) : null}

        {hasUnavailable ? (
          <p role="alert" className="text-brand mt-4 text-[0.85rem] font-semibold">
            יש בסל מנה שאינה זמינה. <Link href="/cart" className="underline">לעדכון הסל</Link>
          </p>
        ) : null}

        {notice ? (
          <p
            role="status"
            className="border-smoke-gold/50 bg-smoke-gold/10 text-bone mt-4 rounded-xl border px-4 py-3 text-[0.9rem] font-semibold"
          >
            {notice}
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            data-testid="checkout-error"
            className="border-brand/50 bg-brand/10 text-bone mt-4 rounded-xl border px-4 py-3 text-[0.9rem] font-semibold"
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
            disabled={belowMinimum || hasUnavailable || !settings.acceptingOrders}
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
              {isPending ? "שולח הזמנה…" : <>שליחת ההזמנה — <Price amount={totals.total} /></>}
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
          ההזמנה נחשבת לשליחה רק לאחר אישור מהמסעדה במסך הבא.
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
          "num flex h-7 w-7 items-center justify-center rounded-full border text-xs",
          active ? "bg-brand border-brand" : done ? "border-brand text-brand" : "border-bone/20",
        )}
      >
        {index}
      </span>
      {label}
    </li>
  );
}

function ReviewItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-ash text-[0.8rem]">{label}</dt>
      <dd className="text-bone font-semibold">{children}</dd>
    </div>
  );
}

function PaymentNote() {
  return (
    <fieldset className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
      <legend className="text-bone px-2 text-xl">תשלום</legend>
      <div className="border-brand/40 bg-brand/8 mt-4 rounded-xl border px-4 py-4">
        <p className="text-bone font-bold">תשלום בעת הקבלה</p>
        <p className="text-ash mt-1.5 text-[0.9rem] leading-relaxed">
          ההזמנה נשמרת ומועברת למסעדה, והתשלום מתבצע בעת האיסוף או המסירה.
          סליקה מקוונת תתווסף לאחר חיבור ספק סליקה.
        </p>
      </div>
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
    <div>
      <label htmlFor={id} className="text-bone mb-2 block text-sm font-bold">
        {label}
        {required ? <span className="text-brand"> *</span> : null}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          "bg-coal/60 text-bone placeholder:text-ash/60 focus:border-brand h-12 w-full rounded-xl border px-4 outline-none transition-colors",
          error ? "border-brand" : "border-bone/12",
        )}
        {...rest}
      />
      {error ? (
        <p id={`${id}-error`} className="text-brand mt-1.5 text-[0.82rem]">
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
  onSelect,
}: {
  active: boolean;
  title: string;
  description: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={cn(
        "rounded-xl border p-4 text-start transition-colors",
        active ? "border-brand bg-brand/12" : "border-bone/12 hover:border-bone/30",
      )}
    >
      <span className="text-bone block font-bold">{title}</span>
      <span className="text-ash mt-1 block text-[0.85rem] leading-snug">{description}</span>
    </button>
  );
}
