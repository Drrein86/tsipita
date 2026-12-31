# ציפיתה — פריסה

האתר מיועד ל־Vercel (Next.js). מסד הנתונים הוא PostgreSQL מנוהל. אין שכבת קבצים לכתיבה.

## דרישות

| רכיב | הערה |
| --- | --- |
| Node.js 22 | כמו ב־CI |
| PostgreSQL | שני פרויקטי Supabase נפרדים, Production ו-Preview, באזור Frankfurt כשהוא זמין. ההקמה ב־`docs/SUPABASE_SETUP.md` |
| `DATABASE_URL` | חובה. בלי זה האתר לא שומר הזמנות |
| אזור פונקציות | `fra1` ב־`vercel.json` — קרוב לישראל ול־DB באירופה |

## משתני סביבה ב־Vercel

העתקה מ־`.env.example`. כל הערכים מוגדרים ב־Project Settings → Environment Variables, **לא** בקוד ולא ב־Git.

חובה לייצור:

- `DATABASE_URL` — ב־Vercel זו כתובת ה־Transaction pooler של פרויקט Supabase המתאים, עם `pgbouncer=true`. לא כתובת ה־Session pooler ולא המפתח service role. פירוט ב־`docs/SUPABASE_SETUP.md`.
- `NEXT_PUBLIC_SITE_URL` (למשל `https://www.tzipita.com`)
- `CRON_SECRET` (לפחות 16 תווים אקראיים) — Vercel Cron שולח `Authorization: Bearer $CRON_SECRET`

ליצירת בעלים ראשון (אחרי זה למחוק מהפרויקט):

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD` (לפחות 10 תווים, אותיות וספרות)

או ליצור משתמש מהטרמינל מול אותו `DATABASE_URL`:

```bash
npm run admin:create -- --email you@example.com --name "שם" --role OWNER
```

הסיסמה מוקלדת בהסתרה, לא בשורת הפקודה.

אופציונלי עד שיש חשבון: PayPlus, Resend, WhatsApp Cloud API. בלי אלה האתר מקבל הזמנות במזומן/בקבלה, והתראות נשארות במצב "ממתין להגדרה".

לשליחת מייל (אחרי שיש חשבון Resend ודומיין מאומת):

- `RESEND_API_KEY` — סוד. לא ב־Git ולא בקוד.
- `ORDER_FROM_EMAIL` — `ציפיתה <orders@tzipita.com>`
- `ORDER_NOTIFICATION_EMAIL` — תיבת בעל העסק בלבד. Sensitive, Production. לא `NEXT_PUBLIC_`. לא באתר הציבורי.
- `ORDER_REPLY_TO_EMAIL` — אופציונלי.

ב־Preview (לא בייצור) חובה `PRODUCTION_DATABASE_SHA256`: sha256 של מחרוזת `DATABASE_URL` של הייצור. Preview מסרב להתחבר אם הכתובת שלו זהה, או אם טביעת האצבע חסרה. לייצור אין משתנה הזה כתנאי. `ADMIN_PASSWORD` נשאר עד שהבעלים נוצר והתחבר — אחרי כן אפשר למחוק אותו; החשבון חי במסד.

**אל תגדירו בייצור:** `ALLOW_TEST_PAYMENTS`, `PAYMENT_PROVIDER=test`, `TEST_PAYMENT_SECRET`. הסימולטור חסום כש־`VERCEL_ENV=production`.

## מיגרציות

```bash
npx prisma migrate deploy
```

זה כל מה שרץ מול ייצור. **אין** `prisma db push`, **אין** `migrate reset`, **אין** `migrate dev` על מסד חי.

הפקודה קוראת את `DATABASE_URL` של החלון שבו היא רצה. ב־Supabase זה Session pooler (פורט 5432), לא כתובת ה־runtime. השלבים ב־`docs/SUPABASE_SETUP.md`.

סדר מומלץ בפריסה:

1. גיבוי / וידוא PITR אצל הספק (ראו `docs/DATABASE.md`).
2. `migrate deploy` מול `DATABASE_URL` של הייצור (או כחלק מ־build ב־Vercel אם המשתנה זמין בזמן הבנייה).
3. `next build` / קידום ה־Deployment.
4. בדיקת `/admin/login` וקבלת הזמנת ניסיון אחת בסביבת Preview.

`npm run db:seed` ממלא תפריט והגדרות **רק במסד ריק**. לא מריצים אותו על ייצור אחרי שהמנהל ערך את התפריט.

## Build מקומי / CI

```bash
npm ci
npx prisma migrate deploy   # מול TEST_DATABASE_URL ב־CI
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

