# QA Preview — ציפיתה — 1.1.2027

ענף `upgrade/production-round`, build מקומי + DB בדיקה מקומי (`tsipita_test`). לא בוצע deploy/merge, לא נגע Production, לא הורצה מיגרציה על Production, לא בוצע חיוב.

## פסק דין: NO-GO ל-Production כרגע

## טבלת PASS / FAIL / BLOCKED

| # | בדיקה | תוצאה | הוכחה |
|---|---|---|---|
| 1 | E2E תהליך הזמנה מלא | **FAIL** | `npm run test:e2e`: 29 passed, **25 failed** (18.8m). רוב הכשלים: פוקוס דיאלוג סל (`fixtures.ts:56` toBeFocused inactive), checkout/payment/security שתלויים ב-addDish. מובייל עבר, cart quantity עבר, browsing חלקי עבר |
| 2 | GA4 אירוע פעם אחת | **FAIL** | page_view/view_menu/begin_checkout dedupe PASS; purchase עלול לירות על הזמנה אונליין שלא שולמה; order_placed לא מגיע ל-GA4; double-click view_item/add_to_cart אפשרי |
| 3 | PII באנליטיקה | **FAIL** | פרמטרים מפורשים נקיים, אבל טוקן פרטי `/order/<token>` עלול להגיע דרך page_location אוטומטי של GA4; דיכוי Enhanced Measurement לוואטסאפ לא הוכח חי |
| 4 | רספונסיביות | **PASS** | Playwright 390/768/1440 על `/`,`/menu`,`/checkout`: 200, בלי overflow, H1 יחיד, RTL. צילומים ב-`qa-artifacts/` |
| 5 | נגישות | **FAIL** | skip-link/Tab ראשון PASS, Lighthouse a11y 100; אבל פוקוס סל נכשל ב-E2E, ניגודיות brand קטן ~3.7:1, custom radios בלי arrow keys, overlays בלי aria-modal |
| 6 | Lighthouse | **FAIL** (יעד 90) | מובייל בית: Perf **63**, A11y 100, BP 100, SEO 100, LCP 3.5s CLS 0 TBT 2120ms. Desktop: 77/100/100/100 LCP 0.8s. Menu מובייל: 72/100/100/100 LCP 3.1s. מקומי, לא Production |
| 7 | RLS migration | **PASS מקומי / BLOCKED חי** | DB בדיקה: 27/27 טבלאות RLS on, 0 policies, 0 grants ל-anon/authenticated/PUBLIC, אינדקס one-SUCCEEDED קיים. חי: בעלות טבלאות, policies קיימות, כפילויות SUCCEEDED, service_role — לא אומתו. אין rollback מתועד, PUBLIC gap |
| 8 | PayPlus Sandbox | **BLOCKED** | אין מפתחות sandbox בסביבה. קוד: webhook חתום/סכום/כפילויות PASS; FAIL: אין חסם production-keys על Preview, transaction_type לא allowlist, test-double secret ברירת מחדל, refund stale-claim double-refund אפשרי |
| 9 | תיעוד מול קוד | **FAIL** | DATABASE/ARCHITECTURE/NOTIFICATIONS/SUPABASE_SETUP/PRODUCTION_READINESS מיושנים; PayPlus fail-closed ו-Preview seed-demo לא מתועדים במקומות הרלוונטיים |
| 10 | Regression | **FAIL** | unit 173/173 PASS, integration 67/67 PASS, typecheck PASS, lint 0 errors/6 warnings, build PASS (בתוך E2E); אבל E2E 25 נכשלו + unknown order token מחזיר 200 במקום 404 + sold-out stale (cache 300s, שינוי DB ישיר לא נראה) |

## פקודות שהורצו בפועל
- `npm run typecheck` — PASS
- `npm run lint` — 0 errors, 6 warnings
- `npm run test:unit` — 173/173
- `npm run test:integration` — 67/67 (payments 17, orders 23, notifications 12, admin-auth 15) על Postgres מקומי
- `npm run test:e2e` — 29 passed, 25 failed
- `npx lighthouse` (13.9.1, Chromium מקומי) — ציונים למעלה
- `npm audit` — **BLOCKED** 403 מה-registry
- בדיקת RLS ב-SQL על `tsipita_test` — למעלה

