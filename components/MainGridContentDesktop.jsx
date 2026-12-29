// components/MainGridContentDesktop.jsx
'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ArticleCard from './ArticleCards/ArticleCard';
import { labelMap, linkLabelMap } from '@/utils/labelMap';

const STRAPI_PUBLIC_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL || '';
const PLACEHOLDER_IMG = '/default-image.jpg';

/* ============================
   פונקציות תמונה ועזר
===============================*/
function resolveImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return PLACEHOLDER_IMG;
  if (rawUrl.startsWith('http')) return rawUrl;
  if (rawUrl.startsWith('/default-image')) return rawUrl;
  if (!STRAPI_PUBLIC_URL) return PLACEHOLDER_IMG;
  return `${STRAPI_PUBLIC_URL}${rawUrl.startsWith('/') ? rawUrl : `/uploads/${rawUrl}`}`;
}

function getMainImage(item, attrs) {
  let mainImage = PLACEHOLDER_IMG;
  let mainImageAlt = attrs.title || 'תמונה ראשית';

  const nestedImage = attrs.image?.data?.attributes;
  const flatImage = attrs.image?.url ? attrs.image : null;

  const nestedGalleryItem = attrs.gallery?.data?.[0]?.attributes;
  const flatGalleryItem = Array.isArray(attrs.gallery) ? attrs.gallery[0] : null;

  const externalLinks = Array.isArray(attrs.external_media_links)
    ? attrs.external_media_links.filter(
        (l) => typeof l === 'string' && l.startsWith('http')
      )
    : [];

  const isShopify = item._source === 'shopify' || attrs._source === 'shopify';

  if (nestedImage?.url) {
    mainImage = resolveImageUrl(nestedImage.url);
    mainImageAlt = nestedImage.alternativeText || mainImageAlt;
  } else if (flatImage?.url) {
    mainImage = resolveImageUrl(flatImage.url);
    mainImageAlt = flatImage.alternativeText || mainImageAlt;
  } else if (nestedGalleryItem?.url) {
    mainImage = resolveImageUrl(nestedGalleryItem.url);
    mainImageAlt = nestedGalleryItem.alternativeText || mainImageAlt;
  } else if (flatGalleryItem?.url) {
    mainImage = resolveImageUrl(flatGalleryItem.url);
    mainImageAlt = flatGalleryItem.alternativeText || mainImageAlt;
  } else if (externalLinks.length > 0) {
    const picked = !isShopify && externalLinks.length > 1 ? externalLinks[1] : externalLinks[0];
    mainImage = resolveImageUrl(picked.trim());
    mainImageAlt = 'תמונה ראשית מהמדיה החיצונית';
  }

  return { mainImage, mainImageAlt };
}

function getSortTimestamp(article) {
  if (article._publishedAt) {
    const t = Date.parse(article._publishedAt);
    if (!Number.isNaN(t)) return t;
  }
  if (article.date) {
    if (String(article.date).includes('T')) {
      const t = Date.parse(article.date);
      if (!Number.isNaN(t)) return t;
    }
    const safeTime = /^\d{2}:\d{2}/.test(article.time || '')
      ? article.time.slice(0, 5)
      : '00:00';
    const t = Date.parse(`${article.date}T${safeTime}:00`);
    if (!Number.isNaN(t)) return t;
  }
  return 0;
}

