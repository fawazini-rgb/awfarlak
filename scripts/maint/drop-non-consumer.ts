// Removes a store's non-consumer products for good (Fawaz 2026-12-24: all non-consumer Drops products).
// Non-consumer = has a Google category and consumerOk() says no. Household essentials that the
// categories sometimes file elsewhere (baby milk and food, tissues, freezer bags, foil, batteries) are kept.
// The removed items go to excluded_items, so the collectors skip them (see send.ts). DRY_RUN=1 only counts.
import { consumerOk } from '../../src/lib/taxonomy.ts';
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_ANON_KEY!, T = process.env.INGEST_TOKEN;
const STORE = process.env.STORE || 'drops';
const KEEP = /(حليب|حبوب|طعام|مهروس|وجب|تركيبة|عصير|بسكويت|سيريلاك|أكياس|اكياس|كيس|قصدير|ورق|نايلون|مناديل|فوط|حفاض|بطاري)/;
const h = { apikey: K, authorization: `Bearer ${K}` };
const rows: { id: number; products: { name_ar: string; gpt_path: number[] | null } | null }[] = [];
for (let last = 0; ; ) {
  const j = await (await fetch(`${U}/rest/v1/listings?select=id,products(name_ar,gpt_path)&store_id=eq.${STORE}&id=gt.${last}&order=id&limit=1000`, { headers: h })).json();
  rows.push(...j);
  if (j.length < 1000) break;
  last = j[j.length - 1].id;
}
const ids = rows.filter((r) => { const p = r.products; return p?.gpt_path?.length && !consumerOk(p.gpt_path, p.name_ar) && !KEEP.test(p.name_ar); }).map((r) => r.id);
console.log(`${STORE}: ${rows.length} listings, ${ids.length} non-consumer to remove`);
if (process.env.DRY_RUN === '1' || !T) process.exit(0);
let done = 0;
for (let i = 0; i < ids.length; i += 500) {
  const res = await fetch(`${U}/rest/v1/rpc/exclude_listings`, { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ p_token: T, p_ids: ids.slice(i, i + 500) }) });
  const t = await res.text();
  if (!res.ok) { console.log('failed', res.status, t.slice(0, 300)); process.exit(1); }
  done += Number(t) || 0;
}
console.log(`${STORE}: removed ${done} listings`);
