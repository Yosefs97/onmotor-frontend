// lib/shopify.js
const domain = process.env.SHOPIFY_STORE_DOMAIN;
const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
const apiVersion = process.env.SHOPIFY_API_VERSION || '2024-07';

export async function sfFetch(query, variables = {}, options = {}) {
  if (!domain || !token) {
    console.error('❌ CRITICAL: Missing Shopify Credentials in Vercel!');
    console.error('Domain:', domain);
    console.error('Token defined?', !!token);
    return { error: 'Missing Shopify env vars', status: 500, data: null };
  }

  const { revalidate, tags, cache } = options;

  // אם הועבר revalidate משתמשים ב-ISR של Next.js במקום no-store
  const fetchCacheOptions =
    revalidate !== undefined
      ? { next: { revalidate, ...(tags ? { tags } : {}) } }
      : { cache: cache || 'no-store' };

  try {
    const res = await fetch(`https://${domain}/api/${apiVersion}/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': token,
      },
      body: JSON.stringify({ query, variables }),
      ...fetchCacheOptions,
    });

    const json = await res.json();

    if (!res.ok || json.errors) {
      console.error('Shopify GraphQL Error:', JSON.stringify(json.errors, null, 2));
      return { error: json.errors || 'Shopify error', status: res.status, data: json };
    }

    return { error: null, status: 200, data: json };
  } catch (e) {
    console.error('Network Error in sfFetch:', e);
    return { error: 'Network error', status: 500, data: null };
  }
}