// lib/articles.js
import { sfFetch } from '@/lib/shopify';

const BLOG_HANDLE = 'news';
const STRAPI_API_URL =
  process.env.STRAPI_API_URL || process.env.NEXT_PUBLIC_STRAPI_API_URL;

const SOCIAL_URL_RE =
  /^https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be|facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com)\/\S+$/i;

const ARTICLE_FIELDS = `
  fragment MagazineArticleFields on Article {
    id
    handle
    title
    excerpt
    contentHtml
    publishedAt
    tags
    image {
      url(transform: { maxWidth: 1200, preferredContentType: WEBP })
      altText
      width
      height
    }
    metafields(identifiers: [
      { namespace: "custom", key: "headline" },
      { namespace: "custom", key: "subdescription" },
      { namespace: "custom", key: "category" },
      { namespace: "custom", key: "subcategory" },
      { namespace: "custom", key: "values" },
      { namespace: "custom", key: "tags_txt" },
      { namespace: "custom", key: "display" },
      { namespace: "custom", key: "priority" },
      { namespace: "custom", key: "table_data" },
      { namespace: "custom", key: "gallery" },
      { namespace: "custom", key: "external_media_links" },
      { namespace: "custom", key: "author" }
    ]) {
      key
      value
      type
      references(first: 20) {
        nodes {
          ... on MediaImage {
            id
            image {
              url(transform: { maxWidth: 1600, preferredContentType: WEBP })
              altText
              width
              height
            }
          }
        }
      }
    }
  }
`;

const GET_ARTICLE_BY_HANDLE_QUERY = `
  ${ARTICLE_FIELDS}
  query GetMagazineArticle($blogHandle: String!, $handle: String!) {
    blog(handle: $blogHandle) {
      articleByHandle(handle: $handle) {
        ...MagazineArticleFields
      }
    }
  }
`;

const GET_ARTICLES_QUERY = `
  ${ARTICLE_FIELDS}
  query GetMagazineArticles($blogHandle: String!, $first: Int!, $after: String) {
    blog(handle: $blogHandle) {
      articles(first: $first, after: $after, sortKey: PUBLISHED_AT, reverse: true) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          ...MagazineArticleFields
        }
      }
    }
  }
`;

const GET_ARTICLES_SITEMAP_QUERY = `
  query GetMagazineArticlesSitemap($blogHandle: String!, $first: Int!, $after: String) {
    blog(handle: $blogHandle) {
      articles(first: $first, after: $after, sortKey: PUBLISHED_AT, reverse: true) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          handle
          publishedAt
        }
      }
    }
  }
`;

function parseJsonSafe(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function parseListMetafield(raw) {
  if (raw === null || raw === undefined || raw === '') return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw !== 'string') return [raw];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [parsed];
    } catch {
      // ממשיך לפיצול רגיל לפי פסיקים אם ה-JSON לא תקין
    }
  }
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function decodeBasicEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractStandaloneEmbedUrl(blockHtml) {
  const trimmed = blockHtml.trim();
  if (!/^<p\b/i.test(trimmed)) return null;

  const textOnly = decodeBasicEntities(trimmed.replace(/<[^>]+>/g, '').trim());
  if (SOCIAL_URL_RE.test(textOnly)) return textOnly;

  const anchorMatch = trimmed.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/i);
  if (anchorMatch) {
    const href = decodeBasicEntities(anchorMatch[1].trim());
    if (SOCIAL_URL_RE.test(href) && textOnly.length <= href.length + 5) {
      return href;
    }
  }
  return null;
}

function splitHtmlIntoBlocks(html) {
  if (!html || typeof html !== 'string') return [];

  const blockRegex =
    /<(table|ul|ol|blockquote|pre|figure|iframe|h[1-6]|p|div)\b[^>]*>[\s\S]*?<\/\1>/gi;

  const blocks = [];
  let lastIndex = 0;
  let match;

  while ((match = blockRegex.exec(html)) !== null) {
    const before = html.slice(lastIndex, match.index).trim();
    if (before) blocks.push(before);

    const block = match[0].trim();
    if (block) {
      const stripped = block
        .replace(/<br\s*\/?>/gi, '')
        .replace(/&nbsp;/gi, '')
        .replace(/<[^>]+>/g, '')
        .trim();
      const hasMedia = /<(img|iframe|video|table)\b/i.test(block);
      if (stripped || hasMedia) {
        const embedUrl = extractStandaloneEmbedUrl(block);
        blocks.push(embedUrl || block);
      }
    }
    lastIndex = match.index + match[0].length;
  }

  const tail = html.slice(lastIndex).trim();
  if (tail) blocks.push(tail);

  return blocks;
}

