// components/ShopPolicyModals.jsx
'use client';
import React, { useEffect } from 'react';

const Modal = ({ isOpen, onClose, title, children }) => {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm transition-opacity text-right"
      onClick={onClose} 
      dir="rtl"
    >
      <div 
        className="relative w-full max-w-lg max-h-[80vh] sm:max-h-[85vh] bg-white rounded-xl sm:rounded-2xl shadow-2xl flex flex-col animate-in fade-in zoom-in duration-200 my-auto"
        onClick={(e) => e.stopPropagation()} 
      >
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-gray-100 shrink-0">
          <h3 className="text-lg sm:text-xl font-bold text-gray-900 pr-1">{title}</h3>
          <button 
            onClick={onClose}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors flex-shrink-0"
            aria-label="סגור חלון"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        
        <div className="p-4 sm:p-6 overflow-y-auto text-gray-700 leading-relaxed space-y-3 sm:space-y-4 text-sm sm:text-base">
          {children}
        </div>
      </div>
    </div>
  );
};

export default function ShopPolicyModals({ activeModal, onClose }) {
  return (
    <>
      {/* 1. מודל משלוחים */}
      <Modal isOpen={activeModal === 'shipping'} onClose={onClose} title="מדיניות משלוחים">
        <p className="font-bold">אנו ב־OnMotor Parts עושים הכל כדי שההזמנה תגיע אליכם במהירות ובבטחה.</p>
        <h4 className="font-bold text-gray-900 mt-4 border-b pb-1">עלויות וזמנים:</h4>
        <ul className="list-disc list-inside space-y-1.5 pr-1">
          <li><strong>משלוח חינם</strong> (לא כולל חלקי חילוף) עד הבית בהזמנות מעל 499 ₪.</li>
          <li>עלות משלוח בהזמנות מתחת ל-499 ₪ או בהזמנת חלקי חילוף: <strong>39 ₪</strong> בגוש דן, ו-<strong>70 ₪</strong> מחוץ לגוש דן.</li>
          <li>זמן טיפול והכנת הזמנה: עד 2 ימי עסקים.</li>
          <li>זמן אספקה עם שליח עד הבית: <strong>2–5 ימי עסקים</strong> מרגע יציאת המשלוח.</li>
          <li>לאזורים מרוחקים (אילת, ערבה, רמת הגולן, יישובי קו עימות ועוד) זמן האספקה עשוי להתארך עד 10 ימי עסקים.</li>
          <li>איסוף עצמי זמין ללא עלות בתיאום מראש בלבד.</li>
        </ul>
      </Modal>

      {/* 2. מודל החזרות (מעודכן לחוק הגנת הצרכן) */}
      <Modal isOpen={activeModal === 'returns'} onClose={onClose} title="החזרות וביטול עסקה">
        <p className="font-bold">הזמנתם מוצר והתחרטתם או שהמידה לא מתאימה? הכל מוסדר ושקוף.</p>
        <p>
          בהתאם לחוק הגנת הצרכן (עסקת מכר מרחוק), ניתן לבטל עסקה תוך <strong>14 ימים</strong> מיום קבלת המוצר או מיום קבלת מסמך הגילוי, לפי המאוחר מביניהם. אזרח ותיק, אדם עם מוגבלות או עולה חדש רשאים לבטל עסקה תוך 4 חודשים, בכפוף לתנאי החוק.
        </p>
        <h4 className="font-bold text-gray-900 mt-4 border-b pb-1">תנאים ודגשים חשובים:</h4>
        <ul className="list-disc list-inside space-y-1.5 pr-1">
          <li>המוצר יוחזר כשהוא תקין, שלם, באריזתו המקורית ושלא נעשה בו שימוש, בצירוף הוכחת קנייה.</li>
          <li><strong>חלקים חשמליים ומכניים:</strong> לא תתאפשר החזרה של חלק שהותקן בכלי או של חלק חשמלי שחובר למתח (בשל שימוש וחשש לנזק בלתי הפיך).</li>
          <li><strong>ביטול שלא עקב פגם או אי-התאמה:</strong> כרוך בדמי ביטול של עד 5% ממחיר העסקה או 100 ₪ (הנמוך מביניהם), וכן בעלות השבת המוצר לחנות החלה על הלקוח.</li>
          <li><strong>ביטול עקב פגם או אי-התאמה:</strong> יתבצע ללא דמי ביטול וללא עלות משלוח החזרה.</li>
          <li><strong>החלפת מידה ראשונה (בציוד רכיבה):</strong> תתבצע בסיוע שליח מטעמנו ללא עלות משלוח נוספת, בתיאום מראש.</li>
          <li><strong>החזר כספי:</strong> יבוצע לאמצעי התשלום המקורי תוך עד <strong>14 ימים</strong> ממועד קבלת הודעת הביטול, בכפוף להשבת המוצר.</li>
        </ul>
      </Modal>

      {/* 3. מודל אחריות ותנאי התקנה */}
      <Modal isOpen={activeModal === 'warranty'} onClose={onClose} title="אחריות ותנאי התקנה">
        <p className="font-bold">אנו עומדים מאחורי איכות החלפים והציוד שאנו מספקים.</p>
        <ul className="list-disc list-inside space-y-1.5 pr-1 mt-2">
          <li><strong>חלקים וציוד חדשים:</strong> נמכרים עם אחריות יצרן/יבואן רשמית בהתאם לתנאי היצרן ולהוראות הדין.</li>
          <li><strong>חלקים מפירוק (משומשים):</strong> נבדקו תפעולית לפני המכירה ונמכרים עם אחריות תקינות בהרכבה ראשונית בלבד.</li>
          <li>
            <span className="text-red-600 font-bold">תנאי סף למימוש אחריות בחלפים:</span> בהתאם לתקנות התעבורה, האחריות על חלקי חילוף תקפה אך ורק במידה והחלק הותקן על ידי <strong>מוסך מורשה כדין</strong>. לצורך מימוש אחריות יש להציג חשבונית התקנה ממוסך מורשה. האחריות אינה מכסה נזק שנגרם מהתקנה לקויה, שימוש שאינו סביר או בלאי טבעי.
          </li>
        </ul>
      </Modal>

      {/* 4. מודל אבטחה */}
      <Modal isOpen={activeModal === 'security'} onClose={onClose} title="קנייה ותשלום מאובטח">
        <p className="font-bold text-center mb-3">הרכישה ב־OnMotor Parts מאובטחת ברמה הגבוהה ביותר</p>
        <div className="space-y-3">
          <p>✔️ הסליקה מתבצעת באמצעות ספקים העומדים בתקן <strong>PCI DSS Level 1</strong> – התקן המחמיר בעולם לאבטחת תשלומים.</p>
          <p>✔️ כל המידע באתר מוצפן בפרוטוקול SSL/TLS מתקדם.</p>
          <p>✔️ פרטי כרטיסי האשראי אינם נשמרים בשרתי החנות בשום שלב.</p>
          <p>✔️ תמיכה באימות מוגן מול חברת האשראי (3D Secure) בהתאם לדרישות המנפיק.</p>
        </div>
      </Modal>
    </>
  );
}