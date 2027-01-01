# ציפיתה — אתר הזמנות

אתר למסעדת ציפיתה בדימונה: תפריט, סל, הזמנה, תשלום (כשיוגדר), ניהול והתראות. הסיסמה: «לטעם שלא ציפיתה».

Next.js 16 · React 19 · TypeScript · PostgreSQL (Prisma) · Tailwind CSS v4

מקור האמת היחיד הוא PostgreSQL. אין אחסון JSON.

## הפעלה מקומית

```bash
npm install
npm run db:local          # Postgres מוטמע על 127.0.0.1:54329
cp .env.example .env.local
# DATABASE_URL=postgresql://tsipita:tsipita@127.0.0.1:54329/tsipita
npm run db:migrate
npm run db:seed
npm run admin:create -- --email you@example.com --name "שם" --role OWNER
npm run dev
```

האתר: http://localhost:3000 · ניהול: http://localhost:3000/admin

פירוט משתנים: `.env.example`. סודות לא נכנסים ל־Git.

למייל מקומי: `ORDER_FROM_EMAIL="ציפיתה <orders@tzipita.com>"`, `ORDER_NOTIFICATION_EMAIL` בתיבה הפרטית של בעל העסק (רק ב־`.env.local`), ו־`RESEND_API_KEY` מחשבון Resend. בלי המפתח ההזמנה נשמרת וההתראה נשארת בתור.

## בדיקות

```bash
npm run typecheck
npm run lint
npm test                  # יחידה + אינטגרציה מול tsipita_test
npm run test:e2e          # Playwright, סימולטור תשלום, בלי הודעות אמיתיות
```

הבדיקות מסרבות לרוץ מול מסד ששמו לא מסתיים ב־`_test`.

## מה עובד ומה דורש חשבון חיצוני

- **תפריט והזמנה** — תמחור בשרת באגורות, שעות לפי שעון ישראל, עמוד סטטוס בטוקן.
- **ניהול** — משתמשים (scrypt), סשנים בשרת, הזמנות, תפריט, הגדרות, יומן.
- **תשלום מקוון** — ממשק PayPlus קיים בקוד אך לא אומת ב־Sandbox או בייצור; כבוי עד מפתחות, בדיקה מבוקרת ומתג בהגדרות. אין איסוף פרטי כרטיס.
- **מדידה וקידום אורגני (REIN Growth)** — תג GA4 חי מ־29.12.2026, GA4 Data API בהרשאת Viewer חובר ואומת ב־31.12.2026 בדשבורד `/admin/growth`. Search Console אומת ואוסף חשיפות מ־29.12.2026, אבל ה־API חסום ב־403 בגלל באג של גוגל; הדשבורד מציג את השגיאה בלי מספרים מומצאים.
- **בדיקת חיות** — `GET /api/health`: מצב DB וגיל התראה ממתינה, בלי פרטי לקוחות.
- **התראות** — תור במסד עם ניסיונות חוזרים. בלי Resend/WhatsApp Cloud API מוצג «ממתין להגדרה». מספר העסק שהוגדר: 0508882403.
- **פרטי עסק, ביקורות, תמונות** — שדות ריקים לא מוצגים. ביקורות רק אם הוזנו אמיתיות. תמונות המנות ב־`public/images` הן זמניות.

תיעוד: `docs/ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, `SECURITY.md`, `PAYMENTS.md`, `NOTIFICATIONS.md`, `QA_REPORT.md`, `ORGANIC-GROWTH-HE.md`, `UPGRADE-2027-01-01-HE.md` (מצב נוכחי 1.1.2027: מה תוקן, מה פתוח, מה BLOCKED).
