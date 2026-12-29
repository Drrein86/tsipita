# Organic Growth — ציפיתה

מערכת מדידה אורגנית בלי נתונים מדומים. הדשבורד: `/admin/growth`.

## מה כבר בקוד
- אימות Search Console דרך `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` ב-Vercel.
- Search Console API לקריאה בלבד: חשיפות, קליקים, CTR, מיקום ממוצע, ביטויים ועמודים, 28 ימים.
- מעקב 35 עמודי sitemap ו-42 ביטויי דימונה עם עמוד יעד.
- זיהוי עמודים עם חשיפות גבוהות ו-CTR נמוך, וביטויים במיקום 5–20, עם הצעות פעולה.
- אירועי המרה ל-dataLayer/GA4: `order_click`, `whatsapp_click`, `phone_click`,
  `begin_checkout_click`, `begin_checkout`, `order_placed`/`purchase`.

## מה צריך מאליאור
1. כניסה ל-Google Search Console עם חשבון הגוגל של העסק והוספת tzipita.com.
2. קוד אימות לאתר או אישור אימות DNS.
3. הרשאת קריאה: הוספת חשבון שירות כמשתמש בנכס, או אישור OAuth לקריאה בלבד.
4. מזהה GA4 (`G-…`) ב-`NEXT_PUBLIC_GA_MEASUREMENT_ID` כדי למדוד הזמנות מגוגל. מחובר: Property 571989942.

## משתני סביבה ב-Vercel
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`
- `NEXT_PUBLIC_GA_MEASUREMENT_ID`
- `GSC_SITE_URL` (ברירת מחדל `sc-domain:tzipita.com`)
- חשבון שירות: `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`
- או OAuth: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN`

בלי החיבורים האלה הדשבורד מציג מצב ריק והוראות, לא מספרים.

## REIN Growth מלא (2026-12-29)
- סטטוס חיבורים, בדיקה אחרונה, שגיאות API, עדכון בכל טעינה.
- SEO: תקופה מול קודמת, גרפים יומי/שבועי/חודשי, עמודים וביטויים מובילים.
- מכירות GA4 Data API (Google Organic בלבד): כניסות, לחיצת הזמנה נפרדת מהזמנה שהושלמה,
  התחלת תשלום, purchases, שווי, שיעור המרה, ממוצע להזמנה.
- המלצות מבוססות נתונים עם הסבר/חשיבות/פעולה. בלי נתונים = בלי המלצות.
- עורך SEO לעמודי דימונה: טיוטה/Preview, פרסום רק באישור ידני. נשמר ב-AuditLog.
- מתחרי דימונה: תשתית בלבד, בלי מדדים שלא נאספו.
- אוטומציה: `/api/cron/growth` שבועי (שני 06:00 UTC), דוח והתראות נשמרים.
- חסר להפעלה מלאה: הרשאת API אחת — חשבון שירות כמשתמש ב-GSC וב-GA4,
  או OAuth refresh token עם webmasters.readonly + analytics.readonly, ב-Vercel.
