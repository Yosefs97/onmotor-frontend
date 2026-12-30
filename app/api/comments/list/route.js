// app/api/comments/list/route.js
import { NextResponse } from 'next/server';
import { sfFetch } from '@/lib/shopify';
import { normalizeSlug, metaobjectToComment } from '@/lib/shopifyAdmin';

export const dynamic = 'force-dynamic';

const GET_COMMENTS_QUERY = `
  query GetArticleComments($first: Int!, $after: String) {
    metaobjects(type: "article_comment", first: $first, after: $after, reverse: true) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        fields {
          key
          value
        }
      }
    }
  }
`;

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const rawSlug = searchParams.get('articleSlug') || searchParams.get('articleId');
  const targetSlug = normalizeSlug(rawSlug);

  if (!targetSlug) {
    return NextResponse.json({ error: 'Missing articleSlug' }, { status: 400 });
  }

  try {
    const matched = [];
    let after = null;

    for (let page = 0; page < 10; page++) {
      const res = await sfFetch(
        GET_COMMENTS_QUERY,
        { first: 250, after },
        { revalidate: 0 }
      );

      const conn = res.data?.data?.metaobjects;
      if (res.error || !conn?.nodes) break;

      for (const node of conn.nodes) {
        const comment = metaobjectToComment(node);
        if (normalizeSlug(comment.articleSlug) === targetSlug) {
          matched.push(comment);
        }
      }

      if (!conn.pageInfo?.hasNextPage || !conn.pageInfo?.endCursor) break;
      after = conn.pageInfo.endCursor;
    }

    matched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return NextResponse.json({ data: matched });
  } catch (err) {
    console.error('❌ שגיאה בשליפת תגובות משופיפי:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}