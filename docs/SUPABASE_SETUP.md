# ציפיתה — הקמת Supabase

PostgreSQL בלבד. אין Supabase Auth, אין Storage, ואין שימוש ב־service role key. Prisma 6 (ראה package.json). מיגרציית RLS (`20270101010000_security_rls_payment_guard`) מוכנה וטרם הורצה על Production: לפני הרצה — גיבוי, בדיקת כפילויות SUCCEEDED (שאילתה בקובץ המיגרציה), ואימות בעלות טבלאות/policies קיימות. Rollback מתועד בקובץ. ל־CLI ולאפליקציה יש שדה חיבור אחד, `DATABASE_URL`.

שני פרויקטים נפרדים. לא נוצרו מכאן, ולא בוצע Deploy.

## למה שתי כתובות

| שימוש | מצב ב־Supabase | פורט | מי מתחבר |
| --- | --- | --- | --- |
| Runtime ב־Vercel | Shared pooler, transaction mode | 6543 | Prisma Client |
| מיגרציה, seed, `admin:create`, `pg_dump`, `pg_restore` | Shared pooler, session mode | 5432 | Prisma CLI ו־`psql` |

החיבור הישיר (`db.<project-ref>.supabase.co:5432`) הוא IPv6, או IPv4 רק עם תוסף IPv4 בתשלום. Vercel, וגם רשתות ביתיות רבות, הן IPv4. ה־Shared pooler הוא IPv4 בכל התוכניות. לכן מיגרציה מהמחשב לא משתמשת בחיבור הישיר אלא אם וידאת IPv6 או שהופעל תוסף ה־IPv4.

אל תבנה את שם המארח בעצמך. ב־Dashboard לוחצים Connect ומעתיקים את ה־URI. האינדקס (`aws-0` או אחר) והאזור המדויק מופיעים שם.

## פרמטרים במחרוזת

Prisma 6 שולח prepared statements. ה־Transaction pooler של Supabase (Supavisor, פורט 6543) לא תומך בהם. התיעוד של Prisma 6 ל־Supabase ושל Supabase ל־Prisma אומרים להוסיף `pgbouncer=true` לכתובת הזו בלבד. זה מכבה prepared statements ב־Prisma Client.

לא מוסיפים `pgbouncer=true` ל־Session pooler ולחיבור הישיר. Prisma ממליץ לא להוסיף את הדגל ל־PgBouncer 1.21 ומעלה; זה ה־dedicated pooler, לא מצב ה־transaction של Supavisor. לא מוסיפים `connection_limit` ולא `workaround=supabase-pooler.vercel`: הם לא נדרשים ל־Prisma 6.19.3 מול הכתובת הזו.

אם במחרוזת שהועתקה כבר יש סימן שאלה, מוסיפים `&pgbouncer=true`. אם אין, מוסיפים `?pgbouncer=true`.

## אזור

בשני הפרויקטים בוחרים Central EU (Frankfurt), האזור `eu-central-1`, אם הוא מופיע במסך היצירה. אם הוא לא מופיע, עוצרים ולא בוחרים אזור אחר בלי החלטה. אזור הפונקציות ב־Vercel נשאר `fra1`.

## הקמת Production

1. ב־Supabase יוצרים פרויקט חדש. שם ברור, למשל `tsipita-production`.
2. אזור: Central EU (Frankfurt), אם זמין.
3. בוחרים סיסמת מסד ושומרים אותה במנהל סיסמאות. לא בקוד, לא ב־Git, לא ב־`NEXT_PUBLIC_*`.
4. לא מפעילים Auth או Storage לשימוש האתר. האפליקציה לא קוראת להם.
5. Connect → Transaction pooler. מעתיקים את ה־URI, מחליפים את מציין הסיסמה, ומוסיפים `pgbouncer=true`. זו כתובת ה־runtime.
6. Connect → Session pooler. מעתיקים URI נפרד, פורט 5432, בלי `pgbouncer=true`. זו כתובת התחזוקה. שומרים אותה רק במנהל הסיסמאות.

## הקמת Preview

חוזרים על אותם צעדים בפרויקט שני, למשל `tsipita-preview`, באותו אזור. סיסמה אחרת. ה־project ref שונה, ולכן גם שם המשתמש `postgres.<project-ref>` שונה.

אין להעתיק לפרויקט הזה את כתובת הייצור.

## משתני סביבה ב־Vercel

סביבת Production:

| משתנה | ערך |
| --- | --- |
| `DATABASE_URL` | Transaction pooler של **הייצור**, עם `pgbouncer=true` |
| `NEXT_PUBLIC_SITE_URL` | כתובת ה־HTTPS הציבורית |
| `CRON_SECRET` | סוד אקראי של לפחות 16 תווים, עדיף 32 בתים |
| `ADMIN_EMAIL` | זמני, עד כניסת הבעלים |
| `ADMIN_PASSWORD` | זמני, עד כניסת הבעלים |
| `ORDER_FROM_EMAIL` | `ציפיתה <orders@tzipita.com>` — שולח ציבורי, אחרי שדומיין מאומת ב־Resend |
| `ORDER_NOTIFICATION_EMAIL` | תיבת בעל העסק להתראות הזמנה. Sensitive. לא ב־Git |
| `RESEND_API_KEY` | סוד Resend. בלי זה המייל נשאר «ממתין להגדרה» |

