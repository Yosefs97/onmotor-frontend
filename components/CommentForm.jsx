// components/CommentForm.jsx
'use client';
import React, { useState, useEffect } from 'react';

function generateAvatar(name) {
  return name?.trim()?.charAt(0)?.toUpperCase() || '?';
}

function timeAgo(date) {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';

  const seconds = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (seconds < 60) return 'הרגע';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes === 1 ? 'לפני דקה' : `לפני ${minutes} דקות`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    if (hours === 1) return 'לפני שעה';
    if (hours === 2) return 'לפני שעתיים';
    return `לפני ${hours} שעות`;
  }

  const days = Math.floor(hours / 24);
  if (days < 30) {
    if (days === 1) return 'אתמול';
    if (days === 2) return 'לפני יומיים';
    return `לפני ${days} ימים`;
  }

  return d.toLocaleDateString('he-IL');
}

// הופך כתובות URL ללינקים לחיצים בלי dangerouslySetInnerHTML (בטוח מ-XSS)
function renderTextWithLinks(text) {
  if (!text) return null;
  const parts = String(text).split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, idx) => {
    if (/^https?:\/\/[^\s]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-red-600 underline break-all hover:text-red-700"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function CommentForm({ articleSlug, articleId }) {
  const slugKey = articleSlug || articleId;

  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [comment, setComment] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot סמוי לבוטים

  const [comments, setComments] = useState([]);
  const [likedIds, setLikedIds] = useState([]);
  const [sortBy, setSortBy] = useState('new');
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  // טעינת לייקים שנשמרו מקומית ושם המשתמש מהדפדפן
  useEffect(() => {
    try {
      const savedLikes = JSON.parse(localStorage.getItem('om_liked_comments') || '[]');
      if (Array.isArray(savedLikes)) setLikedIds(savedLikes);

      const savedName = localStorage.getItem('om_comment_author_name');
      if (savedName) setAuthorName(savedName);
    } catch {
      // מתעלם אם localStorage חסום
    }
  }, []);

  // שליפת תגובות משופיפי
  useEffect(() => {
    if (!slugKey) return;
    let isMounted = true;

    async function fetchComments() {
      try {
        setLoadingList(true);
        const res = await fetch(
          `/api/comments/list?articleSlug=${encodeURIComponent(slugKey)}`,
          { cache: 'no-store' }
        );
        const json = await res.json();
        if (isMounted && res.ok) {
          setComments(Array.isArray(json.data) ? json.data : []);
        }
      } catch (err) {
        console.error('שגיאה בטעינת תגובות:', err);
      } finally {
        if (isMounted) setLoadingList(false);
      }
    }

    fetchComments();
    return () => {
      isMounted = false;
    };
  }, [slugKey]);

  // יצירת תגובה חדשה
  const submitComment = async (e) => {
    e.preventDefault();
    if (!comment.trim() || !authorName.trim() || !slugKey) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/comments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleSlug: slugKey,
          authorName: authorName.trim(),
          authorEmail: authorEmail.trim(),
          content: comment.trim(),
          website,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setFeedback({ type: 'error', text: json.error || 'שליחת התגובה נכשלה' });
        return;
      }

      try {
        localStorage.setItem('om_comment_author_name', authorName.trim());
      } catch {}

      if (json.moderated) {
        setFeedback({
          type: 'success',
          text: 'התגובה נשלחה בהצלחה ותופיע באתר לאחר אישור המערכת.',
        });
      } else if (json.data) {
        setComments((prev) => [json.data, ...prev]);
        setFeedback({ type: 'success', text: 'התגובה פורסמה בהצלחה!' });
      }

      setComment('');
    } catch {
      setFeedback({ type: 'error', text: 'שגיאת תקשורת, נסה שוב בעוד רגע.' });
    } finally {
      setSubmitting(false);
    }
  };

  // לייק לתגובה
  const likeComment = async (id) => {
    if (likedIds.includes(id)) return;

    // עדכון מיידי (Optimistic UI)
    const nextLiked = [...likedIds, id];
    setLikedIds(nextLiked);
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, likes: (c.likes || 0) + 1 } : c))
    );

    try {
      localStorage.setItem('om_liked_comments', JSON.stringify(nextLiked));
    } catch {}

    try {
      const res = await fetch('/api/comments/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setComments((prev) => prev.map((c) => (c.id === id ? json.data : c)));
      }
    } catch (err) {
      console.error('שגיאה בעדכון לייק:', err);
    }
  };

  const sorted = [...comments].sort((a, b) => {
    if (sortBy === 'likes') return (b.likes || 0) - (a.likes || 0);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  if (!slugKey) return null;

  return (
    <div dir="rtl" className="w-full text-right space-y-4 border-t-2 border-red-600 pt-4 mt-8">
      <h3 className="text-xl font-bold text-gray-800 mt-0">השאר תגובה</h3>

      <form onSubmit={submitComment} className="space-y-3 max-w-2xl">
        {/* שדה מלכודת מוסתר לבוטים */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          className="hidden"
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="שם *"
            maxLength={60}
            required
            className="w-full bg-white text-gray-900 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-red-600"
          />
          <input
            type="email"
            value={authorEmail}
            onChange={(e) => setAuthorEmail(e.target.value)}
            placeholder="אימייל (אופציונלי, לא יפורסם)"
            maxLength={120}
            className="w-full bg-white text-gray-900 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-red-600"
          />
        </div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="כתוב את דעתך על הכתבה..."
          maxLength={2000}
          className="w-full bg-white text-gray-900 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-red-600"
          rows={4}
          required
        />

        {feedback && (
          <p
            className={`text-sm font-medium ${
              feedback.type === 'error' ? 'text-red-600' : 'text-green-700'
            }`}
          >
            {feedback.text}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold px-6 py-2 rounded transition-colors cursor-pointer"
        >
          {submitting ? 'שולח...' : 'שלח תגובה'}
        </button>
      </form>

      <div className="text-sm flex flex-wrap gap-4 items-center pt-2 border-t border-gray-200">
        <span className="text-gray-600">מיון:</span>
        <button
          type="button"
          onClick={() => setSortBy('new')}
          className={sortBy === 'new' ? 'text-red-600 font-bold' : 'text-gray-600 hover:text-gray-900'}
        >
          הכי חדשים
        </button>
        <button
          type="button"
          onClick={() => setSortBy('likes')}
          className={sortBy === 'likes' ? 'text-red-600 font-bold' : 'text-gray-600 hover:text-gray-900'}
        >
          הכי אהובים
        </button>
        <span className="mr-auto text-gray-500">סה&quot;כ תגובות: {comments.length}</span>
      </div>

      {loadingList ? (
        <p className="text-sm text-gray-400">טוען תגובות...</p>
      ) : sorted.length === 0 ? (
        <p className="text-sm text-gray-500">עדיין אין תגובות לכתבה זו. תהיה הראשון להגיב.</p>
      ) : (
        <div className="space-y-4">
          {sorted.map((c) => {
            const hasLiked = likedIds.includes(c.id);
            return (
              <div key={c.id} className="border border-gray-200 rounded bg-white p-4 shadow-sm">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-red-600 text-white flex justify-center items-center font-bold shrink-0">
                      {generateAvatar(c.authorName)}
                    </div>
                    <div className="text-sm font-semibold text-gray-800">
                      {c.authorName}
                    </div>
                  </div>
                  <div className="text-xs text-gray-500">{timeAgo(c.createdAt)}</div>
                </div>

                <p className="mt-2 text-gray-700 text-sm whitespace-pre-line break-words leading-relaxed">
                  {renderTextWithLinks(c.content)}
                </p>

                <div className="mt-3 flex gap-4 text-sm text-gray-600">
                  <button
                    type="button"
                    onClick={() => likeComment(c.id)}
                    disabled={hasLiked}
                    className={`flex items-center gap-1 transition-colors ${
                      hasLiked ? 'text-red-600 font-bold cursor-default' : 'hover:text-red-600 cursor-pointer'
                    }`}
                  >
                    <span>❤️</span>
                    <span>{c.likes || 0}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}