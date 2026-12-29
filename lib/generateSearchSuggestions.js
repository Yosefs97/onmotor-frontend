// lib/generateSearchSuggestions.js
import staticSuggestions from "@/data/searchSuggestions";
import { getAllArticles } from "@/lib/articles";

/**
 * מחזיר הצעות חיפוש משופיפי + Strapi (במהלך תקופת המעבר) + הצעות סטטיות
 * הערה: חייב לרוץ בצד שרת בלבד (Server Component / API Route)
 * @returns {Promise<Array<{ title: string, path: string }>>}
 */
export default async function generateSearchSuggestions() {
  try {
    const articles = await getAllArticles({ revalidate: 1800 });

    const articleSuggestions = articles
      .map((item) => {
        const rawSlug = item.slug || item.href || "";
        const slug = String(rawSlug)
          .replace(/^\/?articles\//, "")
          .replace(/^\/+/, "");
        if (!slug) return null;

        return {
          title: item.title || "כתבה ללא כותרת",
          path: `/articles/${slug}`,
        };
      })
      .filter(Boolean);

    return [...staticSuggestions, ...articleSuggestions];
  } catch (err) {
    console.error("❌ שגיאה בטעינת הצעות חיפוש:", err?.message || err);
    return [...staticSuggestions];
  }
}