function formatPublishedAt(isoString) {
  if (!isoString) return { date: '', time: '' };
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };

  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);

  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);

  return { date, time };
}

function normalizeShopifyArticle(node) {
  if (!node) return null;

  const meta = {};
  if (Array.isArray(node.metafields)) {
    for (const mf of node.metafields) {
      if (!mf || !mf.key) continue;
      meta[mf.key] = mf;
    }
  }

  const galleryNodes =
    meta.gallery?.references?.nodes?.filter((n) => n?.image?.url) || [];

  const galleryData = galleryNodes.map((n, idx) => ({
    id: n.id || `shopify-img-${idx}`,
    attributes: {
      url: n.image.url,
      alternativeText: n.image.altText || node.title || 'תמונה מהגלריה',
      width: n.image.width,
      height: n.image.height,
    },
  }));

  const imageField = node.image?.url
    ? {
        data: {
          attributes: {
            url: node.image.url,
            alternativeText: node.image.altText || node.title || 'תמונה ראשית',
            width: node.image.width,
            height: node.image.height,
          },
        },
      }
    : { data: null };

  const external_media_links = parseListMetafield(meta.external_media_links?.value);
  const subcategory = parseListMetafield(meta.subcategory?.value);
  const Values = parseListMetafield(meta.values?.value);

  const tableDataRaw = parseJsonSafe(meta.table_data?.value, null);
  const tableData =
    tableDataRaw &&
    typeof tableDataRaw === 'object' &&
    Object.keys(tableDataRaw).length > 0
      ? tableDataRaw
      : null;

  const displayRaw = parseJsonSafe(meta.display?.value, {});
  const display = displayRaw && typeof displayRaw === 'object' ? displayRaw : {};

  // הפרדה קשיחה: tags לשימוש ציבורי, tags_txt אך ורק מה-Metafield לטיקר ול"בדרכים"
  const tags = Array.isArray(node.tags) ? node.tags : [];
  const tags_txt =
    typeof meta.tags_txt?.value === 'string' ? meta.tags_txt.value.trim() : '';

  const { date, time } = formatPublishedAt(node.publishedAt);

  return {
    id: node.id,
    _source: 'shopify',
    _publishedAt: node.publishedAt || null,
    title: node.title || 'כתבה ללא כותרת',
    slug: node.handle,
    href: node.handle,
    headline: meta.headline?.value || node.title || '',
    description: node.excerpt || '',
    subdescription: meta.subdescription?.value || '',
    category: meta.category?.value || 'general',
    subcategory,
    Values,
    display,
    priority:
      meta.priority?.value !== undefined && meta.priority?.value !== null
        ? Number(meta.priority.value)
        : null,
    author: meta.author?.value || 'OnMotor מערכת',
    date,
    time,
    tags,
    tags_txt,
    content: splitHtmlIntoBlocks(node.contentHtml),
    contentHtml: node.contentHtml || '',
    tableData,
    image: imageField,
    gallery: { data: galleryData },
    externalImageUrls: [],
    external_media_links,
  };
}

function getSortTime(article) {
  if (article._publishedAt) {
    const t = Date.parse(article._publishedAt);
    if (!Number.isNaN(t)) return t;
  }
  if (article.date) {
    const time = /^\d{2}:\d{2}/.test(article.time || '')
      ? article.time.slice(0, 5)
      : '00:00';
    const t = Date.parse(`${article.date}T${time}:00`);
    if (!Number.isNaN(t)) return t;
  }
  return 0;
}

export async function getShopifyArticleByHandle(handle, { revalidate = 180 } = {}) {
  if (!handle) return null;
  const res = await sfFetch(
    GET_ARTICLE_BY_HANDLE_QUERY,
    { blogHandle: BLOG_HANDLE, handle: handle.toLowerCase() },
    { revalidate }
  );
  if (res.error) return null;
  const node = res.data?.data?.blog?.articleByHandle;
  return normalizeShopifyArticle(node);
}

