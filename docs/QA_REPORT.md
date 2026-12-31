# ציפיתה — דוח QA


## ריצות 1.1.2027 (ענף Preview, סבב אנליטיקה/נגישות/תיעוד)

| פקודה | תוצאה | הערה |
| --- | --- | --- |
| `npm run typecheck` | **PASS** | אחרי יצירת טיפוסי Next |
| `npm run test:unit` | **PASS** 173/173, 20 קבצים | כולל בדיקות חדשות ל־`page_view` ולטווחי GA4 |
| `npx eslint .` | **PASS** (0 שגיאות, 6 אזהרות) | שגיאת ה־parsing של קובץ ה־base64 טופלה ב־ignores; האזהרות שנשארו הן `<img>` ב־Hero ומשתנים לא בשימוש בסקריפטים/בדיקה |
| Lighthouse / ציון ביצועים רשמי | **NOT TESTED** | לא הורץ בסבב הזה; אין ציונים מומצאים |
| GA4 Data API חי | **PASS** (31.12.2026) | Viewer חובר, נתונים אמיתיים אומתו בדשבורד |
| Search Console API חי | **BLOCKED** | 403 בגלל באג הוספת חשבון שירות של גוגל; בעלות אומתה והחשיפות נאספות מאז 29.12.2026 |
| סליקה PayPlus (Sandbox/ייצור) | **BLOCKED / NOT TESTED** | קוד קיים, לא אומת מול הספק |
| RLS בייצור | **NOT TESTED** | מיגרציה ב־Preview בלבד |

הדוח המקורי מ־26.10.2026 נשמר למטה כראיה היסטורית.


תאריך הריצות: 26.10.2026. הסביבה: Windows, Node מקומי, Postgres מוטמע על `127.0.0.1:54329`, מסד `tsipita_test`. לא נשלחו הודעות ללקוחות אמיתיים ולא בוצע חיוב כרטיס.

סטטוסים: **PASS** = הורצה וקיבלה תוצאה מוצלחת. **FAIL** = הורצה ונכשלה. **BLOCKED** = אי אפשר להריץ בלי דבר חיצוני. **NOT TESTED** = לא הורצה.

## שערים שהורצו

| פקודה | תוצאה | הערה |
| --- | --- | --- |
| `npx vitest run --project unit` | **PASS** 101/101 | כולל SEO/CSP |
| `npx vitest run` (unit+integration) | **PASS** 160/160, 11 קבצים | מול `tsipita_test` בלבד |
| `npx tsc --noEmit` | **PASS** | אחרי תיקון מפתח `DishVariant` |
| `npx eslint .` | **PASS** (0 שגיאות, 7 אזהרות) | `no-img-element` ב־hero (שכבות שקופות), שני `unused` בסקריפט/טסט |
| `npx next build` | **PASS** (exit 0 בניסיון השני) | הניסיון הראשון נעצר ב־`SecurityFatalError` (המלצת שדרוג Next.js) |
| `npx playwright test` | **PASS** 54/54 אחרי תיקונים | build ייצור, סימולטור תשלום, בלי מפתחות Resend/WhatsApp |
| CI ב־GitHub | **NOT TESTED** | קובץ `.github/workflows/ci.yml` קיים; לא רץ על origin במכונה הזו |
| Lighthouse / ציון ביצועים רשמי | **NOT TESTED** | `npm run perf` קיים; לא הורץ בסיבוב הזה |
| סליקה PayPlus חיה | **BLOCKED** | אין מפתחות ספק |
| WhatsApp/Resend חיים | **BLOCKED** | אין מפתחות; העובד מסמן `SKIPPED` (נבדק באינטגרציה וב־E2E) |
| שחזור גיבוי ייצור | **NOT TESTED** | אין מסד ייצור מחובר מכאן |

### Playwright (54 תרחישים)

קבצים: `tests/e2e/customer.spec.ts`, `admin.spec.ts`, `security.spec.ts`. ריצה אחרונה: «54 passed (4.1m)».

כיסוי עיקרי שנבדק בדפדפן מול השרת האמיתי: בית RTL, חיפוש/סינון, 404 למנה, אזל, מדיניות, sitemap/robots, סל, ולידציית קופה, הזמנת מזומן עם מחיר שרת, כפילות שליחה, שינוי מחיר, סגירת הזמנות, מינימום, משלוח+דמי משלוח, סימולטור אשראי (אישור/דחייה/ביטול), עמוד סטטוס, מובייל, כניסת מנהל, נעילת התחברות, תפקידים, מטבח, ביטול עם סיבה, חיפוש הזמנה, Outbox «ממתין להגדרה», CSP/כותרות, webhook חתימה/replay/סכום, cron, XSS כטקסט, טוקן הזמנה לא מנחש.

## דרישות מול ראיות

פירוט מלא בדוח הסיום בעברית בצ'אט. כאן הסיכום:

| אזור | סטטוס |
| --- | --- |
| A ביקורת + `docs/TECHNICAL_AUDIT.md` | PASS (הקובץ קיים; JSON הוסר מהקוד) |
| B Postgres+Prisma+agorot+מיגרציה בטוחה | PASS מקומית; ייצור BLOCKED עד `DATABASE_URL` ב־Vercel |
| C הזמנות, תמחור שרת, idempotency, מצבים | PASS (יחידה, אינטגרציה, E2E) |
| D ניהול, scrypt, סשן, rate limit, audit | PASS ב־E2E מול DB בדיקות |
| E ממשק PayPlus + webhook + sandbox | PASS על הסימולטור; PayPlus חי BLOCKED |
| F Outbox, retry, pending setup | PASS בלי שליחה חיצונית |
| G UX RTL, חיפוש, קופה, מובייל | PASS ב־E2E; עיצוב ויזואלי מלא לא נמדד בכל viewport |
| H SEO, CSP, כותרות | PASS ב־E2E/יחידה; WCAG 2.2 AA מלא NOT TESTED |
| I בדיקות + CI כקובץ | בדיקות מקומיות PASS; הרצת CI מרוחקת NOT TESTED |
| תיעוד שנדרש | PASS אחרי כתיבת הקבצים ברשימה למטה |

קבצי תיעוד: `TECHNICAL_AUDIT`, `ARCHITECTURE`, `DATABASE`, `DEPLOYMENT`, `SECURITY`, `PAYMENTS`, `NOTIFICATIONS`, `QA_REPORT`, `.env.example`.
