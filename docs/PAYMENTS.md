# ציפיתה — תשלומים

אין סליקה חיה עד שמפתחות ספק מוגדרים בשרת **וגם** המתג «תשלום מקוון» דולק ב־`/admin/settings`. ברירת המחדל: תשלום בעת הקבלה בלבד.

פרטי כרטיס ו־CVV **לא** עוברים בשרת הזה ולא נשמרים.

## ממשק

`PaymentProvider` ב־`src/lib/payments/types.ts`:

- `createPayment` — מחזיר כתובת HTTPS לעמוד הספק
- `verifyWebhook` — על הגוף הגולמי
- `parseWebhook` — מזהים, סכום, מצב; בלי PAN/CVV
- `getPaymentStatus` — השלמה כשהלקוח חוזר
- `refundPayment`

בחירת ספק: `getPaymentProvider()` ב־`src/lib/payments/index.ts`. אונליין מוצע רק כש־`onlinePaymentEnabled` וגם הספק `isConfigured()`.

## PayPlus (ישראל)

מימוש: `src/lib/payments/payplus.ts`.

משתנים: `PAYPLUS_API_KEY`, `PAYPLUS_SECRET_KEY`, `PAYPLUS_PAYMENT_PAGE_UID`.  
`PAYPLUS_ENV=production` לחיוב אמיתי; כל ערך אחר → sandbox (`restapidev.payplus.co.il`). **Fail-closed לשני הכיוונים**: ב־Production בלי `PAYPLUS_ENV=production` הסליקה כבויה, וב־Preview עם `PAYPLUS_ENV=production` הסליקה כבויה (מפתחות אמיתיים לא רצים על Preview). Webhook עם `transaction_type` מחוץ ל־allowlist (Charge/Refund/Cancellation/IPN) מתעלם. החזר שנתקע באמצע (claim ישן) לא מוחזר שוב אוטומטית — בדיקה ידנית במסוף הספק, כדי לא להחזיר פעמיים.

זרימה:

1. הזמנה נשמרת כ־`PENDING_PAYMENT` / `PENDING`.
2. נוצר `Payment` והלקוח מועבר לעמוד PayPlus.
3. Callback: `POST /api/payments/payplus/webhook`.
4. אימות: `User-Agent: PayPlus` + HMAC-SHA256 (`hash`) מול הגוף הגולמי (וגם מול `JSON.stringify` של האובייקט, אם פרוקסי שינה רווחים).
5. סכום ה־webhook מושווה ל־`Payment.amountAgorot`. אי־התאמה לא מסמנת `PAID`.
6. אירוע ייחודי ב־`PaymentEvent(provider, eventKey)` — שליחה חוזרת לא משנה מצב.
7. הצלחה: `PAID` + `PENDING_CONFIRMATION` (ההזמנה מגיעה למסעדה רק אחרי זה).
8. כישלון/ביטול: ההזמנה נשארת `PENDING_PAYMENT`; אפשר לנסות שוב מ־`/order/<token>`. ביטול נשמר כ־`CANCELLED`, דחייה כ־`FAILED`.

החזר מלא דרך `RefundByTransactionUID` (כפתור בניהול, הרשאת `orders.refund`).

## סימולטור בדיקות

`TestPaymentProvider` — **לא ספק**. לא מזיז כסף. דף `GET/POST /api/payments/test/checkout` מחזיר 404 אלא אם:

- `PAYMENT_PROVIDER=test`
- `ALLOW_TEST_PAYMENTS=1`
- `VERCEL_ENV` אינו `production` וגם `NODE_ENV` אינו `production`
- `TEST_PAYMENT_SECRET` מוגדר (אין סוד ברירת מחדל)

הסימולטור חותם callback ל־webhook האמיתי (`x-test-signature`). הפניה חזרה רק לאותו origin.

בדיקות אוטומטיות משתמשות בזה בלבד. אין לשלוח ללקוחות אמיתיים ואין לחייב כרטיס אמיתי.

## מצבי תשלום מול הזמנה

הם נפרדים. מזומן: `UNPAID` עד שהצוות מסמן «שולם». אונליין: `PENDING` → `PAID` / `FAILED` / `CANCELLED`. ביטול הזמנה ששולמה → `REFUND_PENDING`. Cron סוגר תשלומים נטושים אחרי 60 דקות (`expireAbandonedPayments`).
