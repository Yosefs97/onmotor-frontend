// app/api/sidebar-left/route.js
import { NextResponse } from 'next/server';
import { getMainImage } from '@/utils/resolveMainImage';
import { getAllArticles } from '@/lib/articles';

const STRAPI_URL = process.env.STRAPI_API_URL;
const DEFAULT_SIDEBAR_IMG = '/full_Logo_v2.jpg';

export const revalidate = 120;

/* דומיין נקי */
function extractDomainName(url) {
  try {
    const host = new URL(url).hostname.replace('www.', '');
    const parts = host.split('.');
    let base = '';
    if (parts.length >= 3 && ['co', 'org', 'net'].includes(parts[parts.length - 2])) {
      base = parts[parts.length - 3];
    } else {
      base = parts[0];
    }
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return 'Website';
  }
}

function cleanSlug(rawSlug) {
  return String(rawSlug || '')
    .replace(/^\/?articles\//, '')
    .replace(/^\/+/, '');
}

// בודק אך ורק tags_txt כדי לשמור על הפרדה מהתגיות הציבוריות (tags)
function hasTagKeyword(article, keyword) {
  const a = article.attributes || article;
  if (typeof a.tags_txt !== 'string' || !a.tags_txt.trim()) return false;

  return a.tags_txt.toLowerCase().includes(keyword.toLowerCase());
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

/* fetch ל-Strapi (כרגע עבור populars בלבד) */
async function fetchFromStrapi(path) {
  if (!STRAPI_URL) return [];

  try {
    const res = await fetch(`${STRAPI_URL}${path}`, {
      next: { revalidate: 120 },
    });

    if (!res.ok) return [];

    const json = await res.json();
    return json.data || [];
  } catch (err) {
    console.error('❌ fetchFromStrapi:', err);
    return [];
  }
}

/* normalizeItem */
function normalizeItem(obj) {
  const a = obj.attributes || obj;

  let autoSource = '';
  if (a.url) {
    if (a.url.includes('youtube.com') || a.url.includes('youtu.be'))
      autoSource = 'YouTube';
    else if (a.url.includes('tiktok.com'))
      autoSource = 'TikTok';
    else if (a.url.includes('instagram.com'))
      autoSource = 'Instagram';
    else if (a.url.includes('facebook.com'))
      autoSource = 'Facebook';
    else
      autoSource = extractDomainName(a.url);
  }

  let finalImage = DEFAULT_SIDEBAR_IMG;
  if (obj._source === 'shopify' || a._source === 'shopify') {
    finalImage = extractShopifyImage(a);
  } else {
    const { mainImage } = getMainImage(a);
    if (mainImage) finalImage = mainImage;
  }

  const correctSlug = cleanSlug(a.href || a.slug);
  const rawDate = a.date || a._publishedAt || a.publishedAt || '';
  const formattedDate = typeof rawDate === 'string' ? rawDate.split('T')[0] : '';

  return {
    id: obj.id || correctSlug,
    title: a.title || a.name || '',
    slug: correctSlug,
    description: a.description || '',
    image: finalImage,
    date: formattedDate,
    url: a.url || (correctSlug ? `/articles/${correctSlug}` : ''),
    views: a.views ?? null,
    source: a.source || autoSource,
  };
}

export async function GET() {
  try {
    const [allArticles, popularRaw] = await Promise.all([
      getAllArticles({ revalidate: 120 }),
      fetchFromStrapi('/api/populars?sort=date:desc&pagination[limit]=20&populate=*'),
    ]);

    const latest = allArticles.slice(0, 20).map(normalizeItem);

    const onRoad = allArticles
      .filter((article) => hasTagKeyword(article, 'iroads'))
      .slice(0, 20)
      .map(normalizeItem);

    const popular = popularRaw.map(normalizeItem);

    return NextResponse.json({
      latest,
      onRoad,
      popular,
    });
  } catch (err) {
    console.error('❌ sidebar-left API error:', err);
    return NextResponse.json(
      { latest: [], onRoad: [], popular: [] },
      { status: 500 }
    );
  }
}