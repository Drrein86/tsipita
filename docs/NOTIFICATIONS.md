# ציפיתה — התראות

שליחה רק דרך WhatsApp Business Platform (Meta Cloud API) ודוא"ל טרנזקציוני (Resend). אין אוטומציה לא־רשמית (WhatsApp Web, הארכות דפדפן, וכו').

## Outbox

כל שינוי מצב שצריך הודעה כותב שורות `NotificationOutbox` **באותה טרנזקציה**. אם ההזמנה נשמרה — ההתראה קיימת בתור. אם השמירה נכשלה — אין הודעה.

- `dedupeKey` ייחודי: שליחה כפולה לא יוצרת כפילות.
- העובד (`src/lib/notifications/worker.ts`) תופס שורות ב־`FOR UPDATE SKIP LOCKED`.
- backoff: 60 שניות, 5 דקות, 15 דקות, שעה, 3 שעות. עד 6 ניסיונות (`maxAttempts`).
- נעילה שנתקעה (5 דקות) נתפסת מחדש.
- תוצאות: `SENT`, `FAILED` (קבוע או אחרי מיצוי), `SKIPPED` (אין מפתחות), `PENDING`/`PROCESSING`.

מתי רץ העובד: `after()` אחרי הזמנה או webhook מוצלח, כל טעינה של לוח הניהול, ו־`GET /api/cron` עם `CRON_SECRET`.

## ערוצים

| ערוץ | תנאי חיבור | בלי מפתחות |
| --- | --- | --- |
| מייל (Resend) | `RESEND_API_KEY` + `ORDER_FROM_EMAIL` | `SKIPPED`, «ממתין להגדרה» |
| WhatsApp לעסק | טוקן + מזהה מספר + `WHATSAPP_TEMPLATE_NAME` | אותו מצב |
| WhatsApp ללקוח | בנוסף תבניות לקוח שאושרו ב־WhatsApp Manager | כבוי כברירת מחדל (`customerWhatsappEnabled`) |

מספר הוואטסאפ העסקי שהוגדר ב־seed (כפי שנמסר): **0508882403**. שום הודעה לא יוצאת עד שמפתחות Cloud API מוגדרים.

תבניות רשמיות בלבד (הודעת עסק דורשת template מאושר). שפה: `WHATSAPP_TEMPLATE_LANGUAGE` (ברירת מחדל `he`).

מייל: `Idempotency-Key` ל־Resend. השולח הוא `ORDER_FROM_EMAIL` (ברירת המחדל `ציפיתה <orders@tzipita.com>`). מייל התראה לעסק ומייל אישור ללקוח הם הודעות נפרדות.

יעד ההתראה לעסק: `ORDER_NOTIFICATION_EMAIL` (גובר על השדה ב־`/admin/notifications`). הכתובת הפרטית חיה רק במשתנה סביבה — לא בקוד, לא באתר הציבורי, ולא ב־Git.

## מייל התראה לבעל העסק

אחרי הזמנת מזומן/איסוף שנשמרה, או אחרי תשלום מקוון שאושר, נרשמת שורת `NEW_ORDER` לעסק בתור. השמירה לא ממתינה לשליחה. העובד שולח ברקע ומנסה שוב אם הספק נכשל.

ההודעה כוללת: מספר הזמנה, שם לקוח, טלפון, פריטים, סכום, סוג הזמנה, אמצעי תשלום והערות.

לחיצה כפולה או ניסיון חוזר לא יוצרים התראה כפולה: `dedupeKey` ייחודי ב־`createMany({ skipDuplicates: true })`, ו־`Idempotency-Key` ב־Resend.

## תבניות

| מפתח | מתי | למי |
| --- | --- | --- |
| `NEW_ORDER` | הזמנה נכנסה למטבח (`PENDING_CONFIRMATION`) | עסק |
| `ORDER_RECEIVED` | אותו רגע | לקוח (אם מייל/וואטסאפ לקוח דולקים) |
| `ORDER_READY` | סטטוס מוכנה | לקוח |
| `ORDER_CANCELLED` | ביטול | לקוח |
| `ORDER_REFUNDED` | החזר | לקוח |
| `DELIVERY_ALERT` | כסף הגיע להזמנה שבוטלה | עסק |

התוכן ב־`src/lib/notifications/templates.ts`. אין הבטחות משפטיות בטקסט.

## ניהול

`/admin/notifications`: מצב הערוצים (מחובר / ממתין להגדרה), הפעלה/כיבוי, כתובות, תור אחרון, **שליחה חוזרת** לשורות `FAILED`/`SKIPPED` (מאפס ניסיונות ומריץ את העובד). שליחה חוזרת בלי מפתחות נשארת `SKIPPED` — לא נשלח ללקוח אמיתי.
