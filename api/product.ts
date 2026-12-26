// Speed (fixed rule 4): a product page needs the product, its store listings, their latest prices, the 30-day
// averages and the rating. From the browser that is two rounds to Supabase in London; here it runs next to
// Supabase (London edge) and the answer is cached on Vercel's CDN, so the page gets it in one short call.
// Public catalogue data only, read with the public anon key.
export const config = { runtime: 'edge', regions: ['lhr1'] };

export default async function handler(request: Request): Promise<Response> {
  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return new Response('id', { status: 400 });
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return new Response('config', { status: 500 });
  const get = async (path: string) => {
    const r = await fetch(`${base}/rest/v1/${path}`, { headers: { apikey: key, authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error(`${r.status} ${path.split('?')[0]}`);
    return r.json();
  };
  try {
    const [products, listings, rating] = await Promise.all([
      get(`products?select=id,gtin,model_no,name_ar,name_en,category,unit,freshness_class,image_url,tags,match_key,gpt_path&id=eq.${id}`),
      get(`listings?select=id,url,qty,pack_count,store:stores(id,name_ar,kind,area,delivery_fee,min_order,website,is_coop)&product_id=eq.${id}`),
      get(`product_rating_summary?select=*&product_id=eq.${id}`),
    ]);
    const ids = (listings as { id: number }[]).map((l) => l.id);
    const [prices, avgs] = ids.length
      ? await Promise.all([get(`latest_prices?select=*&listing_id=in.(${ids.join(',')})`), get(`listing_avg30?select=*&listing_id=in.(${ids.join(',')})`)])
      : [[], []];
    const body = JSON.stringify({ product: products[0] ?? null, listings, prices, avgs, rating: rating[0] ?? null });
    return new Response(body, {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        // Every price on the page shows its own update time (fixed rule 5).
        'cache-control': 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400',
      },
    });
  } catch (e) {
    return new Response(String(e), { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}
