# ציפיתה — מסד הנתונים

PostgreSQL דרך Prisma 6 (`prisma/schema.prisma`). זהו מקור האמת היחיד לכל הנתונים.

## עקרונות

- **כסף**: כל סכום הוא `Int` באגורות (`priceAgorot`, `totalAgorot`…). המרה ל־₪ רק בגבול התצוגה (`src/lib/money.ts`).
- **Snapshot להזמנה**: `Order.lines` (JSON) ו־`OrderItem`/`OrderItemOption` שומרים שם, מחיר ובחירות כפי שהיו ברגע ההזמנה. שינוי תפריט מאוחר לא משנה הזמנה קיימת.
- **מספר הזמנה** מ־`autoincrement` (Sequence) — אין התנגשות בהזמנות מקבילות. התצוגה `TS-<number>`.
- **טוקן ציבורי** (`publicToken`) אקראי וייחודי לעמוד הסטטוס; לא נגזר מהמספר או מה־id.
- **אידמפוטנטיות**: `Order.idempotencyKey` ייחודי; `PaymentEvent (provider, eventKey)` ייחודי; `NotificationOutbox.dedupeKey` ייחודי.
- **זמנים**: עמודות `DateTime` הן `timestamp(3)` ב־UTC. ב־SQL גולמי משווים דרך `utc()` (`src/lib/db/sql.ts`) כדי שאזור הזמן של ה־Session לא ישפיע.

## טבלאות

| טבלה | תפקיד |
| --- | --- |
| `Category`, `Dish`, `DishVariant` | תפריט. `Dish.slug` ייחודי לעמודי SEO, `isAvailable` למצב "אזל", `archivedAt` למחיקה רכה |
| `OptionGroup`, `OptionItem`, `DishOptionGroup` | קבוצות תוספות/הסרות ושיוכן למנות |
| `Meal`, `MealOptionGroup`, `MealDish` | שדרוג לארוחה |
| `Promotion` | מבצע אחוז הנחה עם חלון זמן |
| `Review` | ביקורות אמיתיות בלבד (מוזנות ידנית, מוסתרות כשאין) |
| `BusinessSettings` (שורה יחידה, `id=1`) | פרטי עסק, קבלת הזמנות, מינימום, איסוף/משלוח, אמצעי תשלום, הגדרות התראות |
| `OpeningHour` (לפי יום), `SpecialHours` (לפי תאריך) | שעות פעילות וחגים/סגירות |
| `DeliveryZone` | עיר, דמי משלוח, מינימום לאזור |
| `Order`, `OrderItem`, `OrderItemOption` | הזמנה, שורות, בחירות |
| `OrderEvent` | היסטוריית סטטוס/תשלום עם שחקן וסיבה |
| `Payment` | ניסיון תשלום אצל ספק (`providerPaymentId` ייחודי לספק) |
| `PaymentEvent` | הודעות Webhook מסוננות (ללא פרטי כרטיס) — מונע עיבוד כפול |
| `NotificationOutbox` | תור התראות טרנזקציוני |
| `AdminUser`, `AdminSession` | משתמשי ניהול (Hash scrypt), Sessions בשרת (נשמר רק SHA-256 של הטוקן) |
| `AuditLog` | פעולות ניהול רגישות |
| `RateLimit` | מוני חלון קבוע (הזמנות, התחברות) |

## מיגרציות

- שתי מיגרציות: `20261026011806_init` (כל הסכימה, למסד ריק) ו־`20270101010000_security_rls_payment_guard` (RLS deny-all לכל טבלאות public, שלילת הרשאות מ־anon/authenticated/PUBLIC כולל default privileges, אינדקס חלקי: לכל היותר תשלום SUCCEEDED אחד להזמנה). ה־RLS טרם הורץ על Production — רק על DB בדיקה מקומי. Rollback מתועד בסוף קובץ המיגרציה; הרשאות ל־anon/PUBLIC לא משוחזרות בכוונה.
- בייצור: `npm run db:migrate` (= `prisma migrate deploy`). **לעולם לא `prisma db push` ולא `migrate reset` על ייצור.**
- פיתוח: `npm run db:migrate:dev` ליצירת מיגרציה חדשה. כל מיגרציה נבדקת ב־CI על Postgres נקי (`prisma migrate deploy`).
- שינוי הרסני (מחיקת עמודה/טבלה) מחייב מיגרציה בשני שלבים (הוספה → העברת נתונים → הסרה בגרסה מאוחרת) ואישור מפורש.

## Seed

`npm run db:seed` (`prisma/seed.mts`) — ממלא תפריט רק כשאין אף מנה, והגדרות עסק רק כשאין שורת הגדרות (מ־`src/lib/seed.ts`). בטוח להרצה חוזרת: כשיש נתונים הוא לא נוגע בהם.

ייבוא נתונים מהגרסה הקודמת (קובץ `.data/db.json`, תפריט/הגדרות/ביקורות בלבד): `node --import tsx scripts/import-legacy-json.mts [path]` מציג מה ייכתב; רק עם `--apply` הוא כותב.

## סביבה מקומית

```bash
npm run db:local     # Postgres מוטמע על 127.0.0.1:54329, יוצר tsipita ו-tsipita_test
npm run db:migrate   # עם DATABASE_URL של tsipita
npm run db:seed
```

הבדיקות משתמשות ב־`TEST_DATABASE_URL` בלבד, ו**מסרבות לרוץ** מול מסד ששמו לא מסתיים ב־`_test` (`tests/support/guard.ts`).

## גיבוי ושחזור

- **Supabase**: שני פרויקטים נפרדים. PITR הוא תוסף בתשלום על תוכנית Pro, והשחזור למסד חדש מתואר ב־`docs/SUPABASE_SETUP.md`. התרגול עצמו לא בוצע.
- **גיבוי לוגי יזום** לפני כל מיגרציה בייצור. המשתנה כאן הוא כתובת ה־Session pooler, לא `DATABASE_URL` של זמן הריצה:
  ```bash
  pg_dump --format=custom --no-owner "$SESSION_DATABASE_URL" > tsipita-$(date +%F).dump
  ```
- **שחזור** למסד חדש (לא על המסד החי), גם הוא דרך Session pooler של היעד:
  ```bash
  pg_restore --no-owner --dbname "$RESTORE_SESSION_DATABASE_URL" tsipita-YYYY-MM-DD.dump
  ```
- לא בוצע גיבוי/שחזור מול מסד ייצור (אין מסד ייצור מוגדר בזמן הכתיבה).

## שמירת מידע אישי

הזמנות מכילות שם, טלפון, מייל וכתובת. אין מחיקה אוטומטית; מדיניות שמירה (למשל אנונימיזציה אחרי N חודשים) היא החלטה עסקית/משפטית שטרם התקבלה.
