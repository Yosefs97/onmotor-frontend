// components/TagsBox.jsx
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FaChevronDown, FaChevronUp, FaArrowLeft } from 'react-icons/fa';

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

export default function TagsBox() {
  const [tags, setTags] = useState([]);
  const [visibleCount, setVisibleCount] = useState(20);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const res = await fetch('/api/tags', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to fetch tags');
        const json = await res.json();

        if (isMounted && Array.isArray(json.tags)) {
          setTags(json.tags);
        }
      } catch (err) {
        console.error('Error loading TagsBox:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (visibleCount > 20) {
      setTimeout(() => {
        window.scrollTo({
          top: document.body.scrollHeight,
          behavior: 'smooth',
        });
      }, 100);
    }
  }, [visibleCount]);

  const handleShowMore = () => {
    setVisibleCount((prev) => prev + 15);
  };

  const handleCollapse = () => {
    setVisibleCount(20);
  };

  if (!loading && tags.length === 0) return null;

  const visibleTags = tags.slice(0, visibleCount);
  const isExpanded = visibleCount > 20;
  const hasMore = visibleCount < tags.length;

  return (
    <div className="bg-white shadow-md rounded-md overflow-hidden relative mb-4">
      <div className="bg-red-600 text-white font-bold text-lg px-3 py-2 flex justify-between items-center">
        <span>אינדקס תגיות</span>

        <div className="flex items-center gap-2">
          {isExpanded && (
            <button
              onClick={handleCollapse}
              className="text-white hover:bg-red-700 rounded-full p-1.5 text-xs transition-colors"
              title="סגור תצוגה"
            >
              <FaChevronUp />
            </button>
          )}

          <Link
            href="/tags"
            prefetch={false}
            className="text-white hover:bg-red-700 rounded-full p-1.5 text-sm transition-colors"
            title="לכל התגיות"
          >
            <FaArrowLeft />
          </Link>
        </div>
      </div>

      <div className="p-3">
        {loading ? (
          <div className="text-center text-gray-400 text-sm">טוען...</div>
        ) : (
          <>
            <div className="flex flex-wrap text-sm leading-7 text-gray-800 dir-rtl">
              {visibleTags.map((tag, index) => (
                <span key={tag} className="flex items-center">
                  <Link
                    href={`/tags/${slugify(tag)}`}
                    prefetch={false}
                    className="hover:text-red-600 transition-colors px-2"
                  >
                    {tag}
                  </Link>
                  {index < visibleTags.length - 1 && (
                    <span className="text-red-600 select-none h-3 border-l border-red-600"></span>
                  )}
                </span>
              ))}
            </div>

            {hasMore && (
              <button
                onClick={handleShowMore}
                className="w-full text-center text-red-600 text-sm font-bold hover:underline py-2 border-t border-gray-100 mt-2 flex items-center justify-center gap-1"
              >
                <span>הצג עוד תגיות</span>
                <FaChevronDown className="text-xs" />
              </button>
            )}

            {!hasMore && isExpanded && (
              <button
                onClick={handleCollapse}
                className="w-full text-center text-gray-400 text-sm hover:text-red-600 py-1 mt-1"
              >
                סגור
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}