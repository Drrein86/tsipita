import { describeLine, formatPrice, lineTotal } from "@/lib/pricing";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orders/status";
import type { Order } from "@/lib/types";
import type { NotificationTemplate } from "@/lib/notifications/enqueue";

/**
 * Hebrew, right-to-left messages for every outbox template. Each email has
 * an HTML and a plain-text body; WhatsApp gets template parameters. Only what
 * the recipient needs is included — the customer never sees internal fields,
 * and no message ever contains payment card data.
 */

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export type BusinessInfo = {
  businessName: string;
  phone: string | null;
  siteUrl: string;
};

export type RenderedEmail = { subject: string; html: string; text: string };

function when(iso: string): string {
  return new Date(iso).toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function addressText(order: Order): string {
  if (!order.address) return "";
  const a = order.address;
  return [`${a.street} ${a.houseNumber}`, a.apartment, a.city].filter(Boolean).join(", ");
}

function paymentText(order: Order): string {
  const method = order.paymentMethod === "online" ? "תשלום מקוון" : "תשלום בעת הקבלה";
  return `${method} · ${PAYMENT_STATUS_LABELS[order.paymentStatus]}`;
}

function lineTexts(order: Order): string[] {
  return order.lines.map((line) => {
    const details = describeLine(line);
    const bits = [
      line.variantLabel,
      ...details.additions,
      ...details.removals,
      details.meal,
      line.note ? `הערה: ${line.note}` : null,
    ].filter(Boolean);
    const title = line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName;
    return `${line.quantity} × ${title}${bits.length ? ` (${bits.join(", ")})` : ""} — ${formatPrice(lineTotal(line))}`;
  });
}

function totalsRows(order: Order): [string, string][] {
  const rows: [string, string][] = [["סכום ביניים", formatPrice(order.totals.subtotal)]];
  if (order.totals.discount > 0) rows.push(["הנחה", `−${formatPrice(order.totals.discount)}`]);
  if (order.orderType === "delivery") rows.push(["דמי משלוח", formatPrice(order.totals.deliveryFee)]);
  rows.push(["סה״כ", formatPrice(order.totals.total)]);
  return rows;
}

function layout(title: string, intro: string, body: string, business: BusinessInfo): string {
  return `<!doctype html>
<html lang="he" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#1b1714;direction:rtl;text-align:right">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ec">
    <tr><td align="center" style="padding:24px 12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden">
        <tr><td style="background:#0b0a09;color:#ffffff;padding:20px 24px;font-size:22px;font-weight:bold">
          <span style="color:#f51e32">${escapeHtml(business.businessName)}</span>
        </td></tr>
        <tr><td style="padding:24px">
          <h1 style="margin:0 0 8px;font-size:22px;line-height:1.3">${escapeHtml(title)}</h1>
          <p style="margin:0 0 20px;color:#5b534c;font-size:15px;line-height:1.6">${intro}</p>
          ${body}
        </td></tr>
        <tr><td style="padding:16px 24px;background:#faf8f5;color:#7a716a;font-size:12px;line-height:1.6">
          ${escapeHtml(business.businessName)}${business.phone ? ` · <span dir="ltr">${escapeHtml(business.phone)}</span>` : ""}<br>
          <a href="${escapeHtml(business.siteUrl)}" style="color:#7a716a">${escapeHtml(business.siteUrl.replace(/^https?:\/\//, ""))}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function itemsTable(order: Order): string {
  const rows = lineTexts(order)
    .map((text) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;font-size:14px;line-height:1.5">${escapeHtml(text)}</td></tr>`)
    .join("");
  const totals = totalsRows(order)
    .map(
      ([label, value], index, all) =>
        `<tr><td style="padding:4px 0;font-size:${index === all.length - 1 ? "17px;font-weight:bold" : "14px"}">${escapeHtml(label)}: ${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">${totals}</table>`;
}

function detailsTable(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${rows
    .filter(([, value]) => value)
    .map(
      ([label, value]) =>
        `<tr><td style="padding:3px 0;color:#7a716a;font-size:14px;width:120px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:3px 0;font-size:14px">${escapeHtml(value)}</td></tr>`,
    )
    .join("")}</table>`;
}

function textBlock(lines: (string | null | false)[]): string {
  return lines.filter((line): line is string => typeof line === "string").join("\n");
}

export function renderEmail(
  template: NotificationTemplate,
  order: Order,
  business: BusinessInfo,
  statusUrl: string | null,
): RenderedEmail {
  const kind = order.orderType === "delivery" ? "משלוח" : "איסוף עצמי";
  const link = statusUrl
    ? `<p style="margin:20px 0 0"><a href="${escapeHtml(statusUrl)}" style="display:inline-block;background:#f51e32;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">מעקב אחרי ההזמנה</a></p>`
    : "";

  switch (template) {
    case "NEW_ORDER":
    case "DELIVERY_ALERT": {
      const alert = template === "DELIVERY_ALERT";
      const subject = alert
        ? `דרושה בדיקה — הזמנה ${order.reference}`
        : `הזמנה חדשה ${order.reference} — ${formatPrice(order.totals.total)}`;
      const intro = alert
        ? "הודעה על ההזמנה הזו לא נמסרה, או שהתקבל תשלום להזמנה שבוטלה. יש לבדוק אותה במערכת הניהול."
        : "ההזמנה נשמרה במערכת. הסכומים חושבו בשרת.";
      const details: [string, string][] = [
        ["מספר הזמנה", order.reference],
        ["שם לקוח", order.customerName],
        ["טלפון", order.phone],
        ["סוג הזמנה", kind],
        ["כתובת", addressText(order)],
        ["הערה לשליח", order.address?.courierNote ?? ""],
        ["אמצעי תשלום", paymentText(order)],
        ["סכום", formatPrice(order.totals.total)],
        ["הערות", order.note ?? ""],
        ["התקבלה", when(order.createdAt)],
      ];
      return {
        subject,
        html: layout(subject, intro, detailsTable(details) + itemsTable(order), business),
        text: textBlock([
          subject,
          intro,
          "",
          ...details.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`),
          "",
          ...lineTexts(order),
          "",
          ...totalsRows(order).map(([label, value]) => `${label}: ${value}`),
        ]),
      };
    }
    case "ORDER_RECEIVED": {
      const subject = `קיבלנו את ההזמנה שלך — ${order.reference}`;
      const intro = `שלום ${escapeHtml(order.customerName)}, ההזמנה התקבלה וממתינה לאישור המסעדה.`;
      const details: [string, string][] = [
        ["מספר הזמנה", order.reference],
        ["אופן קבלה", kind],
        ["כתובת", addressText(order)],
        ["תשלום", paymentText(order)],
        ["סטטוס", ORDER_STATUS_LABELS[order.status]],
      ];
      return {
        subject,
        html: layout(subject, intro, detailsTable(details) + itemsTable(order) + link, business),
        text: textBlock([
          subject,
          `שלום ${order.customerName}, ההזמנה התקבלה וממתינה לאישור המסעדה.`,
          "",
          ...details.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`),
          "",
          ...lineTexts(order),
          "",
          ...totalsRows(order).map(([label, value]) => `${label}: ${value}`),
          statusUrl ? `\nמעקב: ${statusUrl}` : null,
          business.phone ? `שאלות? ${business.phone}` : null,
        ]),
      };
    }
    case "ORDER_READY": {
      const subject = `ההזמנה ${order.reference} מוכנה`;
      const intro =
        order.orderType === "pickup"
          ? "ההזמנה שלך מוכנה לאיסוף. נתראה!"
          : "ההזמנה שלך מוכנה ותצא אליך בקרוב.";
      return {
        subject,
        html: layout(subject, intro, link, business),
        text: textBlock([subject, intro, statusUrl ? `מעקב: ${statusUrl}` : null]),
      };
    }
    case "ORDER_CANCELLED": {
      const subject = `ההזמנה ${order.reference} בוטלה`;
      const refund =
        order.paymentStatus === "REFUND_PENDING" || order.paymentStatus === "REFUNDED"
          ? " התשלום שבוצע יוחזר לאמצעי התשלום."
          : "";
      const intro = `ההזמנה בוטלה.${order.cancelReason ? ` סיבה: ${escapeHtml(order.cancelReason)}.` : ""}${refund}`;
      return {
        subject,
        html: layout(subject, intro, business.phone ? `<p style="font-size:14px">לשאלות: <span dir="ltr">${escapeHtml(business.phone)}</span></p>` : "", business),
        text: textBlock([
          subject,
          `ההזמנה בוטלה.${order.cancelReason ? ` סיבה: ${order.cancelReason}.` : ""}${refund}`,
          business.phone ? `לשאלות: ${business.phone}` : null,
        ]),
      };
    }
    case "ORDER_REFUNDED": {
      const subject = `החזר כספי להזמנה ${order.reference}`;
      const intro = `ביצענו החזר של ${formatPrice(order.totals.total)} לאמצעי התשלום. זמן הופעת הזיכוי תלוי בחברת האשראי.`;
      return {
        subject,
        html: layout(subject, escapeHtml(intro), "", business),
        text: textBlock([subject, intro]),
      };
    }
  }
}

/** Body parameters for the approved WhatsApp templates (see docs/NOTIFICATIONS.md). */
export function whatsappParameters(template: NotificationTemplate, order: Order): string[] {
  const clip = (value: string, max: number) => value.replace(/\s+/g, " ").trim().slice(0, max) || "-";
  if (template === "NEW_ORDER") {
    return [
      clip(order.reference, 20),
      clip(when(order.createdAt), 30),
      clip(order.customerName, 60),
      clip(order.phone, 20),
      order.orderType === "delivery" ? `משלוח: ${clip(addressText(order), 200)}` : "איסוף עצמי",
      clip(lineTexts(order).join(" | "), 900),
      clip(formatPrice(order.totals.total), 20),
      clip(paymentText(order), 60),
      clip(order.note ?? "אין", 200),
    ];
  }
  return [
    clip(order.reference, 20),
    clip(lineTexts(order).map((line) => line.split(" — ")[0]).join(", "), 300),
    clip(formatPrice(order.totals.total), 20),
    clip(ORDER_STATUS_LABELS[order.status], 40),
  ];
}
