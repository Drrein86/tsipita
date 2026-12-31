# ציפיתה — אבטחה

אין כאן טענת תאימות לתקן או לחוק. זה תיאור של הבקרות שמומשו בקוד.

## משתמשים וסשנים

- סיסמאות מנהל: scrypt (`N=2^15`) עם מלח אקראי. הסיסמה הגולמית לא נשמרת.
- אורך מינימלי 10 תווים, אותיות וספרות (`passwordProblem`).
- סשן: טוקן אקראי בעוגייה, בשרת נשמר רק SHA-256. בייצור שם העוגייה `__Host-tsipita_admin` (HTTPS, `Path=/`, `Secure`, `HttpOnly`, `SameSite=Strict`). בפיתוח: `tsipita_admin` בלי `Secure` (HTTP מקומי).
- תוקף מוחלט 12 שעות, חוסר פעילות 2 שעות. Logout מבטל בשרת (`revokedAt`).
- תפקידים: STAFF (הזמנות), MANAGER (+ תפריט, הגדרות, החזר, התראות), OWNER (+ משתמשים ויומן). כל Server Action בודק `assertAdmin(permission)` — הסתרת כפתורים אינה הבקרה.

## התחברות

- 5 ניסיונות למייל ו־20 ל־IP ב־15 דקות (`RateLimit` ב־Postgres, משותף לכל המופעים).
- בעלים ראשון נוצר רק כשאין משתמשים פעילים, ורק מ־`ADMIN_EMAIL`/`ADMIN_PASSWORD` בשרת או מ־`npm run admin:create`.

## CSRF

טפסי הניהול וההזמנה הם Server Actions. Next.js דוחה Action ש־`Origin` שלו לא תואם את ה־Host. העוגייה `SameSite=Strict`. אין API ציבורי לשינוי מצב מלבד ה־webhook (חתימה) וה־cron (סוד).

## הזמנות וקלט

- מחיר נקבע בשרת (`repriceCart`). הלקוח שולח מזהים וכמות, לא סכום מחייב.
- `idempotencyKey` ייחודי במסד.
- Rate limit: 10 הזמנות ל־IP ו־5 לטלפון ב־10 דקות.
- עמוד סטטוס לפי `publicToken` אקראי; מספר הזמנה או id מחזירים 404.
- קלט אורח מוצג כטקסט. JSON-LD עובר escaping ל־`<` ולמפרידי שורה.

## תשלום

- פרטי כרטיס לא נאספים ולא נשמרים. האשראי מוזן רק בעמוד הספק.
- Webhook: אימות חתימה על הגוף הגולמי לפני פירוש; `PaymentEvent(provider, eventKey)` ייחודי (replay = no-op); השוואת סכום למחיר שנגבה.
- הסימולטור (`PAYMENT_PROVIDER=test`) כבוי בייצור (`VERCEL_ENV=production`) ובלי `ALLOW_TEST_PAYMENTS=1`.

## כותרות

מוגדרות ב־`next.config.ts` לכל הנתיבים: HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, COOP, בלי `X-Powered-By`.

CSP לכל עמוד HTML ב־`src/proxy.ts`: nonce לכל בקשה, `script-src 'self' 'nonce-…' 'strict-dynamic'`, `object-src 'none'`, `frame-ancestors 'none'`. `upgrade-insecure-requests` רק מעל HTTPS. אזור ניהול, `/order` ו־`/api` מקבלים `Cache-Control: private, no-store` ו־`X-Robots-Tag: noindex`. `/order` גם `Referrer-Policy: no-referrer`.

## לוגים ואנליטיקה

- `src/lib/log.ts`: JSON בשורה אחת. מפתחות שנראים כמו סיסמה/טלפון/כתובת/כרטיס מושחרים.
- `instrumentation.ts`: שגיאות לא מטופלות בלי query ובלי טוקן הזמנה (`/order/[token]`).
- Vercel Analytics רק כש־`VERCEL` מוגדר: בלי `/admin`, בלי מחרוזת השאילתה, עם טוקן מוסתר. אין cookies של האנליטיקה הזו.
- GA4 (חי מאז 29.12.2026): `page_view` ידני ומנוקה בכל pathname, בלי `/admin`, קישור הזמנה רק כ־`/order/[token]`, בלי query (טקסט ה־WhatsApp עם פרטי הלקוח לא נשלח), בלי הערות חופשיות מהסל. אירועי סל/מנה מכילים רק נתוני תפריט.
- חיבור GA4 Data API בהרשאת Viewer בלבד הושלם ב־31.12.2026. Search Console API עדיין 403 בגלל באג הוספת חשבון שירות של גוגל; מעקף Owner-TXT לא בוצע ודורש אישור מפורש. הרשאות Google הן read-only בלבד.
- `GET /api/health` (מ־1.1.2027, ב־Preview): רק מצב DB, מספר התראות ממתינות וגיל הישנה ביותר. בלי מזהים, בלי נמענים, בלי טקסט שגיאה, `no-store`.

## סודות

אין סודות בריפו. `.env*` ב־`.gitignore` חוץ מ־`.env.example` (שמות משתנים בלבד). אין `NEXT_PUBLIC_` לסודות.

## מה נשאר פתוח

- ~~גרסת Next.js 16.4.0~~ — שודרג ל־16.4.3 (ראה `docs/PRODUCTION_READINESS.md`).
- RLS: Supabase התריע על טבלה ציבורית בלי Row-Level Security (22.12.2026, שוב 29.12.2026). מיגרציית ה־RLS נמצאת ב־Preview בלבד ולא הוחלה על ייצור נכון ל־1.1.2027 — לא לטעון שזה תוקן בייצור.
- PayPlus קיים בקוד אך לא אומת ב־Sandbox או בייצור; אין חיוב אמיתי עד בדיקה מבוקרת.
- אין סריקת תלויות אוטומטית מעבר ל־CI של הפרויקט.
- אין טענת WCAG 2.2 AA מלאה — יש יסודות (תוויות, RTL, מקלדת, `prefers-reduced-motion`, הצהרת נגישות עובדתית).
