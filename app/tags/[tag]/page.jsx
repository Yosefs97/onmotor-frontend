// app/tags/[tag]/page.jsx
'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import PageContainer from '@/components/PageContainer';
import ArticleCard from '@/components/ArticleCards/ArticleCard';

function safeDecode(raw) {
  try {
    return decodeURIComponent(raw || '');
  } catch {
    return raw || '';
  }
}

export default function TagPage() {
  const { tag } = useParams();
  const decodedTag = safeDecode(tag);

  const [articles, setArticles] = useState([]);
  const [displayTag, setDisplayTag] = useState(decodedTag.replace(/-/g, ' '));
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(10);

  useEffect(() => {
    let isMounted = true;
    setVisibleCount(10);
    setDisplayTag(decodedTag.replace(/-/g, ' '));

    (async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/tags?tag=${encodeURIComponent(decodedTag)}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Failed to fetch articles by tag');
        const json = await res.json();

        if (isMounted) {
          setArticles(Array.isArray(json.articles) ? json.articles : []);
          if (json.displayTag) setDisplayTag(json.displayTag);
        }
      } catch (err) {
        console.error('Error fetching articles by tag:', err);
        if (isMounted) setArticles([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [decodedTag]);

  const showMoreArticles = () => {
    setVisibleCount((prev) => prev + 10);
  };

  const visibleArticles = articles.slice(0, visibleCount);
  const hasMore = visibleCount < articles.length;

  const breadcrumbs = [
    { label: 'דף הבית', href: '/' },
    { label: 'אינדקס תגיות', href: '/tags' },
    { label: `תגית: ${displayTag}` },
  ];

  return (
    <PageContainer title={`כתבות עם תגית: ${displayTag}`} breadcrumbs={breadcrumbs}>
      <div className="space-y-6 min-h-[50vh]">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 w-full">
            <div className="animate-pulse">
              <img
                src="/OnMotorLogonoback.png"
                alt="טוען..."
                className="h-20 md:h-28 w-auto object-contain"
              />
            </div>
            <p className="mt-4 text-gray-400 text-sm animate-bounce">טוען תגיות...</p>
          </div>
        )}

        {!loading && articles.length === 0 && (
          <div className="text-center py-10 text-gray-500">
            <p className="text-xl font-bold">לא נמצאו כתבות</p>
          </div>
        )}

        {/* מובייל */}
        <div className="block md:hidden space-y-0.5">
          {visibleArticles.map((article) => (
            <Link
              key={article.id}
              href={article.href}
              prefetch={false}
              className="flex flex-row gap-0.5 border-b border-red-100 pb-1 last:border-0"
            >
              <div className="w-1/3 relative aspect-[4/3] flex-shrink-0">
                <Image
                  src={article.image}
                  alt={article.title}
                  fill
                  className="object-cover rounded-md"
                  sizes="(max-width: 768px) 33vw, 100vw"
                />
              </div>

              <div className="w-2/3 flex flex-col justify-start gap-1">
                <h3 className="text-sm font-bold leading-tight text-gray-900 line-clamp-2">
                  {article.headline}
                </h3>
                {article.displayDate && (
                  <span className="text-xs text-gray-400">{article.displayDate}</span>
                )}
                <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed mt-1">
                  {article.description}
                </p>
              </div>
            </Link>
          ))}
        </div>

        {/* דסקטופ */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 gap-0">
          {visibleArticles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>

        {/* כפתור טען עוד */}
        {!loading && hasMore && (
          <div className="flex justify-center pt-6">
            <button
              onClick={showMoreArticles}
              className="px-6 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-full text-sm font-medium transition-colors border border-gray-300 shadow-sm"
            >
              הצג עוד כתבות
            </button>
          </div>
        )}
      </div>
    </PageContainer>
  );
}