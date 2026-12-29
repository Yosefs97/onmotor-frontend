// app/articles/[slug]/page.jsx

export const revalidate = 180; // רענון כתבה כל 3 דקות

import Script from "next/script";
import PageContainer from "@/components/PageContainer";
import ArticleHeader from "@/components/ArticleHeader";
import SimpleKeyValueTable from "@/components/SimpleKeyValueTable";
import Tags from "@/components/Tags";
import SimilarArticles from "@/components/SimilarArticles";
import { notFound } from "next/navigation";
import CommentsSection from "@/components/CommentsSection";
import Gallery from "@/components/Gallery";
import { labelMap } from "@/utils/labelMap";
import InlineImage from "@/components/InlineImage";
import EmbedContent from "@/components/EmbedContent";
import ScrollToTableButton from "@/components/ScrollToTableButton";
import ScrollToGalleryButton from "@/components/ScrollToGalleryButton";
import ScrollToCommentsButton from "@/components/ScrollToCommentsButton";
import { fixRelativeImages, resolveImageUrl } from "@/lib/fixArticleImages";
import { getArticleImage } from "@/lib/getArticleImage";
import ArticleShareBottom from "@/components/ArticleShareBottom";
import AudioPlayer from "@/components/AudioPlayer";
import { getBrandedUrl } from "@/utils/cloudinary";
import SafeHydration from "@/components/SafeHydration";
import { getArticleBySlug, getSimilarArticlesUnified } from "@/lib/articles";

const SITE_URL = "https://www.onmotormedia.com";
const PLACEHOLDER_IMG = "/default-image.jpg";

function safeDecodeSlug(rawSlug) {
  try {
    return decodeURIComponent(rawSlug);
  } catch {
    return rawSlug;
  }
}

function normalizeHref(href) {
  if (!href) return "#";
  if (/^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")) {
    return href;
  }
  return href.startsWith("/") ? href : `/${href}`;
}

function isExternal(href) {
  return /^https?:\/\//i.test(href);
}

function renderMarks(text, node) {
  let t = text ?? "";
  if (node?.bold) t = `<strong>${t}</strong>`;
  if (node?.italic) t = `<em>${t}</em>`;
  if (node?.underline) t = `<u>${t}</u>`;
  return t;
}

function toHtmlFromStrapiChildren(children) {
  if (!Array.isArray(children)) return "";
  return children
    .map((node) => {
      if (node?.type === "link" || node?.url) {
        const href = normalizeHref(node.url || "#");
        const inner = node.children?.length
          ? toHtmlFromStrapiChildren(node.children)
          : renderMarks(node.text || "", node);
        const target = isExternal(href) ? "_blank" : "_self";
        const rel = isExternal(href) ? "noopener noreferrer" : "";
        return `<a href="${href}" target="${target}" rel="${rel}" class="text-blue-600 underline hover:text-blue-800">${inner}</a>`;
      }
      if (typeof node?.text === "string") return renderMarks(node.text, node);
      if (node?.children?.length) return toHtmlFromStrapiChildren(node.children);
      return "";
    })
    .join("");
}

