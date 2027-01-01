"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveSettingsAction, type ActionResult } from "@/app/actions/admin";
import {
  AdminField,
  AdminTextarea,
  Card,
  StatusMessage,
  Toggle,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import { HEBREW_DAYS } from "@/lib/utils";
import type { DeliveryZone, SiteSettings } from "@/lib/types";

type Draft = {
  businessName: string;
  phone: string;
  whatsapp: string;
  street: string;
  city: string;
  mapsUrl: string;
  wazeUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  announcement: string;
  deliveryEnabled: boolean;
  deliveryZones: DeliveryZone[];
  deliveryNote: string;
  minOrder: number;
  acceptingOrders: boolean;
  closedMessage: string;
  publicEmail: string;
  pickupEnabled: boolean;
  prepTimeMinutes: string;
  cashEnabled: boolean;
  onlinePaymentEnabled: boolean;
  openingHours: { day: number; opens: string; closes: string }[];
};

export type ProviderStatus =
  | { configured: true; name: string; label: string; mode: "sandbox" | "production" }
  | { configured: false };

function toDraft(settings: SiteSettings): Draft {
  return {
    businessName: settings.businessName,
    phone: settings.phone ?? "",
    whatsapp: settings.whatsapp ?? "",
    street: settings.street ?? "",
    city: settings.city ?? "",
    mapsUrl: settings.mapsUrl ?? "",
    wazeUrl: settings.wazeUrl ?? "",
    instagramUrl: settings.instagramUrl ?? "",
    tiktokUrl: settings.tiktokUrl ?? "",
    announcement: settings.announcement ?? "",
    deliveryEnabled: settings.deliveryEnabled,
    deliveryZones: settings.deliveryZones.map((zone) => ({ ...zone })),
    deliveryNote: settings.deliveryNote ?? "",
    minOrder: settings.minOrder,
    acceptingOrders: settings.acceptingOrders,
    closedMessage: settings.closedMessage ?? "",
    publicEmail: settings.publicEmail ?? "",
    pickupEnabled: settings.pickupEnabled,
    prepTimeMinutes: settings.prepTimeMinutes ? String(settings.prepTimeMinutes) : "",
    cashEnabled: settings.cashEnabled,
    onlinePaymentEnabled: settings.onlinePaymentEnabled,
    openingHours: settings.openingHours.map((hour) => ({
      day: hour.day,
      opens: hour.opens ?? "",
      closes: hour.closes ?? "",
    })),
  };
}

export function SettingsManager({ settings, provider }: { settings: SiteSettings; provider: ProviderStatus }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [state, setState] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function save() {
    startTransition(async () => {
      const result = await saveSettingsAction({
        ...draft,
        minOrder: Number(draft.minOrder) || 0,
        prepTimeMinutes: draft.prepTimeMinutes.trim() === "" ? null : Number(draft.prepTimeMinutes),
        deliveryZones: draft.deliveryZones.map((zone) => ({
          ...zone,
          fee: Number(zone.fee) || 0,
          minOrder: Number(zone.minOrder) || 0,
        })),
        openingHours: draft.openingHours.map((hour) => ({
          day: hour.day,
          opens: hour.opens === "" ? null : hour.opens,
          closes: hour.closes === "" ? null : hour.closes,
        })),
      });
      setState(result);
      if (result.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <p className="border-smoke-gold/40 bg-smoke-gold/8 text-ash rounded-xl border px-4 py-3 text-[0.88rem] leading-relaxed">
        שדות שיישארו ריקים לא יוצגו באתר. אין להזין פרטים שלא אומתו.
      </p>

      <StatusMessage state={state} />

      <Card title="פרטי העסק">
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            id="businessName"
            label="שם העסק"
            value={draft.businessName}
            onChange={(event) => update("businessName", event.target.value)}
          />
          <AdminField
            id="phone"
            label="טלפון"
            value={draft.phone}
            onChange={(event) => update("phone", event.target.value)}
            placeholder="050-0000000"
            error={errors.phone}
          />
          <AdminField
            id="whatsapp"
            label="וואטסאפ"
            value={draft.whatsapp}
            onChange={(event) => update("whatsapp", event.target.value)}
            placeholder="050-0000000"
          />
          <AdminField
            id="street"
            label="רחוב ומספר"
            value={draft.street}
            onChange={(event) => update("street", event.target.value)}
          />
          <AdminField
            id="city"
            label="עיר"
            value={draft.city}
            onChange={(event) => update("city", event.target.value)}
          />
          <AdminField
            id="wazeUrl"
            label="קישור Waze"
            value={draft.wazeUrl}
            onChange={(event) => update("wazeUrl", event.target.value)}
            placeholder="https://waze.com/ul/..."
            error={errors.wazeUrl}
          />
          <AdminField
            id="mapsUrl"
            label="קישור Google Maps"
            value={draft.mapsUrl}
            onChange={(event) => update("mapsUrl", event.target.value)}
            placeholder="https://maps.google.com/..."
            error={errors.mapsUrl}
          />
          <AdminField
            id="instagramUrl"
            label="Instagram"
            value={draft.instagramUrl}
            onChange={(event) => update("instagramUrl", event.target.value)}
            error={errors.instagramUrl}
          />
          <AdminField
            id="tiktokUrl"
            label="TikTok"
            value={draft.tiktokUrl}
            onChange={(event) => update("tiktokUrl", event.target.value)}
            error={errors.tiktokUrl}
          />
          <AdminField
            id="publicEmail"
            label="מייל ליצירת קשר (מוצג באתר)"
            type="email"
            dir="ltr"
            value={draft.publicEmail}
            onChange={(event) => update("publicEmail", event.target.value)}
            error={errors.publicEmail}
          />
        </div>
      </Card>

      <Card title="תשלום" description="אמצעי התשלום שהלקוח יכול לבחור בקופה.">
        <div className="space-y-4">
          <Toggle
            label="תשלום במזומן / באשראי בעת האיסוף או המסירה"
            checked={draft.cashEnabled}
            onChange={(checked) => update("cashEnabled", checked)}
          />
          <Toggle
            label="תשלום מקוון באשראי"
            description={
              provider.configured
                ? `ספק: ${provider.label} · מצב ${provider.mode === "production" ? "ייצור (חיובים אמיתיים)" : "בדיקות (ללא חיוב)"}`
                : "ספק סליקה לא הוגדר בשרת — האפשרות לא תוצג ללקוחות גם אם המתג דולק."
            }
            checked={draft.onlinePaymentEnabled}
            onChange={(checked) => update("onlinePaymentEnabled", checked)}
          />
          {errors.cashEnabled ? <p className="text-brand-text text-[0.85rem]">{errors.cashEnabled}</p> : null}
        </div>
      </Card>

      <Card
        title="שעות פעילות"
        description="יום ללא שעות יוצג כסגור."
      >
        <ul className="space-y-2">
          {draft.openingHours.map((hour, index) => (
            <li
              key={hour.day}
              className="border-bone/10 bg-coal/50 grid items-end gap-3 rounded-xl border p-3 sm:grid-cols-[6rem_1fr_1fr_auto]"
            >
              <span className="text-bone pb-2.5 font-bold">
                יום {HEBREW_DAYS[hour.day]}
              </span>
              <AdminField
                id={`opens-${hour.day}`}
                label="פתיחה"
                type="time"
                value={hour.opens}
                onChange={(event) => {
                  const openingHours = [...draft.openingHours];
                  openingHours[index] = {
                    ...hour,
                    opens: event.target.value,
                  };
                  update("openingHours", openingHours);
                }}
              />
              <AdminField
                id={`closes-${hour.day}`}
                label="סגירה"
                type="time"
                value={hour.closes}
                onChange={(event) => {
                  const openingHours = [...draft.openingHours];
                  openingHours[index] = {
                    ...hour,
                    closes: event.target.value,
                  };
                  update("openingHours", openingHours);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  const openingHours = [...draft.openingHours];
                  openingHours[index] = { ...hour, opens: "", closes: "" };
                  update("openingHours", openingHours);
                }}
                className="border-bone/20 text-ash hover:text-bone h-11 rounded-xl border px-4 text-sm font-bold transition-colors"
              >
                סגור
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="הזמנות ומשלוחים">
        <div className="space-y-4">
          <Toggle
            label="האתר מקבל הזמנות"
            description="כשכבוי, לא ניתן לשלוח הזמנה חדשה."
            checked={draft.acceptingOrders}
            onChange={(checked) => update("acceptingOrders", checked)}
          />
          <AdminTextarea
            id="closedMessage"
            label="הודעה ללקוחות כשההזמנות מושהות"
            rows={2}
            maxLength={160}
            value={draft.closedMessage}
            onChange={(value) => update("closedMessage", value)}
          />
          <AdminField
            id="prepTimeMinutes"
            label="זמן הכנה משוער (דקות)"
            type="number"
            min={5}
            max={240}
            value={draft.prepTimeMinutes}
            onChange={(event) => update("prepTimeMinutes", event.target.value)}
            hint="ריק = לא מוצג ללקוח. עדיף ריק מאשר מספר לא מציאותי."
            error={errors.prepTimeMinutes}
          />
          <Toggle
            label="איסוף עצמי"
            checked={draft.pickupEnabled}
            onChange={(checked) => update("pickupEnabled", checked)}
          />
          {errors.pickupEnabled ? <p className="text-brand-text text-[0.85rem]">{errors.pickupEnabled}</p> : null}
          <Toggle
            label="משלוחים פעילים"
            description="משלוח מוצג רק כשהמתג דולק ויש לפחות אזור פעיל. השרת בודק את שניהם."
            checked={draft.deliveryEnabled}
            onChange={(checked) => update("deliveryEnabled", checked)}
          />

          <AdminField
            id="minOrder"
            label="מינימום כללי להזמנה (₪)"
            type="number"
            min={0}
            step="1"
            value={draft.minOrder}
            onChange={(event) =>
              update("minOrder", Number(event.target.value) || 0)
            }
          />

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-bone text-sm font-bold">אזורי חלוקה</p>
              <button
                type="button"
                disabled={!draft.deliveryEnabled}
                onClick={() =>
                  update("deliveryZones", [
                    ...draft.deliveryZones,
                    {
                      id: `zone-${Date.now()}`,
                      city: "",
                      fee: 0,
                      minOrder: 0,
                      isActive: true,
                    },
                  ])
                }
                className="text-brand-text inline-flex items-center gap-1.5 text-sm font-bold disabled:opacity-40"
              >
                <PlusIcon className="h-4 w-4" />
                הוספת אזור
              </button>
            </div>
            {draft.deliveryZones.length === 0 ? (
              <p className="text-ash text-[0.85rem]">
                בלי אזור פעיל האתר מציג איסוף עצמי בלבד, גם אם המשלוחים דולקים.
              </p>
            ) : (
              <ul className="space-y-2">
                {draft.deliveryZones.map((zone, index) => (
                  <li
                    key={zone.id}
                    className="border-bone/10 bg-coal/50 grid items-end gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_6rem_7rem_auto_auto]"
                  >
                    <AdminField
                      id={`zone-city-${index}`}
                      label="עיר"
                      value={zone.city}
                      onChange={(event) => {
                        const deliveryZones = [...draft.deliveryZones];
                        deliveryZones[index] = {
                          ...zone,
                          city: event.target.value,
                        };
                        update("deliveryZones", deliveryZones);
                      }}
                      error={errors[`deliveryZones.${index}.city`]}
                    />
                    <AdminField
                      id={`zone-fee-${index}`}
                      label="דמי משלוח"
                      type="number"
                      min={0}
                      value={zone.fee}
                      onChange={(event) => {
                        const deliveryZones = [...draft.deliveryZones];
                        deliveryZones[index] = {
                          ...zone,
                          fee: Number(event.target.value) || 0,
                        };
                        update("deliveryZones", deliveryZones);
                      }}
                    />
                    <AdminField
                      id={`zone-min-${index}`}
                      label="מינימום"
                      type="number"
                      min={0}
                      value={zone.minOrder}
                      onChange={(event) => {
                        const deliveryZones = [...draft.deliveryZones];
                        deliveryZones[index] = {
                          ...zone,
                          minOrder: Number(event.target.value) || 0,
                        };
                        update("deliveryZones", deliveryZones);
                      }}
                    />
                    <Toggle
                      label="פעיל"
                      checked={zone.isActive}
                      onChange={(checked) => {
                        const deliveryZones = [...draft.deliveryZones];
                        deliveryZones[index] = { ...zone, isActive: checked };
                        update("deliveryZones", deliveryZones);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        update(
                          "deliveryZones",
                          draft.deliveryZones.filter((_, i) => i !== index),
                        )
                      }
                      aria-label="הסרת אזור"
                      className="text-ash hover:text-brand-text flex h-11 w-11 items-center justify-center rounded-full"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <AdminTextarea
            id="deliveryNote"
            label="הערת משלוח"
            rows={2}
            maxLength={160}
            value={draft.deliveryNote}
            onChange={(value) => update("deliveryNote", value)}
          />

          <AdminTextarea
            id="announcement"
            label="הודעה בראש האתר"
            rows={2}
            maxLength={160}
            value={draft.announcement}
            onChange={(value) => update("announcement", value)}
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="button" size="lg" onClick={save} disabled={isPending}>
          {isPending ? "שומר…" : "שמירת ההגדרות"}
        </Button>
      </div>
    </div>
  );
}
