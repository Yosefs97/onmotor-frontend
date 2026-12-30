// app/api/comments/create/route.js
import { NextResponse } from 'next/server';
import {
  shopifyAdminFetch,
  normalizeSlug,
  metaobjectToComment,
} from '@/lib/shopifyAdmin';

export const dynamic = 'force-dynamic';

const REQUIRE_MODERATION = process.env.COMMENTS_REQUIRE_MODERATION === 'true';

// הגבלת קצב בסיסית בזיכרון (מונעת הצפה מיידית מאותו IP)
const recentSubmissions = new Map();
const COOLDOWN_MS = 20_000;

const CREATE_COMMENT_MUTATION = `
  mutation CreateArticleComment($metaobject: MetaobjectCreateInput!) {
    metaobjectCreate(metaobject: $metaobject) {
      metaobject {
        id
        capabilities {
          publishable {
            status
          }
        }
        fields {
          key
          value
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export async function POST(req) {
  try {
    const body = await req.json();

    // שדה מלכודת לבוטים — אם מולא, מחזירים תשובה שקטה בלי לשמור
    if (body.website && String(body.website).trim() !== '') {
      return NextResponse.json({ moderated: true, data: null }, { status: 200 });
    }

    const articleSlug = normalizeSlug(body.articleSlug || body.articleId);
    const authorName = String(body.authorName || '').trim().slice(0, 60);
    const authorEmail = String(body.authorEmail || '').trim().slice(0, 120);
    const content = String(body.content || '').trim().slice(0, 2000);

    if (!articleSlug) {
      return NextResponse.json({ error: 'חסר מזהה כתבה' }, { status: 400 });
    }
    if (authorName.length < 2) {
      return NextResponse.json({ error: 'יש להזין שם (לפחות 2 תווים)' }, { status: 400 });
    }
    if (content.length < 2) {
      return NextResponse.json({ error: 'יש להזין תוכן תגובה' }, { status: 400 });
    }

    // בדיקת Cooldown לפי IP
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';
    const lastTime = recentSubmissions.get(ip) || 0;
    if (Date.now() - lastTime < COOLDOWN_MS) {
      return NextResponse.json(
        { error: 'נא להמתין מספר שניות לפני שליחת תגובה נוספת' },
        { status: 429 }
      );
    }

    const fields = [
      { key: 'article_slug', value: articleSlug },
      { key: 'author_name', value: authorName },
      { key: 'content', value: content },
      { key: 'likes', value: '0' },
      { key: 'created_at', value: new Date().toISOString() },
    ];

    if (authorEmail) {
      fields.push({ key: 'author_email', value: authorEmail });
    }

    const status = REQUIRE_MODERATION ? 'DRAFT' : 'ACTIVE';

    const data = await shopifyAdminFetch(CREATE_COMMENT_MUTATION, {
      metaobject: {
        type: 'article_comment',
        capabilities: {
          publishable: { status },
        },
        fields,
      },
    });

    const result = data?.metaobjectCreate;
    if (result?.userErrors?.length) {
      console.error('❌ Shopify metaobjectCreate userErrors:', result.userErrors);
      return NextResponse.json(
        { error: result.userErrors[0].message || 'שגיאה בשמירת התגובה' },
        { status: 400 }
      );
    }

    recentSubmissions.set(ip, Date.now());

    return NextResponse.json({
      moderated: REQUIRE_MODERATION,
      data: result?.metaobject ? metaobjectToComment(result.metaobject) : null,
    });
  } catch (err) {
    console.error('💥 Error creating Shopify comment:', err);
    return NextResponse.json({ error: 'שגיאת שרת בשליחת התגובה' }, { status: 500 });
  }
}