// Speed (fixed rule 4): the home page's first shelf («الأكثر مقارنة») needs three reads in a row (ids, products,
// prices). Here they run next to Supabase (London edge) and the answer is cached on Vercel's CDN.
// Public catalogue data only, read with the public anon key.
export const config = { runtime: 'edge', regions: ['lhr1'] };

const COLS = 'id,gtin,model_no,name_ar,name_en,category,unit,freshness_class,tags,gpt_path,match_key,image_url';

export default async function handler(request: Request): Promise<Response> {
  const n = Math.min(Math.max(Number(new URL(request.url).searchParams.get('n')) || 48, 1), 300);
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return new Response('config', { status: 500 });
  const get = async (path: string) => {
    const r = await fetch(`${base}/rest/v1/${path}`, { headers: { apikey: key, authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error(`${r.status} ${path.split('?')[0]}`);
    return r.json();
  };
  try {
    const best: { product_id: number }[] = await get(`product_cards_fast?select=product_id&store_count=gte.2&order=store_count.desc,product_id.desc&limit=${n}`);
    const ids = best.map((b) => b.product_id).join(',');
    const [products, cards] = ids ? await Promise.all([get(`products?select=${COLS}&id=in.(${ids})`), get(`product_cards_fast?select=*&product_id=in.(${ids})`)]) : [[], []];
    return new Response(JSON.stringify({ best, products, cards }), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400' },
    });
  } catch (e) {
    return new Response(String(e), { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}
