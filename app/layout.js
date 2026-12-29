// app/layout.js

import './globals.css';
import { AuthModalProvider } from '@/contexts/AuthModalProvider';
import ClientLayout from '@/components/ClientLayout';
import ScrollToTopButton from '@/components/ScrollToTopButton';
import CookieBanner from '@/components/CookieBanner';
import Script from 'next/script';
import { getMainImage } from '@/utils/resolveMainImage';
import { getAllArticles } from '@/lib/articles';
import AdvertisingPopup from '@/components/AdvertisingPopup';
import WhatsAppSlideIn from '@/components/WhatsAppSlideIn';
import MarketingPopup from '@/components/MarketingPopup';

const TICKER_KEYWORDS = ['חדשנות', '2026', 'חוק וסדר'];
const DEFAULT_SIDEBAR_IMG = '/full_Logo_v2.jpg';

// --- Metadata ---
export const metadata = {
  metadataBase: new URL("https://www.onmotormedia.com"),
  title: {
    default: "OnMotor Media – מגזין אופנועים ישראלי",
    template: "%s | OnMotor Media",
  },
  description:
    "מגזין אופנועים ישראלי מוביל – חדשות אופנועים, סקירות דגמים, סקירת ציוד ומבחני דרך. כל מה שרוכב בישראל צריך לדעת.",

  keywords: ["אופנועים", "מגזין אופנועים", "סקירות אופנועים", "חדשות רכב", "OnMotor Media", "יוסף סבג", "CF Moto", "מבחני דרכים"],

  authors: [{ name: 'יוסף סבג', url: 'https://www.onmotormedia.com' }, { name: 'אסף אפרים' }],

  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon_32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/web-app-manifest-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png' },
    ],
  },

  openGraph: {
    title: "OnMotor Media – מגזין אופנועים ישראלי",
    description:
      "חדשות אופנועים, סקירות, ציוד וניסיון מהשטח – מגזין האופנועים לרוכב בישראל.",
    url: "https://www.onmotormedia.com",
    siteName: "OnMotor Media",
    images: [
      {
        url: "/full_Logo_v2.jpg",
        width: 1200,
        height: 630,
        alt: "OnMotor Media Logo",
      },
    ],
    locale: "he_IL",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "OnMotor Media – מגזין אופנועים ישראלי",
    description:
      "חדשות אופנועים, סקירות דגמים לקהילת הרוכבים של ישראל.",
    images: ["/full_Logo_v2.jpg"],
  },

  other: {
    "google-adsense-account": "ca-pub-8875204562020254",
  },
};

