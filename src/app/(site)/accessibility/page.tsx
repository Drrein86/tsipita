import type { Metadata } from "next";

import { ContactLine, PolicyPage } from "@/components/layout/policy-page";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = {
  title: "הצהרת נגישות",
  description: "מה עשינו כדי שהאתר של ציפיתה יהיה נוח לשימוש לכולם, ואיך לפנות אלינו בבעיית נגישות.",
  alternates: { canonical: "/accessibility" },
};

export default async function AccessibilityPage() {
  const settings = await getSettings();
  return (
    <PolicyPage title="הצהרת נגישות" updated="אוקטובר 2026">
      <p>
        חשוב לנו שכל אחד יוכל להזמין אצלנו באתר בקלות, כולל אנשים שמשתמשים בקורא מסך, במקלדת בלבד או בהגדלת
        טקסט. האתר נבנה לפי הנחיות WCAG 2.2 ברמה AA כיעד, ואנחנו ממשיכים לבדוק ולשפר אותו.
      </p>

      <h2>מה עשינו</h2>
      <ul>
        <li>כל הפעולות באתר — בחירת מנה, הוספה לסל, הזמנה ותשלום — זמינות גם במקלדת, עם סימון פוקוס ברור.</li>
        <li>קישור &quot;דלג לתוכן הראשי&quot; בראש כל עמוד.</li>
        <li>תוויות לכל שדות הטופס, והודעות שגיאה שמוקראות ומקושרות לשדה.</li>
        <li>טקסט חלופי לתמונות המנות.</li>
        <li>ניגודיות צבעים מוגברת בין טקסט לרקע.</li>
        <li>כיבוד הגדרת &quot;הפחתת תנועה&quot; של מערכת ההפעלה — האנימציות נעצרות.</li>
        <li>האתר מותאם לטלפונים ולהגדלת טקסט עד 200% בלי לאבד תוכן.</li>
      </ul>

      <h2>מגבלות ידועות</h2>
      <p>
        ייתכן שחלקים מסוימים עדיין לא נגישים במלואם. עמוד התשלום המקוון מופעל על ידי ספק הסליקה, ונגישותו
        באחריותו.
      </p>

      <h2>נתקלתם בבעיה?</h2>
      <p>
        נשמח לשמוע ולתקן. אפשר לפנות אלינו <ContactLine phone={settings.phone} email={settings.publicEmail} /> כדאי
        לציין באיזה עמוד הייתה הבעיה ובאיזה דפדפן או טכנולוגיה מסייעת השתמשתם. בינתיים אפשר תמיד להזמין גם
        בטלפון.
      </p>
    </PolicyPage>
  );
}
