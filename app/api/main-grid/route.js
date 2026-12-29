// app/api/main-grid/route.js
import { getAllArticles } from "@/lib/articles";

export const revalidate = 60;

export async function GET() {
  try {
    // מאחד כתבות משופיפי ומ-Strapi (שופיפי קודם בכפילויות) וממיין מהחדש לישן
    const articles = await getAllArticles({ revalidate: 60 });

    return Response.json({
      data: articles,
      meta: {
        pagination: {
          total: articles.length,
        },
      },
    });
  } catch (e) {
    console.error("❌ API main-grid error:", e);
    return Response.json({ data: [] }, { status: 500 });
  }
}