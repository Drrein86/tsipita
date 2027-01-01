"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { resendNotificationAction, type ActionResult } from "@/app/actions/admin";
import { StatusMessage } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

export type NotificationRow = {
  id: string;
  channel: "EMAIL" | "WHATSAPP";
  audience: "BUSINESS" | "CUSTOMER";
  template: string;
  status: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "SKIPPED";
  attempts: number;
  lastError: string | null;
  sentAt?: string | null;
};

const STATUS_TEXT: Record<NotificationRow["status"], string> = {
  PENDING: "ממתין לשליחה",
  PROCESSING: "בשליחה",
  SENT: "נשלח",
  FAILED: "נכשל",
  SKIPPED: "ממתין להגדרה",
};

const TEMPLATE_TEXT: Record<string, string> = {
  NEW_ORDER: "הזמנה חדשה",
  ORDER_RECEIVED: "אישור קבלה",
  ORDER_READY: "ההזמנה מוכנה",
  ORDER_CANCELLED: "ביטול",
  ORDER_REFUNDED: "החזר כספי",
  DELIVERY_ALERT: "התראת כשל",
};

export function NotificationList({ rows, canResend }: { rows: NotificationRow[]; canResend: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  if (rows.length === 0) return <p className="text-ash text-[0.88rem]">לא נוצרו התראות להזמנה הזו.</p>;

  return (
    <div className="space-y-3">
      <ul className="divide-bone/10 divide-y">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[0.88rem]">
            <div>
              <p className="text-bone font-semibold">
                {row.channel === "EMAIL" ? "מייל" : "WhatsApp"} · {row.audience === "BUSINESS" ? "לעסק" : "ללקוח"} ·{" "}
                {TEMPLATE_TEXT[row.template] ?? row.template}
              </p>
              {row.lastError && row.status !== "SENT" ? (
                <p className="text-ash text-[0.8rem]">{row.lastError}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-full border px-3 py-1 text-[0.75rem] font-bold",
                  row.status === "SENT" && "border-smoke-gold/50 text-bone",
                  row.status === "FAILED" && "border-brand text-bone bg-brand-dark/15",
                  (row.status === "PENDING" || row.status === "PROCESSING" || row.status === "SKIPPED") &&
                    "border-bone/20 text-ash",
                )}
              >
                {STATUS_TEXT[row.status]}
                {row.attempts > 1 ? <span className="num"> · {row.attempts} ניסיונות</span> : null}
              </span>
              {canResend && (row.status === "FAILED" || row.status === "SKIPPED" || row.status === "PENDING") ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await resendNotificationAction(row.id);
                      setState(result);
                      router.refresh();
                    })
                  }
                  className="text-brand-text text-[0.8rem] font-bold underline disabled:opacity-60"
                >
                  שליחה חוזרת
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <StatusMessage state={state} />
    </div>
  );
}