## חוסמים לפני GO
1. לתקן פוקוס דיאלוג סל (race עם סגירת דיאלוג מנה) ולהריץ E2E ירוק מלא.
2. unknown order token → 404 אמיתי.
3. GA4: לחסום page_location עם טוקן, לא לירות purchase על PENDING_PAYMENT, לאמת Enhanced Measurement ב-DebugView.
4. PayPlus sandbox אמיתי עם מפתחות + תיקוני FAIL למעלה.
5. RLS: pre-checks חיים על Preview ואז Production, גיבוי, rollback מתועד.
6. Lighthouse Performance ≥90 במובייל (או החלטה מודעת על היעד) — TBT/main-thread הם החסם.
7. לעדכן מסמכים מיושנים.

## סבב תיקונים (אישור אליאור, Preview בלבד)

לא בוצע merge/deploy, לא נגע Production, לא הורצה מיגרציה על Production, לא בוצע חיוב.

| # | בדיקה | אחרי תיקון | הוכחה |
|---|---|---|---|
| 1 | E2E | **PASS** | 54/54 (7.1m). פוקוס סל תוקן (focus-trap לא גונב פוקוס מדיאלוג שנפתח אחריו + rAF), מטמון תפריט/הגדרות רק ב־Vercel (שינוי DB ישיר נראה מיד מקומית), סימולטור תשלום עובד ב־production build מקומי עם `VERCEL_ENV=development` |
| 2 | GA4 פעם אחת | **PASS בקוד** | כל אירוע עם page_location מנוקה, `order_placed`+`purchase` דרך gtag, purchase רק ב־PAID, dedupe double-tap 800ms. DebugView חי — לא אומת |
| 3 | PII | **PASS בקוד** | טוקן `/order/<token>` לא יוצא ב־page_location של שום אירוע. Enhanced Measurement חי — לא אומת |
| 4 | רספונסיביות | **PASS** | כמו קודם + E2E מובייל |
| 5 | נגישות | **PASS** | פוקוס סל, ניגודיות brand-text #ff5c6c + bg-brand-dark, חצים/Home/End ברדיו מותאמים, Lighthouse a11y 100 |
| 6 | Lighthouse | **FAIL מול 90** | מובייל בית מקומי: Perf **65** (היה 63), A11y/BP/SEO 100, LCP 2.6s (היה 3.5s), CLS 0.002, TBT 4420ms. Hero WebP 167KB במקום PNG 1.5MB. TBT מקומי תחת throttling — לא Production |
| 7 | RLS | **PASS מקומי / BLOCKED חי** | 27/27 RLS, 0 policies, 0 grants ל־PUBLIC (נוסף), אינדקס one-SUCCEEDED, rollback מתועד במיגרציה. חי: גיבוי+pre-checks לפני הרצה |
| 8 | PayPlus | **BLOCKED sandbox** | אין מפתחות. תוקן: production keys חסומים על Preview, transaction_type allowlist, סימולטור בלי סוד ברירת מחדל, החזר תקוע לא מוחזר שוב אוטומטית |
| 9 | תיעוד | **PASS** | DATABASE/ARCHITECTURE/NOTIFICATIONS/SUPABASE_SETUP/PAYMENTS/PRODUCTION_READINESS עודכנו לקוד |
| 10 | Regression | **PASS** | unit 177/177, integration 67/67, E2E 54/54, typecheck PASS, lint 0 errors/6 warnings, build PASS, unknown token → 404 אמיתי (נבדק curl + E2E) |

נשאר BLOCKED לפני GO: מפתחות PayPlus sandbox, RLS חי עם גיבוי, Search Console API, Lighthouse Performance ≥90 (מדידה על Preview אמיתי), ביקורות גוגל + תמונות מנות אמיתיות.
