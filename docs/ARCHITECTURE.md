# ציפיתה — ארכיטקטורה

## תמונה כללית

```
דפדפן ──► Vercel (Next.js 16, App Router, Node.js runtime)
            │  proxy.ts         CSP עם nonce לכל בקשת עמוד, 404 אמיתי ל־/menu/<slug> לא קיים
            │  (site)/*         עמודים ציבוריים (Server Components) + רכיבי לקוח לסל/קופה
            │  admin/*          לוח ניהול, requireAdmin() בכל עמוד
            │  actions/*        Server Actions: submitOrder, פעולות ניהול — כל אחת מאמתת קלט והרשאה
            │  api/payments/*   Webhook של ספק הסליקה (+ סימולטור בדיקות, חסום בייצור)
            │  api/cron         עיבוד Outbox, תשלומים נטושים, ניקוי — Bearer CRON_SECRET
            ▼
        PostgreSQL (Prisma 6)  ── מקור האמת היחיד
            ▲
            └── ספקים חיצוניים: PayPlus (סליקה), Resend (מייל), Meta WhatsApp Cloud API
```

אין שכבת JSON מקומית. תפריט/הגדרות/ביקורות נקראים דרך `unstable_cache` (60 שניות, תגיות menu/settings/reviews) שהאדמין מבטל בכל עריכה (`revalidatePublic`) — מנה שאזלה נעלמת מיד בעריכת אדמין, ועד 60 שניות בשינוי DB ישיר. הזמנות תמיד קוראות DB ישירות. ב־Preview בלי DB תקין פועל מצב seed-demo (`isPreviewDemoMode`): נתוני seed מהקוד, בלי מטמון ובלי כתיבה למסד אמיתי.

## מודולים עיקריים (`src/lib`)

| מודול | אחריות |
| --- | --- |
| `prisma.ts` | לקוח Prisma יחיד לתהליך; `isDatabaseConfigured()` |
| `db/menu-repo.ts`, `store.ts` | קריאה/כתיבה של תפריט, הגדרות, ביקורות; המרה אגורות↔₪ בגבול |
| `money.ts` | כסף כמספרים שלמים באגורות |
| `pricing.ts` | מנוע תמחור יחיד: `repriceCart`, `resolveLine`, `computeTotals`. רץ בלקוח (תצוגה) **ובשרת (קובע)** |
| `validation.ts` | סכמות Zod משותפות לטופס ולשרת |
| `hours.ts` | שעות פעילות, ימים מיוחדים, `orderingState()` לפי `Asia/Jerusalem` |
| `orders/place-order.ts` | קבלת הזמנה: ולידציה → Rate limit → שעות → תמחור מחדש → השוואת סכום → טרנזקציה (הזמנה + שורות + אירוע + Outbox) → יצירת תשלום |
| `orders/status.ts` | מכונת המצבים של הזמנה ותשלום (פונקציות טהורות) |
| `orders/repo.ts` | מעברי סטטוס אטומיים (`updateMany` עם תנאי על הסטטוס הקודם), חיפוש וסינון |
| `payments/*` | ממשק `PaymentProvider`, מימוש PayPlus, Test double, `service.ts` (החלת עדכוני ספק אידמפוטנטית) |
| `notifications/*` | `enqueue` (בתוך הטרנזקציה), `worker` (SKIP LOCKED, backoff), `channels` (Resend/WhatsApp), `templates`, `destinations` (שולח `ORDER_FROM_EMAIL`, יעד בעלים `ORDER_NOTIFICATION_EMAIL`) |
| `auth/*` | scrypt, Sessions ב־DB, הרשאות לפי תפקיד, Rate limit התחברות |
| `rate-limit.ts` | מונה חלון קבוע אטומי ב־Postgres (משותף לכל מופעי Serverless) |
| `security/csp.ts` | בניית מדיניות CSP |
| `log.ts` | לוג JSON בשורה אחת עם השחרת שדות רגישים |

## זרימת הזמנה

