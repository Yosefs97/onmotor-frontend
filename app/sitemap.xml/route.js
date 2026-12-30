// app/sitemap.xml/route.js
import { sfFetch } from "@/lib/shopify";
import { getShopifyArticlesForSitemap } from "@/lib/articles";

export const revalidate = 3600;

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeDecode(str) {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

function cleanSlug(rawSlug) {
  return String(rawSlug || "")
    .replace(/^\/?articles\//, "")
    .replace(/^\/+/, "");
}

export async function GET() {
  const SITE_URL = "https://www.onmotormedia.com";
  const API_URL = process.env.STRAPI_API_URL || process.env.STRAPI_URL;
  const nowIso = new Date().toISOString();

  // 1. רשימת הדפים הקבועים באתר
  const staticPaths = [
    "",
    "/gear",
    "/gear/offroad",
    "/gear/road",
    "/gear/adventure",
    "/gear/custom",
    "/reviews",
    "/reviews/motorcycles",
    "/reviews/motorcyclestests",
    "/reviews/gear",
    "/reviews/video",
    "/shop",
    "/shop/vendor",
    "/shop/collection/offroad",
    "/shop/collection/road",
    "/shop/collection/adventure",
    "/shop/collection/custom",
    "/shop/collection/oils",
    "/shop/collection/parts",
    "/shop/collection/battery",
    "/shop/collection/tires",
    "/laws",
    "/laws/legal-articles",
    "/laws/ask-question",
    "/laws/book",
    "/blog",
    "/blog/podcast",
    "/blog/tips",
    "/blog/paper",
    "/blog/in-helmet",
    "/blog/guides",
    "/blog/guides/guide-tech",
    "/blog/guides/guide-beginner",
    "/blog/guides/guide-advanced",
    "/news",
    "/news/machine",
    "/news/local",
    "/news/global",
    "/news/racing",
    "/contact",
    "/PrivacyPolicy",
    "/TermsOfService",
    "/data-deletion-instructions",
    "/accessibility",
    "/AdvertisingPolicy",
    "/about",
    "/tags",
  ];

  const staticUrls = staticPaths.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastmod: nowIso,
  }));

  // 2. שליפת כתבות משופיפי ומ-Strapi במקביל ואיחוד ללא כפילויות
  const articlesBySlug = new Map();

  const [strapiArticles, shopifyArticles] = await Promise.all([
    (async () => {
      if (!API_URL) return [];
      try {
        const res = await fetch(
          `${API_URL}/api/articles?fields=slug,href,updatedAt&pagination[pageSize]=1000&sort=updatedAt:desc`,
          { next: { revalidate: 3600 } }
        );
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json.data) ? json.data : [];
      } catch (err) {
        console.error("Sitemap fetch error (Strapi):", err);
        return [];
      }
    })(),
    getShopifyArticlesForSitemap({ revalidate: 3600 }).catch((err) => {
      console.error("Sitemap fetch error (Shopify articles):", err);
      return [];
    }),
  ]);

  // Strapi נכנס קודם
  for (const item of strapiArticles) {
    const attrs = item.attributes || item;
    const slug = cleanSlug(attrs.href || attrs.slug);
    if (!slug) continue;
    const decoded = safeDecode(slug);
    articlesBySlug.set(decoded.toLowerCase(), {
      url: `${SITE_URL}/articles/${encodeURIComponent(decoded)}`,
      lastmod: attrs.updatedAt || nowIso,
    });
  }

  // Shopify דורס אם קיים אותו slug בשניהם
  for (const item of shopifyArticles) {
    const slug = cleanSlug(item.slug);
    if (!slug) continue;
    const decoded = safeDecode(slug);
    articlesBySlug.set(decoded.toLowerCase(), {
      url: `${SITE_URL}/articles/${encodeURIComponent(decoded)}`,
      lastmod: item.lastmod || nowIso,
    });
  }

  const articles = Array.from(articlesBySlug.values());

  // 3. שליפת כל המוצרים מ-Shopify (עם פג'ינציה דרך sfFetch)
  const products = [];
  try {
    let hasNextPage = true;
    let cursor = null;

    const productsQuery = `
      query getProductsSitemap($cursor: String) {
        products(first: 250, after: $cursor) {
          pageInfo {
            hasNextPage
            endCursor
          }
          edges {
            node {
              handle
              updatedAt
            }
          }
        }
      }
    `;

    for (let page = 0; page < 20 && hasNextPage; page++) {
      const res = await sfFetch(productsQuery, { cursor }, { revalidate: 3600 });
      const productsConn = res.data?.data?.products;
      if (res.error || !productsConn) break;

      for (const { node } of productsConn.edges || []) {
        if (!node?.handle) continue;
        products.push({
          url: `${SITE_URL}/shop/${encodeURIComponent(node.handle)}`,
          lastmod: node.updatedAt || nowIso,
        });
      }

      hasNextPage = Boolean(productsConn.pageInfo?.hasNextPage);
      cursor = productsConn.pageInfo?.endCursor || null;
    }
  } catch (err) {
    console.error("Sitemap fetch error (Shopify products):", err);
  }

  // 4. איחוד כל הכתובות
  const urls = [...staticUrls, ...articles, ...products];

  // 5. יצירת ה-XML
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.url)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
  </url>`
  )
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}