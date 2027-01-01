# ציפיתה — מוכנות לייצור


> **מצב נוכחי — 1.1.2027:** הסעיפים למטה הם ביקורת המוכנות של
> 26.10.2026, לפני שהיה ייצור. מאז האתר עלה לאוויר וחי ב־
> https://www.tzipita.com עם הזמנות וניהול, כך שה־«CONDITIONAL GO»
> והטענות «אין מסד ייצור / לא בוצע Deploy» היסטוריות ולא מתארות את
> היום. מה שעדיין פתוח באמת: PayPlus קיים בקוד אך לא אומת ב־Sandbox
> או בייצור; מיגרציית RLS נמצאת ב־Preview בלבד ולא הוחלה על ייצור;
> Search Console API חסום בבאג של גוגל (GA4 Viewer כן חובר ואומת
> ב־31.12.2026); Cron יומי בגלל מגבלת התוכנית. פירוט:
> `docs/UPGRADE-2027-01-01-HE.md`. שדרוג 1.1.2027 נמצא ב־Preview בלבד
> ולא עלה לייצור.


ביקורת לפני העלאה לאתר החי, עודכנה ב־26 באוקטובר 2026 אחרי סגירת חולשות התלויות.

לא בוצע Deploy לייצור, לא בוצע חיבור למסד ייצור, לא בוצע חיוב, ולא נשלחה הודעה ללקוח. תשלומי הבדיקה רצו מול הסימולטור המקומי (`PAYMENT_PROVIDER=test`). התראות רצו בלי מפתחות Resend ו־WhatsApp.

`ADMIN_PASSWORD` נשאר. אין חשבון בעלים מאומת על מסד ייצור, כי אין מסד ייצור.

## החלטה: CONDITIONAL GO

הקוד והתלויות עברו את `npm audit` בלי חולשות, וכל שערי הבדיקה המקומיים ירוקים. זו לא החלטת `GO`. ב־27 באוקטובר 2026 לא הוקם מסד ייצור, לא הורץ שחזור, לא בוצעה התחברות בעלים בייצור, ולא בוצע Deploy. `GO` מותר רק אחרי שכל התיבות בסעיף «רשימת GO/NO-GO» מסומנות בפועל.

## סיכום

| # | נושא | תוצאה |
| --- | --- | --- |
| 1 | גרסת Next.js מול אזהרות האבטחה | **PASS** |
| 2 | תלויות: חולשות קריטיות וגבוהות | **PASS** |
| 3 | אחסון מקומי מול PostgreSQL | **PASS** |
| 4 | יצירת משתמש הבעלים | **PASS** |
| 5 | אימות, סשנים, הרשאות, Rate Limit, CSP, Webhooks | **PASS** |
| 6 | מיגרציות, אילוצים, אינדקסים, כשל DB | **PASS** |
| 7 | בידוד מסד Preview | **PASS** |
| 8 | TypeScript, ESLint, בדיקות, Build | **PASS** |
| 9 | E2E: הזמנה, סטטוס, ביטול, כפילויות, שעות, הרשאות | **PASS** |
| 10 | סודות ו־`NEXT_PUBLIC_*` ואינטגרציות כבויות | **PASS** |
| 11 | המסמך הזה | **PASS** |

שחזור מגיבוי של מסד ייצור לא הורץ. אין מסד ייצור. הפעולה נשארת לפני העלייה, והיא לא מפילה את סעיף 6 כי נתיב כשל הכתיבה והמיגרציה נבדקו מול `tsipita_test`.

## 1. Next.js — PASS

