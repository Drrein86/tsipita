# ציפיתה — Audit טכני של המערכת הקיימת


> **מצב נוכחי — 1.1.2027:** המסמך הזה הוא ביקורת היסטורית של המערכת
> הישנה (26.10.2026) ונשמר כראיה; רוב הממצאים בו תוקנו מאז והאתר חי
> בייצור ב־https://www.tzipita.com. המצב העדכני, כולל GA4 שחובר
> ב־31.12.2026, Search Console שחסום בבאג של גוגל, PayPlus שלא אומת
> ו־RLS שנמצא ב־Preview בלבד, מתועד ב־`docs/UPGRADE-2027-01-01-HE.md`.
> אין במסמך הזה ציוני Lighthouse, כי לא נמדדו.


תאריך: 26.10.2026 · נסרק: המאגר המקומי `c:\dev\tsipitaweb` (commit `e8d62bc` + שינויים לא מחויבים) ובדיקה חיצונית של https://www.tzipita.com.

## 1. מיפוי המצב הקיים

| נושא | מצב שנמצא בקוד |
| --- | --- |
| Framework | Next.js 16.4.0, App Router, React 19.3, React Compiler, Turbopack |
| Node | v22.16 מקומית. אין `engines` ב־`package.json` |
| TypeScript | strict, `tsc --noEmit` עובר |
| עיצוב | Tailwind v4, `motion`, גופנים עבריים דרך `next/font/google` (6 משפחות) |
| עמודים ציבוריים | `/`, `/menu`, `/menu/[slug]` (קטגוריות ומנות SEO), `/cart`, `/checkout`, `/order/confirmed` |
| ניהול | `/admin/login` + `(panel)`: סקירה, הזמנות, תפריט, אפשרויות, ארוחות, מבצעים, ביקורות, הגדרות, התראות |
| Server Actions | `src/app/actions/orders.ts` (`submitOrder`), `src/app/actions/admin.ts` (כל פעולות הניהול) |
| Route Handlers | אין. אין Webhooks ואין API ציבורי |
| Proxy | `src/proxy.ts` — מחזיר 404 ל־slug לא ידוע תחת `/menu` לפי רשימה קשיחה |
| מקור נתוני תפריט | `src/lib/store.ts` → קובץ `.data/db.json` (seed מ־`src/lib/seed.ts`) |
| הזמנות | `store.ts` → JSON, או PostgreSQL כאשר `DATABASE_URL` מוגדר (`order-persist.ts`) |
| הגדרות התראות | `notification-settings.ts` → JSON או PostgreSQL, עם מספר WhatsApp קשיח בקוד |
| Prisma | 6.19, סכימה חלקית (Order, NotificationSetting), מיגרציה אחת לא מחויבת ב־Git |
| תשלום | אין. תשלום בעת קבלה בלבד |
| דוא"ל | Resend דרך `fetch` (`order-mail.ts`), נשלח בתוך בקשת ההזמנה |
| WhatsApp | Meta Cloud API דרך `fetch` (`order-whatsapp.ts`), נשלח בתוך בקשת ההזמנה |
| בדיקות | `verify-logic.mts` (לוגיקה), סקריפטים מבוססי `playwright` (ספרייה, לא Test Runner) מול שרת חי |
| CI | אין `.github/workflows` |
| Vercel | אין `vercel.json`, הפרויקט לא מקושר מקומית (`.vercel` חסר). פונקציות רצות ב־`iad1` (ארה"ב) לפי כותרות התגובה |
| SEO | `sitemap.ts`, `robots.ts`, JSON-LD `Restaurant` + `Menu`, Metadata לכל עמוד |
| Headers | רק HSTS (ברירת מחדל של Vercel). אין CSP, X-Content-Type-Options, Referrer-Policy, Frame protection |
| ניטור | `console.error` בלבד. אין `instrumentation.ts`, אין Analytics |

## 2. ממצאים לפי חומרה

### קריטי (חוסם קבלת הזמנות אמיתיות)

| # | ממצא | סיכון עסקי | קבצים | פתרון |
| --- | --- | --- | --- | --- |
| C1 | **מקור האמת הוא קובץ JSON מקומי.** על Vercel מערכת הקבצים לקריאה בלבד/זמנית: כתיבות מהניהול נכשלות או נעלמות, והזמנות ללא `DATABASE_URL` לא נשמרות | אובדן הזמנות, עריכות תפריט שלא מחזיקות | `src/lib/store.ts`, `src/lib/notification-settings.ts` | מעבר מלא ל־PostgreSQL עם Prisma, מחיקת שכבת ה־JSON |
| C2 | **אזור הניהול בייצור מושבת** — `/admin/login` מציג "יש להגדיר ADMIN_PASSWORD ו-ADMIN_SESSION_SECRET" | אין דרך לנהל הזמנות | `src/app/admin/(auth)/login/page.tsx`, `src/lib/auth.ts` | מעבר למשתמשי ניהול ב־DB, Bootstrap מאובטח, הודעת הגדרה מדויקת |
| C3 | **שליחת התראות בתוך בקשת ההזמנה** בלי Outbox. כשל או Timeout של ספק → אין ניסיון חוזר; על Serverless אין ערובה להמשך אחרי התגובה | הזמנה שהמסעדה לא שומעת עליה | `src/app/actions/orders.ts`, `order-mail.ts`, `order-whatsapp.ts` | Transactional Outbox ב־DB + Cron + ניסיונות חוזרים + שליחה חוזרת מהניהול |
| C4 | **מספר הזמנה נוצר ע"י `max+1`** בתוך טרנזקציה בבידוד Read Committed — שתי הזמנות מקבילות יקבלו אותו מספר ואחת תיכשל על Unique | הזמנה נדחית בעומס | `src/lib/order-persist.ts` | Sequence של PostgreSQL |
| C5 | **Rate limiting בזיכרון התהליך** — לא משותף בין מופעי Serverless | ספאם הזמנות / ניחוש סיסמה | `src/lib/order-rate-limit.ts`, `loginAction` | מונה אטומי ב־PostgreSQL |

### גבוה

| # | ממצא | סיכון | קבצים | פתרון |
| --- | --- | --- | --- | --- |
| H1 | סוד ניהול יחיד ומשותף, אין משתמשים, אין הרשאות, אין ביטול Session בשרת (Logout מוחק עוגייה בלבד, הטוקן תקף עד תפוגה) | אין אחריותיות, אין ביטול גישה | `src/lib/auth.ts` | `AdminUser` + `AdminSession` עם Hash (scrypt), תפקידים, ביטול בשרת |
| H2 | אין Audit Log לשינויי מחירים/סטטוסים | אין תחקור | — | טבלת `AuditLog` + היסטוריית סטטוס |
| H3 | סטטוס הזמנה יחיד, ללא הפרדה לתשלום, וללא בקרת מעברים (אפשר לקפוץ מ"הושלמה" ל"חדשה") | טעויות תפעול | `actions/admin.ts`, `types.ts` | Enum נפרדים + מכונת מצבים |
| H4 | שעות פעילות אינן נאכפות בשרת; כל השעות `null` | הזמנות כשהמסעדה סגורה | `actions/orders.ts`, `seed.ts` | אכיפה בשרת לפי `Asia/Jerusalem` + ימים מיוחדים |
| H5 | אין כותרות אבטחה (CSP, nosniff, Referrer-Policy, frame-ancestors) | Clickjacking, XSS מוגבר | `next.config.ts` | `headers()` |
| H6 | כתובות SEO של מנות קשיחות בקוד (`seo-routes.ts`) — מנה חדשה מהניהול לא מקבלת עמוד; `proxy.ts` מחזיר לה 404 | שכפול מקור אמת | `seo-routes.ts`, `proxy.ts`, `sitemap.ts` | `slug` מה־DB, הסרת הרשימה הקשיחה |
| H7 | אין סליקה; טקסט הקופה מבטיח "סליקה תתווסף" | — | `checkout-form.tsx` | שכבת תשלום עם ספק ישראלי, מושבתת עד הגדרה |
| H8 | עמוד אישור ההזמנה נשען על `sessionStorage` בלבד; אין עמוד סטטוס אמין | הלקוח לא יודע מה קרה | `last-order.ts`, `order-confirmation.tsx` | עמוד הזמנה לפי טוקן אקראי בלתי ניתן לניחוש |
| H9 | חישובי כסף ב־float (`subtotal - discount` וכו') | סטיות אגורות | `pricing.ts` | חישוב באגורות שלמות |

### בינוני

| # | ממצא | פתרון |
| --- | --- | --- |
| M1 | אין CI | GitHub Actions עם Postgres |
| M2 | בדיקות ה־E2E הן סקריפטים שכותבים ל־`.data/db.json` | Playwright Test על DB מבודד |
| M3 | אין מדיניות פרטיות/נגישות/תנאים | עמודים ייעודיים |
| M4 | אין ניטור/לוג מובנה | `instrumentation.ts` + logger מובנה + מסך תקלות בניהול |
| M5 | העלאת תמונות לא קיימת (שדה URL בלבד) | העלאה ל־Vercel Blob כשהטוקן מוגדר |
| M6 | אזור הפונקציות ב־Vercel הוא `iad1` | `regions: ["fra1"]` ב־`vercel.json` (קרוב לישראל ול־DB באירופה) |
| M7 | `img` במקום `next/image` ב־Hero (4 אזהרות ESLint) | נבדק — מכוון לשכבות שקופות; נשאר עם `fetchPriority` |
| M8 | 6 משפחות גופנים נטענות | צמצום כאשר לא בשימוש |
| M9 | חיפוש בתפריט לא קיים | חיפוש וסינון בצד הלקוח |

### נמוך / קיים ותקין (נשמר)

- מנוע תמחור יחיד ומשותף (`pricing.ts`) שמחשב מחדש בשרת — **תקין**, נשמר.
- Idempotency key בטופס הקופה — **תקין**, נשמר ומחוזק ב־Unique.
- ולידציית Zod בשרת לכל קלט — **תקין**, נשמר.
- שדות עסק ריקים לא מוצגים ולא נכנסים ל־JSON-LD — **תקין**, נשמר.
- הסל ב־`localStorage` עם סנכרון בין טאבים — **תקין**, נשמר.

## 3. תלויות חיצוניות

| שירות | מטרה | מצב |
| --- | --- | --- |
| PostgreSQL מנוהל (Neon דרך Vercel Marketplace מומלץ) | מקור אמת | **חסר בייצור** |
| Resend | דוא"ל טרנזקציוני | קוד קיים, מפתחות חסרים |
| Meta WhatsApp Cloud API | התראות | קוד קיים, חשבון/Template חסרים |
| ספק סליקה ישראלי (PayPlus) | תשלום מקוון | אין חשבון |
| Vercel Blob | תמונות | אופציונלי, טוקן חסר |
| Vercel Cron | עיבוד Outbox | דורש `CRON_SECRET` |

## 4. תוכנית תיקון לפי עדיפות

1. **DB** — סכימה מלאה, מיגרציה נקייה, Seed, הסרת JSON (C1, C4).
2. **הזמנות** — מכונת מצבים, תשלום נפרד, שעות פעילות, Outbox בתוך הטרנזקציה, עמוד סטטוס בטוקן (C3, H3, H4, H8, H9).
3. **ניהול** — משתמשים, Sessions ב־DB, Rate limit ב־DB, Audit, Dashboard אמיתי, ניהול הזמנות עם סינון ו־Pagination (C2, C5, H1, H2).
4. **תשלומים** — ממשק ספק + PayPlus + Webhook מאומת ואידמפוטנטי (H7).
5. **התראות** — Outbox worker, Cron, שליחה חוזרת, תבניות ללקוח ולעסק.
6. **SEO/אבטחה** — Slugs מה־DB, Headers, עמודי מדיניות (H5, H6, M3).
7. **QA** — בדיקות יחידה, אינטגרציה מול Postgres אמיתי, Playwright, CI (M1, M2).
8. **תיעוד ופריסה**.

ההתקדמות בפועל ותוצאות הבדיקות מתועדות ב־`docs/QA_REPORT.md`.
