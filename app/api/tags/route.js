// app/api/tags/route.js
import { NextResponse } from 'next/server';
import { getAllArticles } from '@/lib/articles';

export const dynamic = 'force-dynamic';

const STRAPI_URL =
  process.env.STRAPI_API_URL || process.env.NEXT_PUBLIC_STRAPI_API_URL || '';
const PLACEHOLDER_IMG = '/default-image.jpg';

function resolveImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return PLACEHOLDER_IMG;
  if (rawUrl.startsWith('http')) return rawUrl;
  if (rawUrl.startsWith('/default-image')) return rawUrl;
  if (!STRAPI_URL) return PLACEHOLDER_IMG;
  return `${STRAPI_URL}${rawUrl.startsWith('/') ? rawUrl : `/uploads/${rawUrl}`}`;
}

function extractMainImage(article) {
  const attrs = article.attributes || article;
  const shopifyImageUrl = attrs.image?.data?.attributes?.url;
  const shopifyGalleryUrl = attrs.gallery?.data?.[0]?.attributes?.url;

  const strapiGalleryUrl = attrs.gallery?.[0]?.url || shopifyGalleryUrl;
  const strapiImageUrl = attrs.image?.url || shopifyImageUrl;

  const externalLinks = Array.isArray(attrs.external_media_links)
    ? attrs.external_media_links.filter(
        (x) => typeof x === 'string' && x.startsWith('http')
      )
    : [];

  // בשופיפי יש עדיפות ל-Featured Image; ב-Strapi נשמרת העדיפות המקורית לגלריה
  if (article._source === 'shopify' || attrs._source === 'shopify') {
    if (shopifyImageUrl) return resolveImageUrl(shopifyImageUrl);
    if (shopifyGalleryUrl) return resolveImageUrl(shopifyGalleryUrl);
    if (externalLinks.length > 0) return resolveImageUrl(externalLinks[0].trim());
    return PLACEHOLDER_IMG;
  }

  if (strapiGalleryUrl) return resolveImageUrl(strapiGalleryUrl);
  if (strapiImageUrl) return resolveImageUrl(strapiImageUrl);
  if (externalLinks.length > 0) {
    return resolveImageUrl(externalLinks[externalLinks.length > 1 ? 1 : 0].trim());
  }
  return PLACEHOLDER_IMG;
}

function formatDisplayDate(rawDate) {
  if (!rawDate) return '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' });
}

function slugify(text) {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-א-ת]+/g, '')
    .replace(/\-\-+/g, '-');
}

function getTagName(tag) {
  return (typeof tag === 'string' ? tag : tag?.name || '').trim();
}

function getCharPriority(char) {
  if (/[0-9]/.test(char)) return 1;           // מספרים
  if (/[\u0590-\u05FF]/.test(char)) return 2; // עברית
  if (/[a-zA-Z]/.test(char)) return 3;        // אנגלית
  return 4;                                   // אחר
}

function sortTagNames(tagNames) {
  return [...tagNames].sort((tagA, tagB) => {
    const priorityA = getCharPriority(tagA.trim().charAt(0));
    const priorityB = getCharPriority(tagB.trim().charAt(0));
    if (priorityA !== priorityB) return priorityA - priorityB;
    return tagA.localeCompare(tagB, 'he', { sensitivity: 'base' });
  });
}

function toLightArticleCard(a) {
  const attrs = a.attributes || a;
  const rawSlug = attrs.href || attrs.slug || '';
  const correctSlug = String(rawSlug)
    .replace(/^\/?articles\//, '')
    .replace(/^\/+/, '');
  if (!correctSlug) return null;

  const rawDate = a._publishedAt || attrs._publishedAt || attrs.date || '';

  return {
    id: a.id || correctSlug,
    title: attrs.title || 'כתבה ללא כותרת',
    slug: correctSlug,
    href: `/articles/${correctSlug}`,
    headline: attrs.headline || attrs.title || 'כתבה ללא כותרת',
    description: attrs.description || '',
    date: rawDate,
    displayDate: formatDisplayDate(rawDate),
    image: extractMainImage(a),
  };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode');
    const tagParam = searchParams.get('tag');

    // שולף מ-Shopify + Strapi וממיין מהחדש לישן (קאש שרת ל-3 דקות)
    const allArticles = await getAllArticles({ revalidate: 180 });

    // מצב 1: כתבות עבור תגית ספציפית (/tags/[tag])
    if (tagParam) {
      const targetSlug = slugify(tagParam);
      let matchedTagLabel = '';

      const articles = allArticles
        .filter((a) => {
          const attrs = a.attributes || a;
          const tags = Array.isArray(attrs.tags) ? attrs.tags : [];
          const found = tags.find((t) => {
            const name = getTagName(t);
            return name && slugify(name) === targetSlug;
          });
          if (!found) return false;
          if (!matchedTagLabel) matchedTagLabel = getTagName(found);
          return true;
        })
        .map(toLightArticleCard)
        .filter(Boolean);

      return NextResponse.json({
        articles,
        displayTag: matchedTagLabel || tagParam.replace(/-/g, ' '),
      });
    }

    // מצב 2: אינדקס מלא מקובץ לפי תגיות (/tags)
    if (mode === 'index') {
      const groupedArticles = {};

      allArticles.forEach((a) => {
        const attrs = a.attributes || a;
        const card = toLightArticleCard(a);
        if (!card) return;

        const tags = Array.isArray(attrs.tags) ? attrs.tags : [];
        tags.forEach((t) => {
          const tagName = getTagName(t);
          if (!tagName) return;
          if (!groupedArticles[tagName]) groupedArticles[tagName] = [];
          if (!groupedArticles[tagName].some((x) => x.slug === card.slug)) {
            groupedArticles[tagName].push(card);
          }
        });
      });

      const sortedTags = sortTagNames(Object.keys(groupedArticles));
      return NextResponse.json({ groupedArticles, sortedTags });
    }

    // מצב 3 (ברירת מחדל): רק רשימת שמות התגיות עבור TagsBox בסיידבר
    const tagSet = new Set();
    allArticles.forEach((a) => {
      const attrs = a.attributes || a;
      const tags = Array.isArray(attrs.tags) ? attrs.tags : [];
      tags.forEach((t) => {
        const tagName = getTagName(t);
        if (tagName) tagSet.add(tagName);
      });
    });

    const tags = sortTagNames(Array.from(tagSet));
    return NextResponse.json({ tags });
  } catch (err) {
    console.error('❌ API /api/tags error:', err);
    return NextResponse.json(
      { tags: [], groupedArticles: {}, sortedTags: [], articles: [] },
      { status: 500 }
    );
  }
}