function stripHtmlAndEntities(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/<[^>]*>?/gm, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/#{1,6}\s?/g, "")
    .replace(/\*\*/g, "")
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

// ===================================================================
//          פונקציית המרת טבלת Markdown ל-HTML (כולל תיקון BR)
// ===================================================================
function parseMarkdownTable(text) {
  let cleanText = text.replace(/<br\s*\/?>/gi, "\n");
  const lines = cleanText
    .trim()
    .split("\n")
    .filter((line) => line.trim() !== "");

  if (lines.length < 3) return null;
  if (!lines[1].includes("---")) return null;

  try {
    const headers = lines[0]
      .split("|")
      .map((h) => h.trim())
      .filter((h) => h !== "");
    const rows = lines
      .slice(2)
      .map((line) =>
        line
          .split("|")
          .map((c) => c.trim())
          .filter((c) => c !== "")
      )
      .filter((row) => row.length > 0);

    let html = `<div class="overflow-x-auto my-4 border border-gray-300 rounded-lg shadow-sm">
      <table class="w-full text-right border-collapse">
        <thead class="bg-gray-100">
          <tr>`;

    headers.forEach((header) => {
      const headerContent = header.replace(/\*\*(.*?)\*\*/g, "$1");
      html += `<th class="px-4 py-2 border-b border-gray-300 font-bold text-gray-900">${headerContent}</th>`;
    });

    html += `</tr></thead><tbody>`;

    rows.forEach((row, rowIndex) => {
      html += `<tr class="${rowIndex % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100">`;
      row.forEach((cell) => {
        const cellContent = cell.replace(/\*\*(.*?)\*\*/g, "<b>$1</b>");
        html += `<td class="px-4 py-2 border-b border-gray-200 text-gray-800">${cellContent}</td>`;
      });
      html += `</tr>`;
    });

    html += `</tbody></table></div>`;
    return html;
  } catch (e) {
    console.error("Failed to parse markdown table", e);
    return null;
  }
}

// מחזירה מערך פסקאות (Segments) לנגן השמע (תומך גם ב-Shopify HTML וגם ב-Strapi Blocks)
function getTextSegmentsForAudio(content) {
  if (!content) return [];

  const segments = [];
  const isPureUrl = (text) => /^https?:\/\/\S+$/i.test(text);

  const pushClean = (raw) => {
    const clean = stripHtmlAndEntities(raw);
    if (clean && !isPureUrl(clean)) segments.push(clean);
  };

  // מקרה 1: התוכן הוא מערך (בלוקי HTML משופיפי או Strapi blocks)
  if (Array.isArray(content)) {
    content.forEach((block) => {
      if (!block) return;
      if (typeof block === "string") {
        pushClean(block);
      } else if (
        (block.type === "paragraph" || block.type === "heading") &&
        Array.isArray(block.children)
      ) {
        const text = block.children
          .map((child) =>
            child?.text ||
            (Array.isArray(child?.children)
              ? child.children.map((c) => c?.text || "").join("")
              : "")
          )
          .join(" ");
        pushClean(text);
      }
    });
  }
  // מקרה 2: התוכן הוא מחרוזת
  else if (typeof content === "string") {
    content.split("\n\n").forEach((seg) => pushClean(seg));
  }

  return segments;
}

// ===================================================================
//                           Generate Metadata
// ===================================================================
export async function generateMetadata({ params }) {
  try {
    const resolvedParams = await params;
    const decodedSlug = safeDecodeSlug(resolvedParams.slug);
    const safeSlug = encodeURIComponent(decodedSlug);

    const article = await getArticleBySlug(resolvedParams.slug, { revalidate: 3600 });
    if (!article) return {};

    const title = article.title || "OnMotor Media";
    const description =
      article.headline ||
      article.description ||
      article.subdescription ||
      "כתבה מתוך מגזין OnMotor Media";

    let finalImageUrl = null;
    const imageAttributes = article.image?.data?.attributes;
    if (imageAttributes) {
      if (imageAttributes.url?.includes("cloudinary")) {
        finalImageUrl = imageAttributes.url;
      } else if (imageAttributes.formats?.medium?.url) {
        finalImageUrl = imageAttributes.formats.medium.url;
      } else if (imageAttributes.formats?.small?.url) {
        finalImageUrl = imageAttributes.formats.small.url;
      } else {
        finalImageUrl = imageAttributes.url;
      }
    }

    if (!finalImageUrl) {
      finalImageUrl = getArticleImage(article);
    }

    if (finalImageUrl && !finalImageUrl.startsWith("http")) {
      finalImageUrl = resolveImageUrl(finalImageUrl);
    }

    // עבור Cloudinary מוסיף לוגו; עבור Shopify מחזיר את הלינק כמו שהוא
    finalImageUrl = getBrandedUrl(finalImageUrl);

    if (!finalImageUrl) {
      finalImageUrl = `${SITE_URL}${PLACEHOLDER_IMG}`;
    }

    return {
      title: `${title} | OnMotor Media`,
      description,
      alternates: { canonical: `${SITE_URL}/articles/${safeSlug}` },
      openGraph: {
        title,
        description,
        type: "article",
        locale: "he_IL",
        url: `${SITE_URL}/articles/${safeSlug}`,
        siteName: "OnMotor Media",
        images: [{ url: finalImageUrl, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [finalImageUrl],
      },
    };
  } catch (err) {
    console.error("⚠️ Metadata generation error:", err);
    return {};
  }
}

// ===================================================================
//                           ArticlePage Component
// ===================================================================
export default async function ArticlePage({ params, searchParams }) {
  const resolvedParams = await params;
  // קבלת searchParams למניעת קריסת Hydration כשפייסבוק מזריקה פרמטרים
  const sParams = await searchParams;
  void sParams;

  const rawArticle = await getArticleBySlug(resolvedParams.slug, { revalidate: 180 });
  if (!rawArticle) return notFound();
  const data = rawArticle;

  const realIdentifier = data.href || data.slug;
  const similarArticlesData = await getSimilarArticlesUnified(
    realIdentifier,
    data.category
  );

  const galleryItems = data.gallery?.data
    ? data.gallery.data.map((item) => item.attributes)
    : data.gallery || [];

  const gallery = galleryItems.map((img) => ({
    src: getBrandedUrl(resolveImageUrl(img.url)),
    alt: img.alternativeText || "תמונה מהגלריה",
  }));

  const externalImageUrls = Array.isArray(data.externalImageUrls)
    ? data.externalImageUrls
    : data.externalImageUrls
    ? [data.externalImageUrls]
    : [];

  const externalMediaUrl = data.externalMediaUrl || null;

  let mainImage = PLACEHOLDER_IMG;
  let mainImageAlt = "תמונה ראשית";

  // בשופיפי יש עדיפות ל-Featured Image; ב-Strapi נשמרת העדיפות המקורית לגלריה
  if (data._source === "shopify") {
    if (data.image?.data?.attributes?.url) {
      mainImage = resolveImageUrl(data.image.data.attributes.url);
      mainImageAlt = data.image.data.attributes.alternativeText || "תמונה ראשית";
    } else if (galleryItems?.length > 0 && galleryItems[0]?.url) {
      mainImage = resolveImageUrl(galleryItems[0].url);
      mainImageAlt = galleryItems[0].alternativeText || "תמונה ראשית";
    } else if (
      Array.isArray(data.external_media_links) &&
      data.external_media_links.length > 0 &&
      typeof data.external_media_links[0] === "string" &&
      data.external_media_links[0].startsWith("http")
    ) {
      mainImage = resolveImageUrl(data.external_media_links[0].trim());
      mainImageAlt = "תמונה ראשית מהמדיה החיצונית";
    }
  } else {
    if (galleryItems?.length > 0 && galleryItems[0]?.url) {
      mainImage = resolveImageUrl(galleryItems[0].url);
      mainImageAlt = galleryItems[0].alternativeText || "תמונה ראשית";
    } else if (data.image?.data?.attributes?.url) {
      mainImage = resolveImageUrl(data.image.data.attributes.url);
      mainImageAlt = data.image.data.attributes.alternativeText || "תמונה ראשית";
    } else if (
      Array.isArray(data.external_media_links) &&
      data.external_media_links.length > 1 &&
      typeof data.external_media_links[1] === "string" &&
      data.external_media_links[1].startsWith("http")
    ) {
      mainImage = resolveImageUrl(data.external_media_links[1].trim());
      mainImageAlt = "תמונה ראשית מהמדיה החיצונית";
    } else if (
      Array.isArray(data.external_media_links) &&
      data.external_media_links.length > 0 &&
      typeof data.external_media_links[0] === "string" &&
      data.external_media_links[0].startsWith("http")
    ) {
      mainImage = resolveImageUrl(data.external_media_links[0].trim());
      mainImageAlt = "תמונה ראשית מהמדיה החיצונית";
    }
  }

  // עבור Cloudinary מוסיף לוגו; עבור Shopify מחזיר את הלינק כמו שהוא
  mainImage = getBrandedUrl(mainImage);

  const normalizedTableData =
    data.tableData &&
    typeof data.tableData === "object" &&
    Object.keys(data.tableData).length > 0
      ? data.tableData
      : null;

  const article = {
    title: data.title || "כתבה ללא כותרת",
    description: data.description || "",
    image: mainImage,
    imageAlt: mainImageAlt,
    author: data.author || "מערכת OnMotor",
    date: data.date || "2025-06-22",
    time: data.time || "10:00",
    tags: data.tags || [],
    content: data.content || "",
    tableData: normalizedTableData,
    href: `/articles/${data.href || resolvedParams.slug}`,
    category: data.category || "general",
    subcategory: Array.isArray(data.subcategory)
      ? data.subcategory[0]
      : data.subcategory,
    values: Array.isArray(data.Values)
      ? data.Values
      : data.Values
      ? [data.Values]
      : [],
    headline: data.headline || data.title,
    subdescription: data.subdescription || "",
    slug: resolvedParams.slug,
    gallery,
    externalImageUrls,
    externalMediaUrl,
    external_media_links: data.external_media_links || [],
    font_family: data.font_family || "Heebo, sans-serif",
  };

  const audioSegments = getTextSegmentsForAudio(article.content);
  const articleBodyPlain = audioSegments.join(" ").substring(0, 500);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}/articles/${article.slug}`,
    },
    headline: article.title,
    description: article.description || article.subdescription || "",
    image: [article.image],
    author: {
      "@type": "Person",
      name: article.author || "צוות OnMotor",
    },
    publisher: {
      "@type": "Organization",
      name: "OnMotor Media",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/OnMotorLogonoback.png`,
      },
    },
    datePublished: data._publishedAt || article.date,
    dateModified: data._publishedAt || article.date,
    inLanguage: "he-IL",
    articleSection: article.category,
    keywords: (article.tags || []).join(", "),
    articleBody: articleBodyPlain,
  };

  const breadcrumbs = [{ label: "דף הבית", href: "/" }];
  if (article.category) {
    breadcrumbs.push({
      label: labelMap[article.category] || article.category,
      href: `/${article.category}`,
    });
  }
  if (article.subcategory) {
    breadcrumbs.push({
      label: labelMap[article.subcategory] || article.subcategory,
      href: `/${article.category}/${article.subcategory}`,
    });
  }
  if (article.values?.length > 0) {
    const valueKey = article.values[0];
    breadcrumbs.push({
      label: labelMap[valueKey] || valueKey,
      href: `/${article.category}/${article.subcategory}/${valueKey}`,
    });
  }
  breadcrumbs.push({ label: article.title });

  // ===================================================================
  //          טיפול בטקסט + תמונות + טבלאות (Strapi + Shopify HTML)
  // ===================================================================
  const renderParagraph = (block, i) => {
    if (!block) return null;

    // 0. בלוק טבלה ייעודי (JSON)
    if (block.__component === "shared.table-block" || block.type === "table") {
      return <SimpleKeyValueTable key={i} data={block.tableData} />;
    }

    // 1. בלוק מחרוזת (טקסט רגיל, URL, Markdown Table או HTML משופיפי)
    if (typeof block === "string") {
      let cleanText = fixRelativeImages(block.trim());
      if (!cleanText) return null;

      // בדיקה אם מדובר ב-Markdown Table (לפני בדיקת HTML בגלל תגי <br/>)
      if (cleanText.includes("|") && cleanText.includes("---")) {
        const tableHtml = parseMarkdownTable(cleanText);
        if (tableHtml) {
          return <div key={i} dangerouslySetInnerHTML={{ __html: tableHtml }} />;
        }
      }

      const hasHTMLTags = /<\/?[a-z][\s\S]*>/i.test(cleanText);

      // HTML שמגיע משופיפי (או מ-Strapi) — לא חותכים לפי "|" כדי לא לקטוע טקסט
      if (hasHTMLTags) {
        return (
          <div
            key={i}
            id={`article-para-${i}`}
            className="article-text overflow-x-auto text-gray-800 text-[18px] leading-relaxed transition-colors duration-300 rounded-lg [&_p]:mb-3 [&_h2]:font-bold [&_h2]:text-2xl [&_h2]:text-gray-900 [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:font-bold [&_h3]:text-xl [&_h3]:text-gray-900 [&_h3]:mt-4 [&_h3]:mb-2 [&_ul]:my-3 [&_ul]:pr-6 [&_ul]:list-disc [&_ul]:space-y-1 [&_ol]:my-3 [&_ol]:pr-6 [&_ol]:list-decimal [&_ol]:space-y-1 [&_a]:text-blue-600 [&_a]:underline [&_a:hover]:text-blue-800 [&_blockquote]:border-r-4 [&_blockquote]:border-gray-300 [&_blockquote]:pr-4 [&_blockquote]:my-3 [&_blockquote]:text-gray-600 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_img]:my-4 [&_img]:mx-auto [&_iframe]:max-w-full [&_iframe]:my-4 [&_iframe]:mx-auto [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_th]:px-4 [&_th]:py-2 [&_th]:border-b [&_th]:border-gray-300 [&_th]:bg-gray-100 [&_th]:font-bold [&_th]:text-right [&_td]:px-4 [&_td]:py-2 [&_td]:border-b [&_td]:border-gray-200 [&_td]:text-right"
            dangerouslySetInnerHTML={{ __html: cleanText }}
          />
        );
      }

      let caption = "";
      if (cleanText.includes("|")) {
        const parts = cleanText.split("|");
        cleanText = parts[0].trim();
        caption = parts.slice(1).join("|").trim();
      }

      const urlMatch = cleanText.match(/https?:\/\/[^\s]+/);
      if (urlMatch) {
        const url = urlMatch[0].trim();
        if (/\.(jpg|jpeg|png|gif|webp)$/i.test(url)) {
          return (
            <InlineImage
              key={i}
              src={getBrandedUrl(url)}
              alt="תמונה מתוך הכתבה"
              caption={caption}
            />
          );
        }
        if (
          /(youtube\.com|youtu\.be|facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com)/i.test(
            url
          )
        ) {
          return <EmbedContent key={i} url={url} />;
        }
        return (
          <p key={i} className="article-text text-blue-600 underline">
            <a href={url} target="_blank" rel="noopener noreferrer">
              {url}
            </a>
          </p>
        );
      }

      return (
        <p
          key={i}
          id={`article-para-${i}`}
          className="article-text text-gray-800 text-[18px] leading-relaxed transition-colors duration-300 rounded-lg"
          dangerouslySetInnerHTML={{
            __html: cleanText.replace(/\n/g, "<br/>"),
          }}
        />
      );
    }

    // 2. בלוק פסקה (Strapi Block Object)
    if (block.type === "paragraph" && block.children) {
      let html = toHtmlFromStrapiChildren(block.children);
      html = fixRelativeImages(html);

      if (html.includes("|") && html.includes("---")) {
        const tableHtml = parseMarkdownTable(html);
        if (tableHtml) {
          return <div key={i} dangerouslySetInnerHTML={{ __html: tableHtml }} />;
        }
      }

      let caption = "";
      const isLikelyTable = html.includes("|") && html.includes("---");

      if (!isLikelyTable && html.includes("|") && html.match(/https?:\/\/[^\s"']+/)) {
        const parts = html.split("|");
        html = parts[0].trim();
        caption = parts.slice(1).join("|").trim();
      }

      const urlMatch = html.match(/https?:\/\/[^\s"']+/);
      if (urlMatch) {
        let url = urlMatch[0];
        url = url.replace(/<[^>]*>/g, "");
        if (/\.(jpg|jpeg|png|gif|webp)$/i.test(url)) {
          return (
            <InlineImage
              key={i}
              src={getBrandedUrl(url)}
              alt="תמונה מתוך הכתבה"
              caption={caption}
            />
          );
        }
        if (
          /(youtube\.com|youtu\.be|facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com)/i.test(
            url
          )
        ) {
          return <EmbedContent key={i} url={url} />;
        }
      }

      return (
        <p
          key={i}
          id={`article-para-${i}`}
          className="article-text text-gray-800 text-[18px] leading-relaxed transition-colors duration-300 rounded-lg"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    if (block.type === "list") {
      const isOrdered = block.format === "ordered";
      const Tag = isOrdered ? "ol" : "ul";
      return (
        <Tag
          key={i}
          dir="rtl"
          className={`my-3 pr-6 space-y-1 text-[18px] text-gray-800 leading-relaxed ${
            isOrdered ? "list-decimal" : "list-disc"
          }`}
        >
          {block.children?.map((item, idx) => {
            const html = toHtmlFromStrapiChildren(item.children || []);
            return (
              <li
                key={idx}
                dangerouslySetInnerHTML={{
                  __html: fixRelativeImages(html),
                }}
              />
            );
          })}
        </Tag>
      );
    }

    if (block.type === "heading") {
      const level = block.level || 2;
      const Tag = `h${Math.min(level, 3)}`;
      const text = block.children?.map((c) => c.text).join("") || "";
      return (
        <Tag
          key={i}
          className="font-bold text-2xl text-gray-900 mt-4 mb-2"
          dangerouslySetInnerHTML={{ __html: fixRelativeImages(text) }}
        />
      );
    }

    if (block.type === "image") {
      const imageData =
        block.image?.data?.attributes || block.image?.attributes || block.image;
      if (!imageData?.url) return null;
      const alt = imageData.alternativeText || "תמונה מתוך הכתבה";
      const caption = imageData.caption || "";
      const src = resolveImageUrl(imageData.url);
      const brandedSrc = getBrandedUrl(src);

      return <InlineImage key={i} src={brandedSrc} alt={alt} caption={caption} />;
    }

    return null;
  };

  const paragraphs = Array.isArray(article.content)
    ? article.content
    : typeof article.content === "string"
    ? article.content.split("\n\n")
    : [];

  return (
    <>
      <Script
        id="structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PageContainer title={article.title} breadcrumbs={breadcrumbs}>
        <div
          className="mx-auto max-w-[740px] space-y-0.5 text-right leading-relaxed text-base text-gray-800 px-2"
          style={{ fontFamily: article.font_family }}
          suppressHydrationWarning={true}
        >
          <ArticleHeader
            author={article.author}
            date={article.date}
            time={article.time}
            image={article.image}
            imageAlt={article.imageAlt}
            title={article.headline}
            subdescription={article.subdescription}
            tags={article.tags}
          />

          <SafeHydration>
            <div className="mb-6 mt-2">
              <AudioPlayer segments={audioSegments} authorName={article.author} />
            </div>
          </SafeHydration>

          {article.description && (
            <p className="font-bold text-2xl text-gray-600">{article.description}</p>
          )}

          <div className="article-content" suppressHydrationWarning={true}>
            {paragraphs.map(renderParagraph)}
          </div>

          {article.tableData && (
            <div className="article-table-section">
              <SimpleKeyValueTable data={article.tableData} />
            </div>
          )}

          {(article.gallery.length > 0 ||
            article.externalImageUrls.length > 0 ||
            (article.external_media_links &&
              article.external_media_links.length > 0)) && (
            <div className="article-gallery-section mt-10 mb-8">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6 border-r-4 border-red-600 pr-3">
                גלריית תמונות
              </h2>

              <Gallery
                images={article.gallery}
                externalImageUrls={article.externalImageUrls}
                externalMediaUrl={article.externalMediaUrl}
                external_media_links={article.external_media_links}
              />
            </div>
          )}

          <div className="w-full flex justify-end relative my-1">
            <ArticleShareBottom />
          </div>

          <SafeHydration>
            <div className="comments-section">
              <CommentsSection articleUrl={`${SITE_URL}${article.href}`} />
            </div>
          </SafeHydration>

          <Tags tags={article.tags} />

          <div className="similar-articles-section">
            <SimilarArticles articles={similarArticlesData} />
          </div>
        </div>
      </PageContainer>
      <ScrollToTableButton />
      <ScrollToGalleryButton />
      <ScrollToCommentsButton />
    </>
  );
}