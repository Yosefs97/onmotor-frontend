// components/ShopInfoAccordion.jsx
'use client';
import { useState, useRef, useEffect } from 'react';
import { Plus, Minus, MessageCircle, Shield } from 'lucide-react';
import Testimonials from './Testimonials';

function AccordionItem({ title, children }) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef(null);

  useEffect(() => {
    if (open && contentRef.current) {
      contentRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [open]);

  return (
    <div className="border-b" ref={contentRef}>
      <button
        onClick={() => setOpen(!open)}
        className="flex justify-between items-center w-full py-4 px-3 text-right transition hover:bg-red-50"
      >
        <span className="text-lg font-bold text-[#e60000]">{title}</span>
        {open ? (
          <Minus className="w-7 h-7 text-[#e60000] shrink-0" />
        ) : (
          <Plus className="w-7 h-7 text-[#e60000] shrink-0" />
        )}
      </button>
      <div
        className={`overflow-hidden transition-all duration-300 ${
          open ? 'max-h-[2000px] p-4' : 'max-h-0'
        }`}
      >
        <div className="text-gray-900 text-sm sm:text-base leading-relaxed space-y-2">{children}</div>
      </div>
    </div>
  );
}

function SecurityInfo() {
  const [show, setShow] = useState(false);

  return (
    <div className="mt-2">
      <button
        onClick={() => setShow(!show)}
        className="inline-flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-700 transition"
      >
        <Shield className="w-5 h-5" />
        מידע על אבטחת תשלומים
      </button>

      {show && (
        <div className="mt-3 bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-700 leading-relaxed space-y-1.5">
          <p>✔️ הסליקה מתבצעת באמצעות ספקים מורשים העומדים בתקן <strong>PCI DSS Level 1</strong> – התקן המחמיר ביותר לאבטחת מידע בכרטיסי אשראי.</p>
          <p>✔️ כל העסקאות מוצפנות בפרוטוקול SSL/TLS מתקדם.</p>
          <p>✔️ פרטי כרטיסי האשראי אינם נשמרים בשרתי האתר בשום שלב.</p>
          <p>✔️ תמיכה במנגנוני אימות מוגנים מול חברות האשראי (3D Secure) בהתאם לדרישות המנפיק.</p>
        </div>
      )}
    </div>
  );
}

export default function ShopInfoAccordion() {
  return (
    <section className="mt-10 border rounded-lg bg-white shadow-md overflow-hidden" dir="rtl">
      {/* לקוחות מרוצים */}
      <AccordionItem title="לקוחות מרוצים">
        <Testimonials />
      </AccordionItem>

      {/* משלוחים */}
      <AccordionItem title="משלוחים">
        <ul className="list-disc list-inside space-y-1.5">
          <li><strong>משלוח חינם</strong> (לא כולל חלקי חילוף) עד הבית בהזמנות מעל 499 ₪.</li>
          <li>עלות משלוח בהזמנות מתחת ל-499 ₪ או בהזמנת חלקי חילוף: <strong>39 ₪</strong> בגוש דן, ו-<strong>70 ₪</strong> מחוץ לגוש דן.</li>
          <li>זמן טיפול והכנת הזמנה: עד 2 ימי עסקים.</li>
          <li>זמן אספקה עם שליח עד הבית: <strong>2–5 ימי עסקים</strong> מרגע יציאת המשלוח.</li>
          <li>לאזורים מרוחקים (אילת, ערבה, רמת הגולן, יישובי קו עימות ועוד) זמן האספקה עשוי להתארך עד 10 ימי עסקים.</li>
          <li>איסוף עצמי זמין ללא עלות בתיאום מראש בלבד.</li>
        </ul>
      </AccordionItem>

      {/* החזרות וביטול עסקה */}
      <AccordionItem title="החזרות וביטול עסקה">
        <p>
          בהתאם לחוק הגנת הצרכן (עסקת מכר מרחוק), ניתן לבטל עסקה ולהחזיר מוצר תוך <strong>14 ימים</strong> מיום קבלת המוצר או מיום קבלת מסמך הגילוי, לפי המאוחר מביניהם (ולאזרח ותיק, אדם עם מוגבלות או עולה חדש – תוך 4 חודשים, בכפוף לתנאי החוק).
        </p>
        <ul className="list-disc list-inside space-y-1.5 mt-2">
          <li>המוצר יוחזר כשהוא תקין, שלם, באריזתו המקורית ושלא נעשה בו שימוש, בצירוף הוכחת קנייה.</li>
          <li><strong>חלקים חשמליים ומכניים:</strong> לא תתאפשר החזרה של חלק שהותקן בכלי או של חלק חשמלי שחובר למתח (בשל שימוש וחשש לנזק בלתי הפיך).</li>
          <li><strong>ביטול שלא עקב פגם או אי-התאמה:</strong> כרוך בדמי ביטול של עד 5% ממחיר העסקה או 100 ₪ (הנמוך מביניהם), וכן בעלות השבת המוצר לחנות החלה על הלקוח.</li>
          <li><strong>ביטול עקב פגם או אי-התאמה:</strong> יתבצע ללא דמי ביטול וללא עלות משלוח החזרה.</li>
          <li><strong>החלפת מידה ראשונה (בציוד רכיבה):</strong> תתבצע באמצעות שליח מטעמנו ללא עלות משלוח נוספת, בתיאום מראש.</li>
          <li><strong>החזר כספי:</strong> יועבר לאמצעי התשלום המקורי תוך עד <strong>14 ימים</strong> ממועד קבלת הודעת הביטול, בכפוף להשבת המוצר.</li>
        </ul>
      </AccordionItem>

      {/* אחריות */}
      <AccordionItem title="אחריות ותנאי התקנה">
        <p>אנו עומדים מאחורי איכות החלקים והציוד שאנו מספקים. עם זאת, תחום החלפים דורש התקנה מקצועית:</p>
        <ul className="list-disc list-inside space-y-1.5 mt-2">
          <li><strong>חלקים וציוד חדשים:</strong> כוללים אחריות יצרן/יבואן רשמית בהתאם לתנאי היצרן ולהוראות הדין.</li>
          <li><strong>חלקים מפירוק (משומשים):</strong> נבדקו תפעולית לפני המכירה ונמכרים עם אחריות תקינות בהרכבה ראשונית בלבד, אלא אם צוין אחרת.</li>
          <li>
            <strong>תנאי סף למימוש אחריות בחלפים:</strong> בהתאם לתקנות התעבורה, האחריות תקפה <u>אך ורק</u> אם החלק הותקן על ידי מוסך מורשה כדין (יש להציג חשבונית התקנה מהמוסך לצורך מימוש האחריות). האחריות אינה מכסה נזק שנגרם מהתקנה לקויה, שימוש בלתי סביר או בלאי טבעי.
          </li>
        </ul>
      </AccordionItem>

      {/* קצת עלינו */}
      <AccordionItem title="קצת עלינו">
        <p>
          ב־<strong>OnMotor Parts</strong> אנחנו מתמחים בשיווק חלקי חילוף וציוד רכיבה לאופנועים וקטנועים – חדשים ומשומשים, כולל חלקים מפירוק באיכות גבוהה.
        </p>
        <p>
          אנחנו עובדים בשיתוף פעולה הדוק עם מוסכים שאנחנו מכירים וסומכים עליהם. כל חלק שמגיע מפירוק עובר בדיקה מקיפה ואישור מקצועי לפני שהוא מגיע אליכם, כדי להבטיח נסיעה בטוחה וראש שקט.
        </p>
      </AccordionItem>

      {/* שאלות נפוצות */}
      <AccordionItem title="שאלות נפוצות (FAQ)">
        <p>
          <strong>מתי המוצר מגיע אליי?</strong><br />
          זמן הטיפול הוא עד 2 ימי עסקים, והאספקה עם שליח מתבצעת תוך 2–5 ימי עסקים מרגע יציאת המשלוח (לאזורים מרוחקים עד 10 ימי עסקים).
        </p>
        <p>
          <strong>כמה עולה משלוח?</strong><br />
          בהזמנות מעל 499 ₪ המשלוח חינם (לא כולל חלקי חילוף). מתחת ל-499 ₪ או בהזמנת חלקי חילוף: 39 ₪ בגוש דן, ו-70 ₪ מחוץ לגוש דן.
        </p>
        <p>
          <strong>האם אפשר להחזיר או להחליף מוצר?</strong><br />
          בהחלט. ניתן לבטל עסקה ולהחזיר מוצר שלא נעשה בו שימוש תוך 14 ימים, בהתאם לחוק הגנת הצרכן ולמדיניות ההחזרות.
        </p>
        <p>
          <strong>האם בטוח לרכוש אצלכם באתר?</strong><br />
          האתר והסליקה מאובטחים בתקנים המחמירים ביותר וללא שמירת פרטי אשראי בשרתי החנות.
        </p>

        {/* כפתור מידע על אבטחה */}
        <div className="my-3">
          <SecurityInfo />
        </div>

        <p>
          <strong>האם ניתן לאסוף את ההזמנה עצמאית?</strong><br />
          כן, ללא עלות ובתיאום מראש בלבד.
        </p>

        {/* כפתור וואטסאפ */}
        <a
          href="https://wa.me/972506129664"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 bg-[#e60000] text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-red-700 transition"
        >
          <MessageCircle className="w-5 h-5" />
          לתיאום איסוף או כל שאלה נוספת, אנחנו בוואטסאפ
        </a>
      </AccordionItem>
    </section>
  );
}