// app/shop/thank-you/page.jsx
"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

const MERCHANT_ID = 5820322310;
const ESTIMATED_DELIVERY_DAYS = 7; // שנה למספר ימי האספקה הממוצע שלך

function getEstimatedDeliveryDate(daysToAdd) {
  const date = new Date();
  date.setDate(date.getDate() + daysToAdd);
  return date.toISOString().split("T")[0]; // פורמט YYYY-MM-DD
}

function ThankYouContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order");
  const optInRendered = useRef(false);

  useEffect(() => {
    // וידוא הריגה: ברגע שנוחתים בעמוד התודה, מוחקים כל זכר לעגלה
    document.cookie = "cartId=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    localStorage.removeItem("cart");
    // מודיע להדר (Header) שהעגלה התרוקנה כדי שהמספר יתאפס ל-0
    window.dispatchEvent(new Event("cartUpdated"));
  }, []);

  useEffect(() => {
    if (optInRendered.current || !orderNumber) return;

    const customerEmail = sessionStorage.getItem("lastOrderEmail");
    if (!customerEmail) return;

    optInRendered.current = true;

    const renderSurvey = () => {
      window.gapi.load("surveyoptin", () => {
        window.gapi.surveyoptin.render({
          merchant_id: MERCHANT_ID,
          order_id: String(orderNumber),
          email: customerEmail,
          delivery_country: "IL",
          estimated_delivery_date: getEstimatedDeliveryDate(ESTIMATED_DELIVERY_DAYS),
        });
      });
    };

    if (window.gapi) {
      renderSurvey();
      return;
    }

    window.renderOptIn = renderSurvey;

    const scriptId = "google-customer-reviews-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://apis.google.com/js/platform.js?onload=renderOptIn";
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }
  }, [orderNumber]);

  return (
    <div dir="rtl" className="max-w-2xl mx-auto text-center py-20 px-4">
      <div className="bg-green-100 text-green-700 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl">
        ✓
      </div>
      <h1 className="text-3xl font-black text-gray-900 mb-4">תודה רבה על הזמנתך!</h1>
      <p className="text-lg text-gray-600 mb-2">
        הזמנה מספר <strong>#{orderNumber}</strong> התקבלה בהצלחה במערכת.
      </p>
      <p className="text-gray-600 mb-8">
        שלחנו אליך עותק של סיכום ההזמנה לאימייל. ניצור איתך קשר בהקדם לתיאום המשלוח והשלמת התשלום.
      </p>
      <Link 
        href="/shop" 
        className="inline-block bg-[#e60000] text-white px-8 py-3 font-bold rounded-lg hover:bg-red-700 transition"
      >
        חזרה לחנות
      </Link>
    </div>
  );
}

export default function ThankYouPage() {
  return (
    <Suspense fallback={<div dir="rtl" className="text-center py-20 font-bold">טוען פרטי הזמנה...</div>}>
      <ThankYouContent />
    </Suspense>
  );
}