לפני השדרוג הפרויקט היה על `next@16.4.0`. הגרסה הזו בטווח הפגיע של שלוש האזהרות מ־14 באוקטובר 2026 ([הודעת Next.js](https://nextjs.org/blog/nextjs-security-update-october-14-2026)):

| אזהרה | חומרה | טווח | תיקון מינימלי |
| --- | --- | --- | --- |
| [GHSA-673q-mjm6-r5xr](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr) — RCE ב־`use cache` שמחזיר typed arrays | קריטית | `>=16.0.0 <=16.4.0` | 16.4.1 |
| [GHSA-2464-fhr4-w9xw](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw) / CVE-2026-96889 — RCE באופטימיזציית תמונה כשמשתמשים ב־SVG | קריטית | `>16.0.0 <=16.4.0` | 16.4.1, ו־`sharp` ≥ 0.35.5 |
| [GHSA-p3m5-59mp-jv5r](https://github.com/vercel/next.js/security/advisories/GHSA-p3m5-59mp-jv5r) — DoS ב־App Router דרך Server Actions | גבוהה | עד 16.4.0 | 16.4.1 |

`npm view next version` ביום הביקורת החזיר `16.4.3`. זו גם הגרסה האחרונה בקו 16 (`next@16` מסתיים ב־16.4.3). אין קפיצת major.

הותקן בדיוק:

- `next@16.4.3`
- `eslint-config-next@16.4.3`

`node_modules/next/package.json` מדווח `16.4.3`. `package-lock.json` נועל את `sharp@0.35.5` (מעקף ה־SVG באזהרה). `npm audit` אחרי השדרוג לא מונה את `next`.

`npx next build` הסתיים ב־`BUILD:0` על Next.js 16.4.3. אזהרה אחת: אין fallback לפונט Gveret Levin. הבנייה לא נעצרה.

## 2. תלויות — PASS

`npm audit --json` לפני התיקון: 2 קריטיות, 3 גבוהות, 1 בינונית. `npm audit fix --force` לא הורץ. אחרי `npm ci`: **0 חולשות**.

אף אחת מהחבילות האלה אינה תלות של שרת הבקשות. `@prisma/client@6.19.3` הוא תלות הייצור, והוא לא הופיע בדוח.

### לפני התיקון

| חבילה מותקנת | GHSA / CVE | נתיב | ישירה? | איפה רצה | תיקון מינימלי |
| --- | --- | --- | --- | --- | --- |
| `vitest@3.2.7` | [GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), ודרך `tinypool` | `devDependencies` | ישירה, dev | בדיקות בלבד | מחוץ לטווח `0.0.95–4.1.10`. npm הציע `5.0.5` |
| `tinypool@1.1.1` | [GHSA-5gmw-xhrv-c9v3](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3) (`<=2.1.0`), [GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) (`<2.1.2`). אין CVE בדוח | `vitest@3.2.7` → `tinypool@^1.1.1` | עקיפה, dev | בדיקות בלבד | `>=2.1.2`, או הסרה מהעץ |
| `@vitest/mocker@3.2.7` | [GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) (`<4.1.11`), [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) (`<4.1.12`) | `vitest` → `@vitest/mocker@3.2.7` | עקיפה, dev | בדיקות בלבד | `@vitest/mocker@4.1.12` |
| `deepmerge-ts@7.1.5` | [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) / CVE-2026-40345 (`<8.0.0`) | `prisma@6.19.3` → `@prisma/config@6.19.3` → `deepmerge-ts@7.1.5` | עקיפה, dev | CLI של Prisma בלבד | `deepmerge-ts@8.0.0` |
| `@prisma/config@6.19.3` | אותה אזהרה, דרך `deepmerge-ts` | תלות של `prisma` | עקיפה, dev | CLI | npm הציע Prisma `7.10.1` |
| `prisma@6.19.3` | אותה אזהרה, דרך `@prisma/config` | `devDependencies` | ישירה, dev | CLI, לא לקוח הריצה | npm הציע Prisma `7.10.1` |

### מה הותקן

`vitest@4.1.12` (נעול בלי `^`). זו גרסת ה־V4 האחרונה, והמינימום שמכיל `@vitest/mocker@4.1.12`. Vitest 4 הסיר את `tinypool` לגמרי ([מדריך המיגרציה](https://v4.vitest.dev/guide/migration)). `node_modules/tinypool` לא קיים אחרי `npm ci`. Vitest 5 לא הותקן: 4.1.12 כבר מחוץ לטווח האזהרות, וה־API של הפרויקט תואם אחרי שינוי אחד בקונפיגורציה.

`poolOptions.singleFork` הוסר ב־Vitest 4. ב־`vitest.config.mts` זה הוחלף ב־`pool: "forks"`, `maxWorkers: 1`, `isolate: false` — אותה התנהגות: קובץ אינטגרציה אחד בכל פעם, בלי איפוס מודולים בין קבצים, כי כולם חולקים מסד בדיקות אחד.

`deepmerge-ts` ננעל ל־`8.0.2` דרך `overrides` ב־`package.json`. Prisma 6.19.3 מצמיד `7.1.5`. Prisma 7.0.0 עדיין על `7.1.5`; רק `7.10.1` עובר ל־`8.0.2`. שדרוג ל־Prisma 7 דורש generator חדש, נתיב ייבוא אחר, `"type": "module"`, ו־`DATABASE_URL` מחוץ לסכמה. זה לא תואם לפרויקט כמו שהוא. ב־CLI הקריאה היא `merger: deepmerge` על אובייקטי קונפיגורציה, והפונקציה `deepmerge()` נשארה ב־8. שינויי ה־major של הספרייה הם מיזוג `Map`, שמות טיפוסים, ו־`deepmergeInto`. הם לא הנתיב הזה.

ההוכחה שהגרסה המתוקנת באמת מותקנת: `tests/unit/patched-deps.test.ts`. אינטגרציה הריצה `prisma migrate deploy` מול `tsipita_test` אחרי ה־override, ו־`npm ci` הריץ `prisma generate` ל־Client 6.19.3. לא נוסף קובץ מיגרציה ולא שונתה הסכמה בתיקון הזה.

אזהרת Vite על טעינת `vitest.config.mts` ב־loader העתידי נשארה. הוספת סיומת `.ts` לייבוא שוברת את בדיקת הטיפוסים של `next build` (`TS5097`). לכן הייבוא נשאר בלי סיומת.

### אחרי התיקון

| חבילה | גרסה סופית | אזהרות שנסגרו |
| --- | --- | --- |
| `vitest` | 4.1.12 | GHSA-82fw-gwwq-j7x9 |
| `@vitest/mocker` | 4.1.12 | GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8 |
| `tinypool` | לא מותקן | GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr |
| `deepmerge-ts` | 8.0.2 | GHSA-ggr8-5vv4-36mx, CVE-2026-40345 |
| `prisma` / `@prisma/config` | 6.19.3, בלי `deepmerge-ts` פגיע | אותה אזהרה, דרך ה־override |
| `@prisma/client` | 6.19.3 | לא היה בדוח |

## 3. אחסון — PASS

אין כתיבה ל־`db.json` או לתיקיית `.data` תחת `src`. `.data` ב־`.gitignore`. תפריט, הגדרות, הזמנות, משתמשים, סשנים, תשלומים ו־outbox עוברים דרך Prisma.

`localStorage` קיים רק בסל האורח (`src/components/cart/cart-store.ts`, מפתח `tsipita.cart.v2`). זה מצב דפדפן לפני שליחה. ההזמנה עצמה נשמרת ב־Postgres: בדיקות ה־E2E קוראות `db.order` אחרי קופה, ו־`tests/integration/orders.test.ts` רץ מול `tsipita_test`.

כישלון שמירה מחזיר `ok: false` / `server_error` ולא מספר הזמנה (`src/lib/orders/place-order.ts`).

## 4. משתמש בעלים — PASS

`ADMIN_PASSWORD` נקרא רק ב־`bootstrapCredentials()` ב־`src/lib/auth/session-core.ts`. החשבון נוצר רק כשטבלת המשתמשים ריקה, האימייל תואם ל־`ADMIN_EMAIL`, והסיסמה עומדת בכללים (10 תווים, אותיות וספרות). הסיסמה נשמרת כ־scrypt. אחרי שיש משתמש פעיל, המשתנה לא פותח חשבון נוסף.

`npm run admin:create` מבקש סיסמה במסוף ולא קורא את `ADMIN_PASSWORD`.

ראיות מול Postgres (`npx vitest run --project integration`, 59 עברו):

- התחברות ראשונה עם `ADMIN_EMAIL` / `ADMIN_PASSWORD` יוצרת OWNER ומחזירה `bootstrapped: true`.
- ה־hash במסד לא מכיל את הסיסמה.
- ניסיון bootstrap שני, אחרי שכבר יש משתמש, נדחה.
- E2E: סיסמה שגויה נדחית, סיסמה נכונה פותחת את לוח הבקרה, התנתקות מבטלת את הסשן בשרת.

המשתנה לא הוסר. אין אימות מול חשבון בעלים בייצור, כי לא בוצע deploy ואין `DATABASE_URL` של הייצור במכונה הזו. אחרי ההתחברות הראשונה באתר החי אפשר למחוק את `ADMIN_EMAIL` ו־`ADMIN_PASSWORD`. עד אז הם נשארים.

## 5. אימות, הרשאות, CSP, Webhooks — PASS

נבדק בזמן ריצה מול `next start` על פורט 3100 (בנייה עם `NEXT_PUBLIC_SITE_URL=http://localhost:3100`) ומול בדיקות האינטגרציה. לא הסתמכתי על קריאת הקוד בלבד.

מהרצת Playwright (`54 passed`):

- עמוד בלי משתמש מציג איך יוצרים בעלים. אורח לא נכנס לפאנל.
- סיסמה שגויה נדחית. כשלונות חוזרים נועלים גם סיסמה נכונה (rate limit).
- התנתקות מאפסת את הסשן בשרת.
- STAFF לא מגיע ל־`/admin/users` ול־`/admin/settings` (`denied=1`) וכן מגיע להזמנות.
- עוגיית סשן: HttpOnly, SameSite=Strict, Secure, צמודה ל־host. עוגייה מזויפת לא פותחת כלום.
- Server Action מאתר אחר נדחה (`Invalid Server Actions request` בלוג השרת, הבדיקה עברה).
- דפי HTML שולחים CSP עם nonce ואת כותרות ההגנה.
- אזור פרטי לא נשמר במטמון ולא מאונדקס.
- Webhook: חתימה שגויה לא משנה כלום. אירוע חוזר מיושם פעם אחת. סכום לא תואם לא מסמן את ההזמנה כשולמה (בלוג: `payment.amount_mismatch`, צפוי 1800, התקבל 100).
- הסימולטור לא מפנה לאתר אחר.
- `/api/cron` בלי `CRON_SECRET` נדחה, ואיתו עובד.
- קלט אורח מוצג כטקסט. עמוד סטטוס לא חושף הזמנה אחרת לפי מספר.

אינטגרציה additionally: rate limit של 5 הזמנות לטלפון בחלון, ואז הסיקסית `rate_limited`.

## 6. Prisma — PASS

מיגרציה אחת: `prisma/migrations/20261026011806_init`. אין בה `DROP`. `tests/support/db-setup.ts` מריץ `prisma migrate deploy` ואז seed על `tsipita_test` לפני האינטגרציה. הריצה הזו עברה (59 בדיקות).

אינדקסים ייחודיים שרלוונטיים להזמנות ולאבטחה: מספר הזמנה, `publicToken`, `idempotencyKey`, תשלום `(provider, providerPaymentId)`, אירוע תשלום `(provider, eventKey)`, `dedupeKey` ב־outbox, אימייל מנהל, `tokenHash` של סשן. אינדקסים נוספים על סטטוס, תאריך, טלפון ותור ההתראות.

אילוצי CHECK על סכומים לא־שליליים, כתובת במשלוח, טווחי אפשרויות, והגדרות עסק כשורה יחידה (`id = 1`). מחיקת הזמנה מוחקת שורות ו־events; תשלום הוא `ON DELETE RESTRICT`.

כשל DB: בדיקת האינטגרציה `reports a database failure honestly and leaves nothing half-saved` דוחה את `$transaction` עם `connection lost`. התוצאה `server_error`, ו־`order` ו־`notificationOutbox` נשארים 0.

שחזור מגיבוי ייצור: **לא בוצע.** אין מסד ייצור. הנוהל כתוב ב־`docs/DATABASE.md` (PITR אצל הספק, `pg_dump` לפני מיגרציה, `pg_restore` למסד חדש). יש לתרגל אותו אחרי שיש Neon, לפני המיגרציה הראשונה על המסד החי.

בדיקות מסרבות לרוץ על מסד ששמו לא מסתיים ב־`_test` (`tests/support/guard.ts`).

## 7. Preview — PASS

`getPrisma()` קורא ל־`previewDatabaseProblem()`. כש־`VERCEL_ENV=preview`:

- בלי `DATABASE_URL` — סירוב.
- בלי `PRODUCTION_DATABASE_SHA256` תקין (64 תווי hex) — סירוב.
- אם sha256 של `DATABASE_URL` זהה לטביעת האצבע — סירוב. מחרוזת הייצור עצמה לא נשמרת בקוד.
- כתובת אחרת — חיבור מותר.
- `production` ו־`development` לא נחסמים על ידי הבדיקה הזו.

ארבע הבדיקות ב־`tests/unit/preview-db.test.ts` עברו בתוך 105 בדיקות היחידה.

פרויקט Vercel לא מקושר מהריפו (אין `.vercel`), ולא בוצע deploy. לכן לא נצפה ערך אמיתי בלוח של Vercel. לפני Preview הראשון: `DATABASE_URL` של מסד נפרד, ו־`PRODUCTION_DATABASE_SHA256` = sha256 של כתובת הייצור. בלי טביעת האצבע Preview לא עולה, וזה המצב הבטוח.

## 8. שערים — PASS

הורץ ב־26 באוקטובר 2026 מהשורש `c:\dev\tsipitaweb`:

| פקודה | תוצאה |
| --- | --- |
| `npm ci` | 458 חבילות, Prisma Client 6.19.3, `found 0 vulnerabilities` |
| `npm audit` | 0 קריטיות, 0 גבוהות, 0 בינוניות |
| `npx tsc --noEmit` | `TSC:0` |
| `npx eslint .` | `ESLINT:0`, 0 שגיאות, 7 אזהרות |
| `npx vitest run --project unit` | Vitest 4.1.12, 9 קבצים, 108 בדיקות, `UNIT:0` |
| `npx vitest run --project integration` | 4 קבצים, 59 בדיקות, `INTEGRATION:0` |
| `npx playwright test` | `54 passed` (4.2 דקות). מספר התרחישים לא השתנה |
| `npx next build` | `BUILD:0`, Next.js 16.4.3, TypeScript בבילד 6.0 שנ׳ |

אזהרות ESLint (לא חוסמות): `_special` לא בשימוש ב־`prisma/seed.mts` וב־`scripts/import-legacy-json.mts`, ארבעה `<img>` ב־`src/components/hero/hero.tsx`, `_omit` ב־`tests/unit/validation.test.ts`. לא שונה עיצוב כדי להחליף את תמונות ה־hero.

הערת הרצה: בנייה עם `E2E_SKIP_BUILD` מול `.next` ישן שה־`NEXT_PUBLIC_SITE_URL` שלו היה `localhost:3000` שלחה את סימולטור התשלום לשרת הלא נכון. הריצה התקינה בנתה עם `http://localhost:3100` (הערך מופיע בבאנדל של ה־SSR). הריצה הירוקה של 54 השתמשה בבאנדל הזה.

## 9. E2E של ההזמנה — PASS

כולן בתוך 54 שעברו, אחרי תיקון מירוץ בבדיקה (לא במוצר): הכפתור «מוכנה» והתווית «מוכנה» זהים, והבדיקה המשיכה לפני שהלוח התרענן. עכשיו היא מחכה שהכפתור ייעלם. הבדיקה «a new order moves through the kitchen and the guest sees it» עברה ב־10.4 שנ׳.

| דרישה | בדיקה |
| --- | --- |
| איסוף במזומן, שמירה, מספר הזמנה, מחיר מהשרת | `a cash pickup order is stored, priced by the server and shown with its number` |
| כפילות (לחיצה כפולה = הזמנה אחת) | `double-clicking send creates exactly one order` |
| שינוי סטטוס עד «ההזמנה מוכנה» אצל האורח, אירועים CONFIRMED / PREPARING / READY | `a new order moves through the kitchen and the guest sees it` |
| ביטול עם סיבה | `cancelling requires a reason and records it` |
| שעות / סגירה | `when ordering is paused…`, `a closed day from the opening hours stops orders`, `pausing orders in settings closes checkout and is audited` |
| הרשאות | `staff cannot reach owner screens`, `the panel is closed to visitors who are not signed in` |

בנוסף עברו: תשלום שאושר / נדחה / בוטל בסימולטור, מינימום הזמנה, מנה שאזלה, ועדכון סטטוס בלי רענון.

## 10. סודות ואינטגרציות — PASS

`git ls-files` מצא קובץ סודות אחד במעקב: `.env.example`, ובו ערכים ריקים מלבד כתובות Postgres מקומיות ו־`NEXT_PUBLIC_SITE_URL=http://localhost:3000`. `.gitignore` מתעלם מ־`.env*` ומחריג את הדוגמה.

`git grep` ל־`sk_live_`, מפתחות `AKIA`, ו־`BEGIN PRIVATE KEY` לא מצא התאמות בקוד שבמעקב.

בקוד, `NEXT_PUBLIC_` מופיע רק כ־`NEXT_PUBLIC_SITE_URL` ב־`src/lib/brand.ts`. זו כתובת ציבורית.

אינטגרציות בלי מפתחות נשארות כבויות:

- אשראי: `getPaymentProvider()` מחזיר null בלי PayPlus מוגדר. הסימולטור דורש `PAYMENT_PROVIDER=test`, `ALLOW_TEST_PAYMENTS=1`, ו־`VERCEL_ENV` שאינו `production`. ברירת המחדל ב־seed: `onlinePaymentEnabled: false`.
- מייל: בלי `RESEND_API_KEY` ו־`ORDER_FROM_EMAIL` התוצאה `not_configured`.
- WhatsApp: בלי טוקן ומזהה מספר, אותו מצב.
- ה־E2E רץ עם המפתחות האלה ריקים.

## 11. המסמך

הקובץ הזה הוא התוצר. המספרים למעלה הם מקודי היציאה והסיכומים של ההרצות באותו יום, לא הערכה.

## תיקון התלויות

`vitest` עלה מ־3.2.7 ל־4.1.12. `deepmerge-ts` ננעל ל־8.0.2 ב־`overrides`, בלי Prisma 7 ובלי Vitest 5. `tests/unit/patched-deps.test.ts` נכשל אם הגרסאות האלה לא מותקנות.

## תיקון שבוצע בביקורת

`tests/e2e/admin.spec.ts`: אחרי לחיצה על פעולת מטבח הבדיקה מחכה שהכפתור ייעלם, ורק אז בודקת את תווית הסטטוס. בלי זה, «מוכנה» התאים לכפתור שעדיין על המסך, והאורח נטען לפני שהסטטוס נשמר.

נוספו קודם באותה ביקורת, ונשארו: נעילת Preview ב־`src/lib/prisma.ts`, `tests/unit/preview-db.test.ts`, ו־`PRODUCTION_DATABASE_SHA256` ב־`.env.example`.

## הגנות ייצור שנבדקו שוב

לא בוצע deploy. הבקרות בקוד לא שונו בתיקון התלויות, והבדיקות שרצות מולן עברו שוב:

- Preview עם `VERCEL_ENV=preview` מסרב להתחבר בלי `PRODUCTION_DATABASE_SHA256` תקין, וגם אם `DATABASE_URL` הוא כתובת הייצור. ייצור ופיתוח לא נחסמים בבדיקה הזו. ארבע בדיקות היחידה עברו.
- OWNER נוצר רק מטבלה ריקה, ורק מ־`ADMIN_EMAIL` / `ADMIN_PASSWORD` או מ־`npm run admin:create`. המשתנה לא הוסר, כי אין התחברות מוכחת בייצור.
- סודות לא נמצאים בגיט. `NEXT_PUBLIC_` בקוד הוא רק כתובת האתר.
- מיגרציות: הסקריפט `db:migrate` הוא `prisma migrate deploy`. יש מיגרציה אחת, `20261026011806_init`, בלי `DROP`. האינטגרציה הריצה אותה על `tsipita_test`.
- גיבוי ושחזור כתובים ב־`docs/DATABASE.md` (PITR אצל הספק, `pg_dump` לפני מיגרציה, `pg_restore` למסד חדש). תרגול מול מסד ייצור לא בוצע, כי אין מסד כזה.

## משתני סביבה ל־Vercel Production

הערכים נכנסים ב־Project Settings → Environment Variables, בסביבת Production בלבד אלא אם צוין אחרת. אין להדפיס סוד ללוג, לצילום מסך או ל־Git. אימות הוא לפי התנהגות, לא לפי הצגת הערך.

`npm run build` הוא `next build` בלבד. `prisma migrate deploy` לא רץ לבד בבילד של Vercel. מריצים אותו ידנית, אחרי גיבוי, מול `DATABASE_URL` של הייצור. הפקודה לא עוברת דרך שומר ה־Preview: שומר ה־`PRODUCTION_DATABASE_SHA256` חוסם את האפליקציה בזמן ריצה, לא את ה־CLI.

| משתנה | סביבה | מקור הערך | אימות בלי להדפיס את הסוד |
| --- | --- | --- | --- |
| `DATABASE_URL` | Production | Transaction pooler של פרויקט Supabase הייצור (פורט 6543) עם `pgbouncer=true`. לא Session pooler ולא service role. ראו `docs/SUPABASE_SETUP.md` | `/admin/login` נטען. הזמנת ניסיון נשמרת ומופיעה אחרי רענון. המארח שונה ממארח ה־Preview |
| `NEXT_PUBLIC_SITE_URL` | Production | כתובת ה־HTTPS הציבורית, בלי סלאש בסוף. זה הערך הציבורי היחיד | קישור canonical / Open Graph בעמוד הבית הוא הכתובת הזו |
| `CRON_SECRET` | Production | 32 בתים אקראיים שנוצרים אצלך: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Vercel Cron שולח אותו כ־Bearer | `GET /api/cron` בלי כותרת נדחה. עם הסוד חוזר בהצלחה. לא להדביק את הפלט לצ'אט |
| `ADMIN_EMAIL` | Production, זמני | האימייל של הבעלים | ההתחברות הראשונה עם האימייל הזה יוצרת OWNER אחד. אחרי כניסה מוצלחת מוחקים את המשתנה |
| `ADMIN_PASSWORD` | Production, זמני | סיסמה שאתה בוחר: לפחות 10 תווים, אותיות וספרות | סיסמה שגויה נדחית. הסיסמה הנכונה פותחת את הלוח פעם ראשונה ויוצרת את החשבון. מוחקים רק אחרי שהכניסה הזו הצליחה |
| `DATABASE_URL` | Preview | Transaction pooler של פרויקט Supabase נפרד (פורט 6543) עם `pgbouncer=true` | הזמנה שנשמרת ב־Preview לא מופיעה בלוח הייצור. אם הכתובת זהה לייצור, האפליקציה מסרבת להתחבר |
| `PRODUCTION_DATABASE_SHA256` | Preview בלבד | sha256 של מחרוזת `DATABASE_URL` של הייצור, כולל `pgbouncer=true`, לא של כתובת המיגרציה | 64 תווי hex. בייצור המשתנה לא נדרש |
| `NEXT_PUBLIC_SITE_URL` | Preview | אפשר להשאיר ריק | ב־Preview קישורי תשלום ומייל נבנים מ־`VERCEL_URL`, לא מכתובת הייצור |

לא להגדיר בייצור: `ALLOW_TEST_PAYMENTS`, `TEST_PAYMENT_SECRET`, `PAYMENT_PROVIDER=test`, `TEST_DATABASE_URL`. הסימולטור כבוי כש־`VERCEL_ENV=production`.

לשליחת מייל הזמנות (אחרי Resend ודומיין מאומת): `RESEND_API_KEY` (סוד), `ORDER_FROM_EMAIL` בערך `ציפיתה <orders@tzipita.com>`, ו־`ORDER_NOTIFICATION_EMAIL` לתיבה הפרטית של בעל העסק — Sensitive, לא ב־Git, לא באתר הציבורי. `ORDER_REPLY_TO_EMAIL` אופציונלי.

נשארים כבויים עד החלטה עסקית נפרדת, ואז גם המתג ב־`/admin/settings` לתשלום מקוון: `PAYPLUS_API_KEY`, `PAYPLUS_SECRET_KEY`, `PAYPLUS_PAYMENT_PAGE_UID`, `PAYPLUS_ENV` (רק `production` לחיוב אמיתי; עד אז `sandbox` או בלי מפתחות), `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` ותבניות ה־WhatsApp. `LOG_LEVEL` אופציונלי.

## בדיקות קבלה אחרי שיש מסד ייצור

אלה פעולות ידניות על האתר החי, אחרי מיגרציה ו־seed חד־פעמי על מסד ריק. הבדיקות האוטומטיות המקומיות כבר כיסו את אותה התנהגות מול `tsipita_test`. הן לא מחליפות את הסימון כאן.

- [ ] התחברות מנהל ב־`/admin/login` עם חשבון הבעלים שנשמר במסד.
- [ ] `/admin/orders` נפתח ומציג את רשימת ההזמנות של הייצור.
- [ ] הזמנת איסוף במזומן מהתפריט מתקבלת ומקבלת מספר.
- [ ] רענון עמוד הסטטוס ועמוד הניהול מראה את אותה הזמנה.
- [ ] שינוי סטטוס בלוח (אישור, הכנה, מוכנה) נשמר, והאורח רואה אותו.
- [ ] ביטול דורש סיבה, והסיבה נשמרת.
- [ ] לחיצה כפולה על שליחה יוצרת הזמנה אחת.
- [ ] אורח לא נכנס ללוח. משתמש שאינו בעלים לא נכנס ל־`/admin/users` ול־`/admin/settings`.

## גיבוי ושחזור

הנוהל ב־`docs/DATABASE.md`: PITR אצל הספק, `pg_dump --format=custom --no-owner` לפני מיגרציה, ו־`pg_restore` למסד חדש ולא אל המסד החי. שחזור מגיבוי ייצור **לא בוצע**. אין מסד ייצור, ולכן אין ראיה שהשחזור עובד.

## רשימת GO/NO-GO

החלטה נוכחית: **CONDITIONAL GO**. ספק המסד שנבחר הוא Supabase, בשני פרויקטים נפרדים. הפרויקטים לא הוקמו מכאן, שחזור לא תורגל, ואין OWNER בייצור. לא לסמן `GO` לפני שכל התיבות הריקות סומנו אחרי ביצוע אמיתי.

### כבר אומת מקומית, לא מול ייצור

- [x] Next.js 16.4.3, ו־`npm audit` נקי אחרי Vitest 4.1.12 ו־`deepmerge-ts` 8.0.2.
- [x] `npm run db:migrate` הוא `prisma migrate deploy`. אין `db push` ואין `migrate reset` בסקריפט הייצור.
- [x] שמירת הזמנה רצה בטרנזקציה. כשל DB מחזיר `server_error` ולא מספר הזמנה. נבדק מול `tsipita_test`.
- [x] Preview מסרב להתחבר בלי טביעת אצבע, או כשהכתובת זהה לייצור. נבדק בבדיקות יחידה, לא על פרויקט Vercel.
- [x] OWNER נוצר פעם אחת, רק כשאין משתמשים, ורק מ־`ADMIN_EMAIL` / `ADMIN_PASSWORD` או מ־`npm run admin:create`. ניסיון שני נדחה. נבדק מול `tsipita_test`.
- [x] `ADMIN_PASSWORD` עדיין מוגדר כמשתנה. הוא לא הוסר.
- [x] סודות לא נמצאים בגיט. `NEXT_PUBLIC_` הוא רק כתובת האתר.
- [x] 54 תרחישי Playwright, כולל איסוף במזומן, רענון סטטוס, ביטול, לחיצה כפולה והרשאות, עברו מול מסד הבדיקות.

### תנאים קריטיים שעדיין פתוחים

- [ ] הוקמו שני פרויקטי Supabase נפרדים באזור Frankfurt, אחד לייצור ואחד ל־Preview. לא חולקים מסד.
- [ ] בתוכנית שמאפשרת זאת הופעל PITR לייצור, עם תקופת שמירה ידועה.
- [ ] תורגל שחזור למסד חדש, לא אל המסד החי.
- [ ] `DATABASE_URL` של הייצור הוגדר ב־Vercel Production בלבד. כתובת ה־Preview שונה.
- [ ] `PRODUCTION_DATABASE_SHA256` הוגדר ב־Preview, ו־Preview לא מצליח לכתוב למסד הייצור.
- [ ] `NEXT_PUBLIC_SITE_URL` ו־`CRON_SECRET` הוגדרו בייצור. `ALLOW_TEST_PAYMENTS` ו־`PAYMENT_PROVIDER=test` לא הוגדרו.
- [ ] אחרי גיבוי הורץ `npx prisma migrate deploy` מול מסד הייצור. לא הורץ `db push` ולא `migrate reset`.
- [ ] `npm run db:seed` הורץ פעם אחת על המסד הריק. לא מריצים אותו שוב אחרי עריכת תפריט.
- [ ] הבעלים נוצר והתחברות ל־`/admin` הצליחה על הייצור.
- [ ] `ADMIN_EMAIL` ו־`ADMIN_PASSWORD` נמחקו מ־Vercel רק אחרי ההתחברות הזו, והכניסה עדיין עובדת מהחשבון שבמסד.
- [ ] כל בדיקות הקבלה למעלה סומנו על האתר החי.
- [ ] PayPlus, Resend ו־WhatsApp נשארים כבויים, או שהופעלו במודע עם מפתחות אמיתיים ומתג בהגדרות.

כל עוד תיבה בסעיף הזה ריקה, ההחלטה היא NO-GO לפרסום.


## סבב תיקוני QA Preview (1.1.2027)

תוקן על ענף `upgrade/production-round` בלבד (בלי merge/deploy/Production): פוקוס סל, GA4 page_location מנוקה בכל אירוע + purchase רק ב־PAID + order_placed ל־GA4, 404 אמיתי לטוקן לא ידוע, PayPlus fail-closed ל־Preview + allowlist + סימולטור בלי סוד ברירת מחדל + החזר תקוע לא כפול, מטמון תפריט 60ש׳, ניגודיות brand, חצים ברדיו, RLS כולל PUBLIC + rollback מתועד, מסמכים עודכנו. עדיין BLOCKED: מפתחות PayPlus sandbox, RLS חי (גיבוי+pre-checks), Search Console API, Lighthouse Performance מובייל ≥90, ביקורות גוגל/תמונות אמיתיות.