export default function MainGridContentDesktop() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  /* ================
      טעינת כתבות
   ===================*/
  useEffect(() => {
    let isMounted = true;

    async function fetchArticles() {
      try {
        const res = await fetch('/api/main-grid', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();

        const mapped = (Array.isArray(json.data) ? json.data : [])
          .map((a) => {
            const attrs = a.attributes || a;
            const { mainImage, mainImageAlt } = getMainImage(a, attrs);

            const rawSlug = attrs.href || attrs.slug || '';
            const correctSlug = String(rawSlug)
              .replace(/^\/?articles\//, '')
              .replace(/^\/+/, '');
            if (!correctSlug) return null;

            const normalizedCategory =
              String(attrs.category || 'general').trim().toLowerCase() || 'general';

            return {
              id: a.id || correctSlug,
              _publishedAt: a._publishedAt || attrs._publishedAt || null,
              title: attrs.title || 'כתבה ללא כותרת',
              slug: correctSlug,
              image: mainImage,
              imageAlt: mainImageAlt,
              category: normalizedCategory,
              date: attrs.date || '',
              time: attrs.time || '00:00',
              subcategory: Array.isArray(attrs.subcategory)
                ? attrs.subcategory
                : [attrs.subcategory ?? 'general'],
              description: attrs.description || '',
              headline: attrs.headline || attrs.title || 'כתבה ללא כותרת',
              subdescription: attrs.subdescription || '',
              href: `/articles/${correctSlug}`,
              tags: Array.isArray(attrs.tags) ? attrs.tags : [],
            };
          })
          .filter(Boolean);

        if (isMounted) setArticles(mapped);
      } catch (err) {
        console.error('❌ שגיאה בטעינת כתבות:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchArticles();

    return () => {
      isMounted = false;
    };
  }, []);

  /* ===============================
     סדר קבוע של קטגוריות
  ================================*/
  const desiredOrder = ['news', 'reviews', 'blog', 'gear', 'laws'];
  const getCategoryOrder = (category) => {
    const idx = desiredOrder.indexOf(category);
    return idx === -1 ? desiredOrder.length : idx;
  };

  const categories = [...new Set(articles.map((a) => a.category))].sort(
    (a, b) => getCategoryOrder(a) - getCategoryOrder(b)
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] w-full bg-om-void">
        <div className="animate-pulse">
          <img
            src="/OnMotorLogonoback.png"
            alt="Loading..."
            className="h-24 w-auto object-contain"
          />
        </div>
        <p className="mt-4 text-om-ember font-black tracking-racing uppercase animate-bounce">
          טוען כתבות...
        </p>
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <p className="text-center text-om-mist bg-om-void py-16 font-bold tracking-racing uppercase">
        אין כתבות להצגה
      </p>
    );
  }

  const sortedArticles = [...articles].sort(
    (a, b) => getSortTimestamp(b) - getSortTimestamp(a)
  );

  const featured = sortedArticles[0];

  return (
    <div className="bg-om-void p-0 space-y-0 text-om-chrome">
      {featured && (
        <section className="relative mb-1">
          <ArticleCard article={featured} size="hero" />
        </section>
      )}

      {categories.map((category) => {
        const articlesInCategory = sortedArticles
          .filter((a) => a.category === category && a.id !== featured?.id)
          .slice(0, 5);

        if (articlesInCategory.length < 1) return null;

        const [first, second, third, fourth, fifth] = articlesInCategory;
        const titleHeb = labelMap[category] || category;
        const linkLabel = linkLabelMap[category] || 'לכל הכתבות';

        return (
          <div key={category} className="space-y-0">
            <div className="relative flex justify-between items-center px-4 py-3 bg-om-asphalt border-y border-om-steel">
              <Link href={`/${category}`} prefetch={false}>
                <h2 className="text-2xl md:text-4xl font-black uppercase tracking-tightish text-white hover:text-om-ember transition-colors duration-300">
                  {titleHeb}
                </h2>
              </Link>
              <Link
                href={`/${category}`}
                prefetch={false}
                className="text-[10px] md:text-xs font-black tracking-racing uppercase text-om-ember hover:text-om-blaze"
              >
                {linkLabel}
              </Link>
            </div>

            {/* דסקטופ */}
            <div className="hidden md:grid grid-cols-12 gap-1 w-full">
              {first && (
                <div className="col-span-8">
                  <ArticleCard article={first} size="large" />
                </div>
              )}
              {second && (
                <div className="col-span-4">
                  <ArticleCard article={second} size="medium" />
                </div>
              )}
              {third && (
                <div className="col-span-3">
                  <ArticleCard article={third} size="small" />
                </div>
              )}
              {fourth && (
                <div className="col-span-5">
                  <ArticleCard article={fourth} size="small" />
                </div>
              )}
              {fifth && (
                <div className="col-span-4">
                  <ArticleCard article={fifth} size="small" />
                </div>
              )}
            </div>

            {/* מובייל */}
            <div className="md:hidden w-full grid grid-cols-2 gap-1">
              {first && (
                <div className="col-span-2">
                  <ArticleCard article={first} size="large" />
                </div>
              )}
              {second && <ArticleCard article={second} size="small" />}
              {third && <ArticleCard article={third} size="small" />}
              {fourth && <ArticleCard article={fourth} size="small" />}
              {fifth && <ArticleCard article={fifth} size="small" />}
            </div>
          </div>
        );
      })}
    </div>
  );
}