1. הלקוח בונה סל ב־`localStorage` (רק מזהי מנה/לחם/תוספות וכמות נחשבים; המחירים בסל הם לתצוגה בלבד).
2. בקופה הטופס שולח `submitOrder` עם `idempotencyKey` (UUID שנשמר לניסיון זהה) ו־`expectedTotal`.
3. השרת מתמחר מחדש מול התפריט ב־DB. אם הסכום שונה — `price_changed` עם השורות המעודכנות; הלקוח מרענן את התפריט ומציג את הסכום החדש לאישור.
4. בטרנזקציה אחת נכתבים: `Order` (עם `lines` כ־Snapshot), `OrderItem`/`OrderItemOption`, `OrderEvent(CREATED)` ושורות `NotificationOutbox`. `idempotencyKey` ייחודי — שליחה כפולה מחזירה את אותה הזמנה.
5. מזומן → `PENDING_CONFIRMATION/UNPAID`. אשראי → `PENDING_PAYMENT/PENDING` ויצירת `Payment` + הפניה לעמוד הספק.
6. **הסל מתרוקן רק אחרי שהשרת החזיר הצלחה**, והלקוח מועבר ל־`/order/<token>` (טוקן אקראי, לא מספר ההזמנה).
7. `after()` מעבד את ה־Outbox מיד אחרי התגובה; Cron וטעינת לוח הניהול משלימים ניסיונות חוזרים.

## מצבים

**הזמנה (`OrderStatus`)**: `PENDING_PAYMENT → PENDING_CONFIRMATION → CONFIRMED → PREPARING → READY → (OUT_FOR_DELIVERY) → COMPLETED`, ו־`CANCELLED` מכל מצב לא סופי (עם סיבה חובה). רק זרימת התשלום מוציאה מ־`PENDING_PAYMENT`. `OUT_FOR_DELIVERY` רק למשלוח; `READY → COMPLETED` רק לאיסוף.

**תשלום (`PaymentStatus`)** נפרד לגמרי: `UNPAID` (מזומן), `PENDING`, `PAID`, `FAILED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED`. ביטול הזמנה ששולמה → `REFUND_PENDING`. כל שינוי נרשם ב־`OrderEvent` עם סוג השחקן (לקוח/מנהל/ספק/מערכת).

## עמודים

| נתיב | תיאור |
| --- | --- |
| `/` | דף בית, שעות פעילות כשמוגדרות |
| `/menu` | תפריט עם חיפוש (מתעלם מניקוד וגרשיים), סינון קטגוריה, מצב "אזל" |
| `/menu/[slug]` | עמודי קטגוריה ומנה (slug מה־DB), JSON-LD, 404 אמיתי ל־slug לא קיים |
| `/cart`, `/checkout` | סל וקופה בשני שלבים (פרטים → אישור) |
| `/order/[token]` | סטטוס הזמנה חי (Polling בזמן שהטאב גלוי), ניסיון תשלום חוזר |
| `/privacy`, `/accessibility`, `/terms` | עמודי מדיניות עובדתיים — לא טענת עמידה משפטית |
| `/admin/*` | סקירה, הזמנות (+ פרטי הזמנה), תפריט, תוספות, ארוחות, מבצעים, ביקורות, הגדרות, התראות, משתמשים, יומן פעולות, חשבון |

## החלטות

- **Server Actions ולא API ציבורי** לטפסים: Next בודק `Origin` מול `Host` לכל Action (נבדק ב־E2E), והעוגייה `SameSite=Strict`.
- **Polling ולא WebSocket** לעמוד הסטטוס: 4 שניות כשממתינים לתשלום, 15 שניות אחר כך, רק כשהטאב גלוי.
- **Outbox ולא שליחה בתוך הבקשה**: הזמנה לעולם לא נכשלת בגלל ספק התראות.
- **Cron יומי** (`vercel.json`, 03:00 UTC) מתאים למגבלת Hobby. עיבוד מיידי נעשה ב־`after()`, וכל טעינה של לוח הניהול מעבדת גם היא את התור. בתוכנית Pro מומלץ להגדיר Cron כל 5 דקות.
