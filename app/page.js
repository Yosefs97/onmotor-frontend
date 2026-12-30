// app/page.js
export const revalidate = 60;

import React from "react";
import MainGridContentDesktop from "@/components/MainGridContentDesktop";
import PageContainer from "@/components/PageContainer";
import { getAllArticles } from "@/lib/articles";

/* -----------------------------------------------------------
   טעינת כתבות מאוחדת (Shopify + Strapi) בצד השרת
   מעבירים רק שדות קלים כדי לא לנפח את העמוד עם content/contentHtml
----------------------------------------------------------- */
async function fetchArticles() {
  try {
    const allArticles = await getAllArticles({ revalidate: 60 });

    return allArticles
      .map((item) => {
        const attrs = item.attributes || item;
        const rawSlug = attrs.href || attrs.slug || "";
        const correctSlug = String(rawSlug)
          .replace(/^\/?articles\//, "")
          .replace(/^\/+/, "");

        if (!correctSlug) return null;

        const firstGalleryItem = Array.isArray(attrs.gallery)
          ? attrs.gallery[0] || null
          : attrs.gallery?.data?.[0] || null;

        return {
          id: item.id || correctSlug,
          _source: item._source || attrs._source || "strapi",
          _publishedAt: item._publishedAt || attrs._publishedAt || null,
          title: attrs.title || "כתבה ללא כותרת",
          slug: correctSlug,
          href: `/articles/${correctSlug}`,
          category: attrs.category || "general",
          subcategory: attrs.subcategory,
          Values: Array.isArray(attrs.Values)
            ? attrs.Values
            : attrs.Values
              ? [attrs.Values]
              : [],
          date: attrs.date || "",
          time: attrs.time || "00:00",
          headline: attrs.headline || attrs.title || "כתבה ללא כותרת",
          subdescription: attrs.subdescription || "",
          description: attrs.description || "",
          tags: Array.isArray(attrs.tags) ? attrs.tags : [],
          tags_txt: typeof attrs.tags_txt === "string" ? attrs.tags_txt : "",
          image: attrs.image || null,
          gallery: Array.isArray(attrs.gallery)
            ? firstGalleryItem
              ? [firstGalleryItem]
              : []
            : firstGalleryItem
              ? { data: [firstGalleryItem] }
              : null,
          external_media_links: Array.isArray(attrs.external_media_links)
            ? attrs.external_media_links
            : [],
        };
      })
      .filter(Boolean);
  } catch (err) {
    console.error("❌ HomePage fetchArticles error:", err);
    return [];
  }
}

/* -----------------------------------------------------------
   עמוד הבית
----------------------------------------------------------- */
export default async function HomePage() {
  const articles = await fetchArticles();

  return (
    <PageContainer title="דף הבית" breadcrumbs={[]}>
      <div className="bg-om-void text-om-chrome -mx-1 sm:-mx-4">
        <MainGridContentDesktop articles={articles} />

        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tightish text-white px-4 mt-8">
          OnMotor Media - מגזין אופנועים ישראלי
        </h1>

        <p className="px-4 mt-3 mb-8 text-om-mist font-medium leading-relaxed">
          מגזין אופנועים בישראל - חדשות, סקירות, מבחני דרכים, ציוד, טיפים
          לקהילת הרוכבים התוססת בישראל.
        </p>
      </div>
    </PageContainer>
  );
}