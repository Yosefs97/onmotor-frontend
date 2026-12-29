// components/CategoryPage.jsx
'use client';
import React, { useEffect, useState } from 'react';
import SectionWithHeader from './SectionWithHeader';
import LimitedArticles from './LimitedArticles';
import { labelMap } from '@/utils/labelMap';

const STRAPI_PUBLIC_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL || '';
const PLACEHOLDER_IMG = '/default-image.jpg';

// מוודא כתובת תקינה לתמונה (Shopify CDN, Cloudinary או נתיב יחסי מ-Strapi)
function resolveImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return PLACEHOLDER_IMG;
  if (rawUrl.startsWith('http')) return rawUrl;
  if (rawUrl.startsWith('/default-image')) return rawUrl;
  if (!STRAPI_PUBLIC_URL) return PLACEHOLDER_IMG;
  return `${STRAPI_PUBLIC_URL}${rawUrl.startsWith('/') ? rawUrl : `/uploads/${rawUrl}`}`;
}

function extractMainImage(item, attrs) {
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

  // בשופיפי יש עדיפות ל-Featured Image; ב-Strapi נשמרת העדיפות המקורית לגלריה
  if (item._source === 'shopify' || attrs._source === 'shopify') {
    if (nestedImage?.url) {
      mainImage = resolveImageUrl(nestedImage.url);
      mainImageAlt = nestedImage.alternativeText || mainImageAlt;
    } else if (nestedGalleryItem?.url) {
      mainImage = resolveImageUrl(nestedGalleryItem.url);
      mainImageAlt = nestedGalleryItem.alternativeText || mainImageAlt;
    } else if (externalLinks.length > 0) {
      mainImage = resolveImageUrl(externalLinks[0].trim());
      mainImageAlt = 'תמונה ראשית מהמדיה החיצונית';
    }
    return { mainImage, mainImageAlt };
  }

  const galleryItem = flatGalleryItem || nestedGalleryItem;
  const imageItem = flatImage || nestedImage;

  if (galleryItem?.url) {
    mainImage = resolveImageUrl(galleryItem.url);
    mainImageAlt = galleryItem.alternativeText || mainImageAlt;
  } else if (imageItem?.url) {
    mainImage = resolveImageUrl(imageItem.url);
    mainImageAlt = imageItem.alternativeText || mainImageAlt;
  } else if (externalLinks.length > 1) {
    mainImage = resolveImageUrl(externalLinks[1].trim());
    mainImageAlt = 'תמונה ראשית מהמדיה החיצונית';
  } else if (externalLinks.length > 0) {
    mainImage = resolveImageUrl(externalLinks[0].trim());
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

function normalizeToArray(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

// קיבוץ לפי תת־קטגוריות רגילות
function groupBySubcategory(articles) {
  return articles.reduce((acc, article) => {
    const subcategories = normalizeToArray(article.subcategory);
    const list = subcategories.length > 0 ? subcategories : ['general'];

    list.forEach((subcat) => {
      if (!acc[subcat]) acc[subcat] = [];
      acc[subcat].push(article);
    });

    return acc;
  }, {});
}

// קיבוץ לפי Values (לתתי־תתי־קטגוריות של מדריכים)
function groupByValues(articles) {
  return articles.reduce((acc, article) => {
    const values = normalizeToArray(article.Values);

    values.forEach((val) => {
      if (!acc[val]) acc[val] = [];
      acc[val].push(article);
    });

    return acc;
  }, {});
}

export default function CategoryPage({
  categoryKey = ' ',
  subcategoryKey = null,
  guideSubKey = null,
}) {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    async function fetchArticles() {
      try {
        // משתמש ב-API הפנימי שמאחד Shopify + Strapi (תומך ב-revalidate: 60 בצד השרת)
        const res = await fetch('/api/main-grid', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const json = await res.json();
        let data = Array.isArray(json.data) ? json.data : [];

        const normalizedCategory =
          typeof categoryKey === 'string' ? categoryKey.trim().toLowerCase() : '';
        const normalizedSubcategory =
          typeof subcategoryKey === 'string' ? subcategoryKey.trim().toLowerCase() : '';
        const normalizedGuideSub =
          typeof guideSubKey === 'string' ? guideSubKey.trim().toLowerCase() : '';

        if (normalizedCategory) {
          data = data.filter((a) => {
            const attrs = a.attributes || a;
            return String(attrs.category || '').trim().toLowerCase() === normalizedCategory;
          });
        }

        if (normalizedSubcategory) {
          data = data.filter((a) => {
            const attrs = a.attributes || a;
            const sub = attrs.subcategory;
            if (!sub) return false;
            if (Array.isArray(sub)) {
              return sub.some(
                (item) => String(item || '').trim().toLowerCase() === normalizedSubcategory
              );
            }
            if (typeof sub === 'string') {
              return sub.toLowerCase().includes(normalizedSubcategory);
            }
            return false;
          });
        }

        if (normalizedGuideSub) {
          data = data.filter((a) => {
            const attrs = a.attributes || a;
            const vals = attrs.Values;
            if (!vals) return false;
            if (Array.isArray(vals)) {
              return vals.some(
                (item) => String(item || '').trim().toLowerCase() === normalizedGuideSub
              );
            }
            if (typeof vals === 'string') {
              return vals.toLowerCase().includes(normalizedGuideSub);
            }
            return false;
          });
        }

        const mapped = data
          .map((a) => {
            const attrs = a.attributes || a;
            const { mainImage, mainImageAlt } = extractMainImage(a, attrs);

            const rawSlug = attrs.href || attrs.slug || '';
            const correctSlug = String(rawSlug)
              .replace(/^\/?articles\//, '')
              .replace(/^\/+/, '');
            if (!correctSlug) return null;

            const subArray = normalizeToArray(attrs.subcategory);
            const valArray = normalizeToArray(attrs.Values);

            return {
              id: a.id || correctSlug,
              _publishedAt: a._publishedAt || attrs._publishedAt || null,
              title: attrs.title || 'כתבה ללא כותרת',
              slug: correctSlug,
              image: mainImage,
              imageAlt: mainImageAlt,
              category: attrs.category || 'general',
              subcategory: subArray.length > 0 ? subArray : ['general'],
              Values: valArray,
              description: attrs.description || '',
              headline: attrs.headline || attrs.title || 'כתבה ללא כותרת',
              subdescription: attrs.subdescription || '',
              href: `/articles/${correctSlug}`,
              tags: Array.isArray(attrs.tags) ? attrs.tags : [],
              date: attrs.date || '',
              time: attrs.time || '00:00',
            };
          })
          .filter(Boolean);

        const sorted = mapped.sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));

        if (isMounted) setArticles(sorted);
      } catch (err) {
        console.error('שגיאה בטעינת כתבות:', err);
        if (isMounted) setArticles([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchArticles();

    return () => {
      isMounted = false;
    };
  }, [categoryKey, subcategoryKey, guideSubKey]);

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
        אין עדיין כתבות בקטגוריה זו
      </p>
    );
  }

  const cleanCategoryKey = typeof categoryKey === 'string' ? categoryKey.trim() : '';

  const grouped = guideSubKey
    ? { [guideSubKey]: articles }
    : subcategoryKey === 'guides'
      ? groupByValues(articles)
      : subcategoryKey
        ? { [subcategoryKey]: articles }
        : groupBySubcategory(articles);

  const hebTitle = guideSubKey
    ? `${labelMap['guides']} - ${labelMap[guideSubKey] || guideSubKey}`
    : subcategoryKey
      ? labelMap[subcategoryKey] || subcategoryKey
      : labelMap[cleanCategoryKey] || cleanCategoryKey;

  const shouldShowMainTitle =
    subcategoryKey !== null || guideSubKey !== null || Object.keys(grouped).length === 1;

  return (
    <div className="max-w-screen-xl mx-auto px-0 bg-om-void text-om-chrome min-h-screen">
      <div className="flex flex-col gap-0" dir="rtl">
        {!subcategoryKey && !guideSubKey && shouldShowMainTitle && (
          <SectionWithHeader
            title={hebTitle}
            href={`/${cleanCategoryKey}`}
            variant="main"
          />
        )}

        {Object.entries(grouped).map(([subKey, subArticles]) => (
          <div key={subKey} className="space-y-0">
            {!guideSubKey && Object.keys(grouped).length > 1 && (
              <SectionWithHeader
                title={labelMap[subKey] || subKey}
                href={
                  subcategoryKey === 'guides'
                    ? `/${cleanCategoryKey}/${subcategoryKey}/${subKey}`
                    : `/${cleanCategoryKey}/${subKey}`
                }
                variant="category"
              />
            )}

            <LimitedArticles articles={subArticles} initialCount={2} />
          </div>
        ))}
      </div>
    </div>
  );
}