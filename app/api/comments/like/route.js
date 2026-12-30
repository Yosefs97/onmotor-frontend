// app/api/comments/like/route.js
import { NextResponse } from 'next/server';
import { shopifyAdminFetch, metaobjectToComment } from '@/lib/shopifyAdmin';

export const dynamic = 'force-dynamic';

const GET_COMMENT_QUERY = `
  query GetCommentById($id: ID!) {
    metaobject(id: $id) {
      id
      type
      fields {
        key
        value
      }
    }
  }
`;

const UPDATE_LIKES_MUTATION = `
  mutation UpdateCommentLikes($id: ID!, $metaobject: MetaobjectUpdateInput!) {
    metaobjectUpdate(id: $id, metaobject: $metaobject) {
      metaobject {
        id
        fields {
          key
          value
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export async function POST(req) {
  try {
    const { id } = await req.json();
    if (!id || !String(id).startsWith('gid://shopify/Metaobject/')) {
      return NextResponse.json({ error: 'Invalid comment id' }, { status: 400 });
    }

    const currentData = await shopifyAdminFetch(GET_COMMENT_QUERY, { id });
    const node = currentData?.metaobject;

    if (!node || node.type !== 'article_comment') {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
    }

    const current = metaobjectToComment(node);
    const nextLikes = current.likes + 1;

    const updatedData = await shopifyAdminFetch(UPDATE_LIKES_MUTATION, {
      id,
      metaobject: {
        fields: [{ key: 'likes', value: String(nextLikes) }],
      },
    });

    const result = updatedData?.metaobjectUpdate;
    if (result?.userErrors?.length) {
      return NextResponse.json(
        { error: result.userErrors[0].message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      data: metaobjectToComment(result.metaobject),
    });
  } catch (err) {
    console.error('💥 Error liking comment:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}