export async function getShopifyArticles({ revalidate = 180, maxPages = 5 } = {}) {
  const allNodes = [];
  let after = null;

  for (let page = 0; page < maxPages; page++) {
    const res = await sfFetch(
      GET_ARTICLES_QUERY,
      { blogHandle: BLOG_HANDLE, first: 100, after },
      { revalidate }
    );
    if (res.error) break;

    const conn = res.data?.data?.blog?.articles;
    if (!conn?.nodes) break;

    allNodes.push(...conn.nodes);
    if (!conn.pageInfo?.hasNextPage || !conn.pageInfo?.endCursor) break;
    after = conn.pageInfo.endCursor;
  }

  return allNodes.map(normalizeShopifyArticle).filter(Boolean);
}

export async function getShopifyArticlesForSitemap({
  revalidate = 3600,
  maxPages = 20,
} = {}) {
  const items = [];
  let after = null;

  for (let page = 0; page < maxPages; page++) {
    const res = await sfFetch(
      GET_ARTICLES_SITEMAP_QUERY,
      { blogHandle: BLOG_HANDLE, first: 250, after },
      { revalidate }
    );
    if (res.error) break;

    const conn = res.data?.data?.blog?.articles;
    if (!conn?.nodes) break;

    for (const node of conn.nodes) {
      if (node?.handle) {
        items.push({
          slug: node.handle,
          lastmod: node.publishedAt || new Date().toISOString(),
        });
      }
    }

    if (!conn.pageInfo?.hasNextPage || !conn.pageInfo?.endCursor) break;
    after = conn.pageInfo.endCursor;
  }

  return items;
}

async function getStrapiArticleBySlug(decodedSlug, { revalidate = 180 } = {}) {
  if (!STRAPI_API_URL) return null;
  try {
    const res = await fetch(
      `${STRAPI_API_URL}/api/articles?filters[$or][0][href][$eq]=${encodeURIComponent(
        decodedSlug
      )}&filters[$or][1][slug][$eq]=${encodeURIComponent(decodedSlug)}&populate=*`,
      { next: { revalidate } }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const item = json.data?.[0];
    return item ? { ...item, _source: 'strapi' } : null;
  } catch (err) {
    console.error('Strapi fallback article fetch error:', err);
    return null;
  }
}

async function getStrapiArticles({ revalidate = 180 } = {}) {
  if (!STRAPI_API_URL) return [];
  try {
    const res = await fetch(
      `${STRAPI_API_URL}/api/articles?populate=*&pagination[pageSize]=100&sort[0]=date:desc`,
      { next: { revalidate } }
    );
    if (!res.ok) return [];
    const json = await res.json();
    return (json.data || []).map((item) => ({ ...item, _source: 'strapi' }));
  } catch (err) {
    console.error('Strapi fallback list fetch error:', err);
    return [];
  }
}

export async function getArticleBySlug(rawSlug, { revalidate = 180 } = {}) {
  let decodedSlug = rawSlug;
  try {
    decodedSlug = decodeURIComponent(rawSlug);
  } catch {
    decodedSlug = rawSlug;
  }

  const shopifyArticle = await getShopifyArticleByHandle(decodedSlug, { revalidate });
  if (shopifyArticle) return shopifyArticle;

  return getStrapiArticleBySlug(decodedSlug, { revalidate });
}

export async function getAllArticles({ revalidate = 180 } = {}) {
  const [shopifyList, strapiList] = await Promise.all([
    getShopifyArticles({ revalidate }),
    getStrapiArticles({ revalidate }),
  ]);

  const byKey = new Map();

  for (const item of strapiList) {
    const key = (item.href || item.slug || '').toLowerCase();
    if (key) byKey.set(key, item);
  }
  for (const item of shopifyList) {
    const key = (item.href || item.slug || '').toLowerCase();
    if (key) byKey.set(key, item);
  }

  return Array.from(byKey.values()).sort((a, b) => getSortTime(b) - getSortTime(a));
}

export async function getSimilarArticlesUnified(
  currentSlugOrHref,
  category,
  limit = 9
) {
  if (!category) return [];
  const currentKey = String(currentSlugOrHref || '').toLowerCase();
  const all = await getAllArticles({ revalidate: 3600 });
  return all
    .filter((a) => {
      const key = (a.href || a.slug || '').toLowerCase();
      return a.category === category && key !== currentKey;
    })
    .slice(0, limit);
}