סביבת Preview:

| משתנה | ערך |
| --- | --- |
| `DATABASE_URL` | Transaction pooler של **ה־Preview**, עם `pgbouncer=true` |
| `PRODUCTION_DATABASE_SHA256` | sha256 של מחרוזת `DATABASE_URL` של הייצור, בדיוק כפי שהיא ב־Vercel, כולל `pgbouncer=true` |

`NEXT_PUBLIC_SITE_URL` ב־Preview יכול להישאר ריק. קישורי תשלום ומייל נבנים שם מ־`VERCEL_URL`.

לא מגדירים ב־Vercel: service role key, כתובת Session pooler בתור `DATABASE_URL`, `ALLOW_TEST_PAYMENTS`, `PAYMENT_PROVIDER=test`, `TEST_PAYMENT_SECRET`.

טביעת האצבע, בלי להדפיס את הכתובת:

```bash
node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "postgresql://..."
```

הארגומנט הוא כתובת ה־runtime של הייצור. לא כתובת ה־Session pooler. אם שתי הסביבות מקבלות אותה מחרוזת, `getPrisma()` זורק ולא מתחבר. זה נבדק ב־`tests/unit/preview-db.test.ts`. שני פרויקטים נפרדים לא מספיקים אם מדביקים בטעות את כתובת הייצור ל־Preview.

## מיגרציה

`npm run db:migrate` הוא `prisma migrate deploy`. הוא קורא את `DATABASE_URL` מהסביבה של הפקודה, כי אין `directUrl` בסכמה.

מהמחשב, ורק לחלון הפקודה הזה, מצביעים על Session pooler של היעד:

```bash
# PowerShell. לא לשמור את הערך בקובץ.
$env:DATABASE_URL = "<session pooler URI, port 5432, no pgbouncer>"
npx prisma migrate deploy
```

קודם על Preview. על הייצור רק אחרי גיבוי. אין `db push` ואין `migrate reset`.

אחר כך, פעם אחת, על מסד ריק, עם אותה כתובת session בחלון:

```bash
npm run db:seed
```

ה־seed בודק אם כבר יש מנות או שורת הגדרות. אם יש, הוא לא כותב אותן מחדש ולא מוחק הזמנות. הרצה שנייה אחרי שהתפריט נערך לא משנה את מה שנשמר.

`npm run admin:create` רץ גם הוא מול כתובת ה־session של היעד, לא מול ה־Transaction pooler.

## גיבוי ו־PITR

בתוכנית Pro ומעלה יש גיבוי יומי (7 ימים ב־Pro). PITR הוא תוסף נפרד בתשלום, דורש גם compute של Small לפחות, ומחליף את הגיבוי היומי. חלון השמירה (7, 14 או 28 יום) נבחר במסך Database → Backups. זה לא הופעל מכאן.

לפני המיגרציה הראשונה בייצור שומרים גם עותק לוגי. `pg_dump` רץ מול Session pooler, לא מול פורט 6543:

```bash
pg_dump --format=custom --no-owner "$SESSION_DATABASE_URL" > tsipita-YYYY-MM-DD.dump
```

`$SESSION_DATABASE_URL` הוא שם לחלון הפקודה בלבד. הוא לא משתנה של האפליקציה.

## שחזור למסד חדש

שחזור אל תוך המסד החי לא מתועד כאן כצעד. שתי דרכים, ושתיהן לא הורצו:

1. בתוכנית בתשלום עם גיבוי פיזי: Database → Backups → Restore to a New Project. נבחר גיבוי, או נקודת זמן אם PITR פעיל. Supabase יוצר פרויקט חדש באותו אזור. הפרויקט החדש עולה כסף. אחרי הרסטור מעדכנים את `DATABASE_URL` של היעד לכתובות החדשות, ורק אחרי בדיקה.
2. עותק לוגי, אל פרויקט ריק שכבר יצרת:

```bash
pg_restore --no-owner --dbname "$RESTORE_SESSION_DATABASE_URL" tsipita-YYYY-MM-DD.dump
```

גם כאן הכתובת היא Session pooler של המסד החדש.

## בדיקה שהזמנות נשמרות

אחרי מיגרציה ו־seed על היעד, ובלי להדפיס כתובות:

1. פותחים את האתר של אותה סביבה ומזמינים איסוף במזומן.
2. רושמים את מספר ההזמנה.
3. מרעננים את עמוד הסטטוס ואת `/admin/orders`. אותו מספר מופיע.
4. מפעילים מחדש את הדפדפן ופותחים שוב את עמוד הסטטוס. ההזמנה עדיין שם.
5. מוודאים שההזמנה הזו לא מופיעה בלוח של הסביבה השנייה.

אם השמירה נכשלת, המסך לא מציג מספר הזמנה. כשל חיבור מחזיר `server_error` והטרנזקציה לא משאירה הזמנה חלקית.