`.npmrc` מגדיר `legacy-peer-deps=true` בגלל peer אופציונלי של `@vercel/analytics`. בלי זה `npm ci` נכשל.

## Cron

`vercel.json`: קריאה יומית ל־`GET /api/cron` בשעה 03:00 UTC וקריאה שבועית ל־`GET /api/cron/growth` בשני 06:00 UTC. המרווח היומי הוא מגבלת התוכנית הנוכחית ב־Vercel, לא בחירה טכנית. העיבוד המיידי של התראות נעשה גם ב־`after()` אחרי הזמנה/webhook ובכל טעינה של לוח הניהול. בתוכנית גבוהה יותר עדיף לקצר את המרווח (למשל כל 5 דקות).

## Preview מול Production

קישורי חזרה מתשלום ומיילים נבנים מ־`NEXT_PUBLIC_SITE_URL`, וב־Preview מ־`VERCEL_URL`. תשלום בדיקה ב־Preview לא קורא חזרה לייצור.

## מצב נוכחי — 1.1.2027

- האתר חי בייצור ב־https://www.tzipita.com. שדרוג 1.1.2027 (אנליטיקה/נגישות/תיעוד) נמצא ב־Preview בלבד; מיזוג ופריסה רק באישור מפורש אחרי צפייה בתצוגה המקדימה.
- GA4: תג חי מאז 29.12.2026, Data API בהרשאת Viewer חובר ואומת ב־31.12.2026. Search Console: בעלות אומתה ב־29.12.2026 והחשיפות נאספות, אבל ה־API חסום ב־403 בגלל באג של גוגל בהוספת חשבון שירות; מעקף Owner-TXT דורש אישור מפורש ולא בוצע.
- משתני Growth ב־Vercel (שמות בלבד ב־`.env.example`): `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `GA4_PROPERTY_ID`, `GSC_SITE_URL`, וזוג אחד של `GOOGLE_SERVICE_ACCOUNT_EMAIL`/`GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` או שלישיית `GOOGLE_OAUTH_*`. כולם read-only; סודות רק בשרת.
- PayPlus קיים בקוד אך לא אומת ב־Sandbox או בייצור. לא להפעיל בייצור לפני בדיקת Sandbox מבוקרת.
- מיגרציית RLS נמצאת ב־Preview בלבד ולא הוחלה על ייצור. החלה דורשת גיבוי ואישור מפורש.
- בדיקת חיות: `GET /api/health` מחזיר מצב DB וגיל התראה ממתינה ישנה ביותר, בלי PII. 503 כשה־DB לא עונה.
- אין ציוני Lighthouse מתועדים; לא לצטט ציון שלא נמדד.

## מה לא לעשות

- לא לכתוב סודות ל־Git, ללקוח (`NEXT_PUBLIC_*` חוץ מכתובת האתר) או ללוגים.
- לא להריץ מיגרציה הרסנית בלי אישור מפורש וגיבוי.
- לא להפעיל תשלום מקוון בייצור לפני שמפתחות PayPlus הוגדרו **וגם** המתג ב־`/admin/settings` הודלק.
- לא לחבר אוטומציה לא־רשמית ל־WhatsApp.
