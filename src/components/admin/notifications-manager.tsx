"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveNotificationSettingsAction, sendTestNotificationAction, type ActionResult } from "@/app/actions/admin";
import { AdminField, Card, StatusMessage, Toggle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import type { NotificationSettings } from "@/lib/types";

type Channels = { email: boolean; whatsappBusiness: boolean; whatsappCustomer: boolean; cron: boolean };

function Pill({ ok, label, okText = "מחובר", waitingText = "ממתין להגדרה" }: { ok: boolean; label: string; okText?: string; waitingText?: string }) {
  return (
    <span
      className={`rounded-full border px-3 py-1 text-[0.78rem] font-bold ${
        ok ? "border-smoke-gold/50 text-bone bg-smoke-gold/10" : "border-bone/20 text-ash"
      }`}
    >
      {label}: {ok ? okText : waitingText}
    </span>
  );
}

export function NotificationsManager({ settings, channels }: { settings: NotificationSettings; channels: Channels }) {
  const router = useRouter();
  const [email, setEmail] = useState(settings.notificationEmail ?? "");
  const [whatsapp, setWhatsapp] = useState(settings.notificationWhatsapp ?? "");
  const [emailEnabled, setEmailEnabled] = useState(settings.emailEnabled);
  const [whatsappEnabled, setWhatsappEnabled] = useState(settings.whatsappEnabled);
  const [customerEmailEnabled, setCustomerEmailEnabled] = useState(settings.customerEmailEnabled);
  const [customerWhatsappEnabled, setCustomerWhatsappEnabled] = useState(settings.customerWhatsappEnabled);
  const [state, setState] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  function save() {
    startTransition(async () => {
      const result = await saveNotificationSettingsAction({
        notificationEmail: email,
        notificationWhatsapp: whatsapp,
        emailEnabled,
        whatsappEnabled,
        customerEmailEnabled,
        customerWhatsappEnabled,
      });
      setState(result);
      if (result.ok) router.refresh();
    });
  }

  function test(channel: "email" | "whatsapp") {
    startTransition(async () => setState(await sendTestNotificationAction(channel)));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Pill ok={channels.email} label="מייל (Resend)" />
        <Pill ok={channels.whatsappBusiness} label="WhatsApp לעסק" />
        <Pill ok={channels.whatsappCustomer} label="WhatsApp ללקוחות" />
        <Pill ok={channels.cron} label="ניסיונות חוזרים מתוזמנים" okText="פעיל" waitingText="CRON_SECRET חסר" />
      </div>

      <p className="border-smoke-gold/40 bg-smoke-gold/8 text-ash rounded-xl border px-4 py-3 text-[0.88rem] leading-relaxed">
        הפרטים כאן פנימיים ואינם מוצגים באתר. מפתחות API מוגדרים רק בשרת. ערוץ שלא חובר מסומן &quot;ממתין להגדרה&quot; —
        ההזמנה נשמרת כרגיל, ואפשר לשלוח שוב אחרי החיבור.
      </p>

      <StatusMessage state={state} />

      <Card title="הודעות לעסק" description="הודעה על כל הזמנה חדשה שנקלטה (ובתשלום מקוון — רק אחרי שהתשלום אושר).">
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            id="notificationEmail"
            label="מייל לקבלת הזמנות"
            type="email"
            dir="ltr"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.notificationEmail}
            hint={
              settings.emailFromEnv
                ? "בשרת מוגדר ORDER_NOTIFICATION_EMAIL והוא גובר על השדה הזה (הכתובת עצמה אינה מוצגת כאן). כיבוי \"מייל לעסק\" עוצר גם אותו. מייל האישור ללקוח נשלח בנפרד."
                : "יעד למייל התראה לעסק. אם ORDER_NOTIFICATION_EMAIL מוגדר בשרת — הוא גובר על השדה. מייל האישור ללקוח נשלח בנפרד."
            }
          />
          <AdminField
            id="notificationWhatsapp"
            label="WhatsApp לקבלת הזמנות"
            dir="ltr"
            value={whatsapp}
            onChange={(event) => setWhatsapp(event.target.value)}
            error={errors.notificationWhatsapp}
            hint="מספר ישראלי אישי של העסק. WhatsApp Cloud API הרשמי לא שולח לקבוצה — רק למספר."
          />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Toggle label="מייל לעסק" checked={emailEnabled} onChange={setEmailEnabled} />
          <Toggle
            label="WhatsApp לעסק"
            description="דורש תבנית מאושרת ב-WhatsApp Manager."
            checked={whatsappEnabled}
            onChange={setWhatsappEnabled}
          />
        </div>
      </Card>

      <Card title="הודעות ללקוחות" description="אישור קבלה, הזמנה מוכנה, ביטול והחזר.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle
            label="מייל ללקוח"
            description="רק ללקוחות שהשאירו מייל בהזמנה."
            checked={customerEmailEnabled}
            onChange={setCustomerEmailEnabled}
          />
          <Toggle
            label="WhatsApp ללקוח"
            description="להפעיל רק אחרי שתבניות הלקוח אושרו ושמדיניות ההסכמה ברורה."
            checked={customerWhatsappEnabled}
            onChange={setCustomerWhatsappEnabled}
          />
        </div>
      </Card>

      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" disabled={isPending || !channels.email} onClick={() => test("email")}>
          בדיקת מייל לעסק
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isPending || !channels.whatsappBusiness}
          onClick={() => test("whatsapp")}
        >
          בדיקת WhatsApp לעסק
        </Button>
        <Button type="button" size="lg" disabled={isPending} onClick={save}>
          {isPending ? "שומר…" : "שמירת ההגדרות"}
        </Button>
      </div>
    </div>
  );
}
