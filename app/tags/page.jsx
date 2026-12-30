// app/tags/page.jsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import PageContainer from '@/components/PageContainer';
import ArticleCard from '@/components/ArticleCards/ArticleCard';

const TAGS_PER_PAGE = 4;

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

export default function TagsIndex() {
  const [groupedArticles, setGroupedArticles] = useState({});
  const [sortedTags, setSortedTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(TAGS_PER_PAGE);

  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        setLoading(true);
        const res = await fetch('/api/tags?mode=index', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to fetch tags index');
        const json = await res.json();

        if (isMounted) {
          setGroupedArticles(json.groupedArticles || {});
          setSortedTags(Array.isArray(json.sortedTags) ? json.sortedTags : []);
        }
      } catch (err) {
        console.error('Error fetching tags index:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  const breadcrumbs = [
    { label: 'דף הבית', href: '/' },
    { label: 'אינדקס תגיות' },
  ];

  const visibleTags = sortedTags.slice(0, visibleCount);

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + TAGS_PER_PAGE);
  };

  return (
    <PageContainer title="אינדקס תגיות" breadcrumbs={breadcrumbs}>
      <div className="space-y-8 min-h-[50vh] pb-10">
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

        {!loading && sortedTags.length === 0 && (
          <div className="text-center py-10 text-gray-500">
            <p className="text-xl font-bold">לא נמצאו תגיות פעילות</p>
          </div>
        )}

        {!loading && sortedTags.length > 0 && (
          <div className="bg-red-50 p-4 rounded-xl border border-red-200 mb-8 shadow-sm">
            <h3 className="text-sm font-bold text-red-900 mb-3">ניווט מהיר לפי נושאים:</h3>
            <div className="flex flex-wrap items-center text-sm text-red-900 divide-x divide-x-reverse divide-red-300 leading-loose">
              {sortedTags.map((tagName) => {
                const tagSlug = slugify(tagName);
                const count = groupedArticles[tagName]?.length || 0;
                return (
                  <Link
                    key={tagName}
                    href={`/tags/${tagSlug}`}
                    prefetch={false}
                    className="px-3 hover:text-[#e60000] hover:underline transition-all inline-block"
                  >
                    {tagName}
                    <span className="mr-1 text-red-700/70 font-normal">({count})</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {visibleTags.map((tagName) => {
          const articles = groupedArticles[tagName] || [];
          const previewArticles = articles.slice(0, 4);
          const tagSlug = slugify(tagName);

          return (
            <div key={tagName} className="border-b border-gray-200 pb-0 last:border-0 last:pb-0">
              <div className="flex justify-between items-end mb-1 border-r-4 border-[#e60000] pr-3">
                <h2 className="text-2xl font-bold text-gray-900">
                  <Link
                    href={`/tags/${tagSlug}`}
                    prefetch={false}
                    className="hover:text-[#e60000] transition-colors"
                  >
                    {tagName}
                  </Link>
                </h2>
                <Link
                  href={`/tags/${tagSlug}`}
                  prefetch={false}
                  className="text-sm text-gray-500 hover:text-[#e60000] font-medium"
                >
                  לכל הכתבות ({articles.length}) &larr;
                </Link>
              </div>

              {/* מובייל */}
              <div className="block md:hidden space-y-0.5">
                {previewArticles.map((article) => (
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
                        sizes="(max-width: 768px) 33vw"
                      />
                    </div>
                    <div className="w-2/3 flex flex-col justify-start gap-0">
                      <h3 className="text-sm font-bold leading-tight text-gray-900 line-clamp-2">
                        {article.headline}
                      </h3>
                      {article.displayDate && (
                        <span className="text-xs text-gray-400 mt-0.5">
                          {article.displayDate}
                        </span>
                      )}
                      <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed mt-0.5">
                        {article.description}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>

              {/* דסקטופ */}
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-0">
                {previewArticles.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            </div>
          );
        })}

        {!loading && visibleCount < sortedTags.length && (
          <div className="flex justify-center pt-0.5">
            <button
              onClick={handleLoadMore}
              className="px-8 py-3 bg-[#e60000] text-white font-bold rounded-full shadow-md hover:bg-red-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
            >
              הצג עוד נושאים ({sortedTags.length - visibleCount} נותרו)
            </button>
          </div>
        )}
      </div>
    </PageContainer>
  );
}