// --- פונקציות עזר ---
function cleanSlug(rawSlug) {
  return String(rawSlug || '')
    .replace(/^\/?articles\//, '')
    .replace(/^\/+/, '');
}

function hasAnyTagKeyword(article, keywords) {
  const a = article.attributes || article;
  const loweredKeywords = keywords.map((k) => k.toLowerCase());

  if (typeof a.tags_txt === 'string' && a.tags_txt.trim()) {
    const txt = a.tags_txt.toLowerCase();
    if (loweredKeywords.some((k) => txt.includes(k))) return true;
  }

  if (Array.isArray(a.tags)) {
    return a.tags.some((tag) => {
      const name = (typeof tag === 'string' ? tag : tag?.name || '').toLowerCase();
      return name && loweredKeywords.some((k) => name.includes(k));
    });
  }

  return false;
}

function extractShopifyImage(a) {
  const featured = a.image?.data?.attributes?.url;
  if (featured) return featured;

  const firstGallery = a.gallery?.data?.[0]?.attributes?.url;
  if (firstGallery) return firstGallery;

  if (Array.isArray(a.external_media_links)) {
    const firstHttp = a.external_media_links.find(
      (x) => typeof x === 'string' && x.startsWith('http')
    );
    if (firstHttp) return firstHttp.trim();
  }

  return DEFAULT_SIDEBAR_IMG;
}

function extractDomainName(url) {
  try {
    const host = new URL(url).hostname.replace('www.', '');
    const parts = host.split('.');
    if (parts.length >= 3 && ['co', 'org', 'net'].includes(parts[parts.length - 2])) {
      return parts[parts.length - 3].charAt(0).toUpperCase() + parts[parts.length - 3].slice(1);
    }
    return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  } catch {
    return 'Website';
  }
}

function buildTickerHeadlines(allArticles) {
  try {
    return allArticles
      .filter((article) => hasAnyTagKeyword(article, TICKER_KEYWORDS))
      .map((article) => {
        const attrs = article.attributes || article;
        const correctSlug = cleanSlug(attrs.href || attrs.slug);
        if (!correctSlug) return null;

        return {
          text: attrs.headline || attrs.title || "כתבה ללא כותרת",
          link: `/articles/${correctSlug}`,
        };
      })
      .filter(Boolean);
  } catch (err) {
    console.error("Ticker Error:", err);
    return [];
  }
}

async function fetchPopularsFromStrapi() {
  const API_URL = process.env.STRAPI_API_URL;
  if (!API_URL) return [];

  try {
    const url = `${API_URL}/api/populars?sort=date:desc&pagination[limit]=20&populate=*`;
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch (e) {
    console.error('Error fetching populars:', e);
    return [];
  }
}

function normalizeSidebarItem(item) {
  const API_URL = process.env.STRAPI_API_URL;
  const PUBLIC_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL || API_URL || '';
  const a = item.attributes || item;

  let autoSource = '';
  if (a.url) {
    if (a.url.includes('youtube.com') || a.url.includes('youtu.be')) autoSource = 'YouTube';
    else if (a.url.includes('tiktok.com')) autoSource = 'TikTok';
    else if (a.url.includes('instagram.com')) autoSource = 'Instagram';
    else if (a.url.includes('facebook.com')) autoSource = 'Facebook';
    else autoSource = extractDomainName(a.url);
  }

  let finalImageUrl = DEFAULT_SIDEBAR_IMG;

  // לכתבות שופיפי שולפים ישירות בלי תלות ב-resolveMainImage; ל-Strapi ו-populars שומרים על הלוגיקה הקיימת
  if (item._source === 'shopify') {
    finalImageUrl = extractShopifyImage(a);
  } else {
    const { mainImage } = getMainImage(a);
    if (mainImage && mainImage !== DEFAULT_SIDEBAR_IMG) {
      if (mainImage.startsWith('http')) {
        finalImageUrl = mainImage;
      } else if (PUBLIC_URL) {
        finalImageUrl = `${PUBLIC_URL}${mainImage.startsWith('/') ? '' : '/'}${mainImage}`;
      }
    }
  }

  const correctSlug = cleanSlug(a.href || a.slug);
  const rawDate = a.date || a._publishedAt || a.publishedAt || '';
  const formattedDate = typeof rawDate === 'string' ? rawDate.split('T')[0] : '';

  return {
    id: item.id || correctSlug,
    title: a.title || a.name || '',
    slug: correctSlug,
    description: a.description || '',
    image: finalImageUrl,
    date: formattedDate,
    url: a.url || (correctSlug ? `/articles/${correctSlug}` : null),
    views: a.views ?? null,
    source: a.source || autoSource,
  };
}

function buildSidebarData(allArticles, popularRaw) {
  const latestRaw = allArticles.slice(0, 20);
  const iroadsFiltered = allArticles.filter((article) =>
    hasAnyTagKeyword(article, ['iroads'])
  );

  return {
    latest: latestRaw.map(normalizeSidebarItem),
    onRoad: iroadsFiltered.slice(0, 20).map(normalizeSidebarItem),
    popular: popularRaw.map(normalizeSidebarItem),
    iroads: iroadsFiltered.slice(0, 5).map(normalizeSidebarItem),
  };
}

// --- RootLayout ---

export default async function RootLayout({ children }) {
  const [allArticles, popularRaw] = await Promise.all([
    getAllArticles({ revalidate: 300 }).catch((err) => {
      console.error('Layout getAllArticles error:', err);
      return [];
    }),
    fetchPopularsFromStrapi(),
  ]);

  const tickerHeadlines = buildTickerHeadlines(allArticles);
  const sidebarData = buildSidebarData(allArticles, popularRaw);

  const schemaData = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "name": "OnMotor Media",
    "url": "https://www.onmotormedia.com",
    "logo": {
      "@type": "ImageObject",
      "url": "https://www.onmotormedia.com/web-app-manifest-512x512.png",
      "width": 512,
      "height": 512
    },
    "description": "מגזין אופנועים ישראלי מוביל – חדשות אופנועים, סקירות דגמים, סקירת ציוד ומבחני דרך.",
    "founder": {
      "@type": "Person",
      "name": "יוסף סבג",
      "jobTitle": "מהנדס מכונות ומייסד",
      "description": "מהנדס מכונות, יזם ומפתח האתר"
    },
    "employee": [
      {
        "@type": "Person",
        "name": "אסף אפרים",
        "jobTitle": "עורך ובוחן אופנועים",
        "description": "מכונאי אופנועים, רוכב בוחן ועורך תוכן"
      }
    ],
    "sameAs": [
      "https://www.facebook.com/OnMotorMedia",
      "https://www.instagram.com/onmotormedia",
      "https://www.tiktok.com/@onmotormedia"
    ]
  };

  return (
    <html lang="he" dir="rtl">
      <head>
        {/* הזרקת קוד הגנה ראשון ב-Head למניעת קריסה בדפדפן פייסבוק */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var originalAddEventListener = window.addEventListener;
                window.addEventListener = function(type, listener, options) {
                  if (type === 'unload') return;
                  return originalAddEventListener.call(this, type, listener, options);
                };
              })();
            `,
          }}
        />
        <meta property="fb:app_id" content="1702134291174147" />
        <meta property="fb:pages" content="1671844356419083" />
        <meta property="article:publisher" content="https://www.facebook.com/OnMotorMedia" />

        {/* ---- Google Fonts (Heebo) במקום next/font/google למניעת שגיאת Turbopack ---- */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700&display=swap"
          rel="stylesheet"
        />

        {/* ---- Google AdSense Snippets ---- */}
        <meta name="google-adsense-account" content="ca-pub-8875204562020254" />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8875204562020254"
          crossOrigin="anonymous"
        ></script>
        {/* ---------------------------------- */}
      </head>

      <body className="flex flex-col min-h-screen">
        {/* אלמנט החובה של פייסבוק - נשאר כאן */}
        <div id="fb-root"></div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schemaData),
          }}
        />

        <AuthModalProvider>
          <ScrollToTopButton />

          <ClientLayout tickerHeadlines={tickerHeadlines} sidebarData={sidebarData}>
            {children}
          </ClientLayout>

          <CookieBanner />

        </AuthModalProvider>

        <Script src="https://cdn.enable.co.il/licenses/enable-L491236ornf8p4x2-1025-75004/init.js"
                strategy="lazyOnload" />

        {/* הערה: הסרנו מכאן את הסקריפט של פייסבוק (facebook-jssdk).
            הוא נטען כעת ישירות ובצורה מבוקרת מתוך קומפוננטת FacebookComments.jsx
        */}

        {/*<AdvertisingPopup />
        <WhatsAppSlideIn />
        <MarketingPopup />*/}
      </body>
    </html>
  );
}