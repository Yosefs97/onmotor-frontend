//components/GoogleReviewsBadge.jsx

"use client";
import Script from "next/script";

export default function GoogleReviewsBadge() {
  return (
    <Script
      id="merchantWidgetScript"
      src="https://www.gstatic.com/shopping/merchant/merchantwidget.js"
      strategy="afterInteractive"
      onLoad={() => {
        if (window.merchantwidget) {
          window.merchantwidget.start({
            merchant_id: 5820322310,
            position: "BOTTOM_LEFT", // או "BOTTOM_RIGHT"
            region: "IL",
          });
        }
      }}
    />
  );
}