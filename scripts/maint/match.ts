// Joins the same product sold by different stores (Fawaz approved 2026-12-22, about $1 of API balance).
// 1) Candidates: same size (from match_key), sold by different stores, sharing enough name words, no clashing brand,
//    and in the same Google branch when both are filed. Products without a stated size are left alone, so a 1 kg
//    pack is never joined with a 5 kg one (rules 1 and 5).
// 2) Claude (Haiku) checks each candidate pair: same brand, same variant or flavour, same size. Unsure = no.
// 3) Pairs are joined into groups (never two products of one store in a group), and merge_products (0033) moves the
//    listings to one product and remembers the others' keys, so the next price run does not split them again.
// Env: SUPABASE_URL, SUPABASE_ANON_KEY, INGEST_TOKEN, ANTHROPIC_API_KEY, CLAUDE_MODEL,
//      MATCH_DRY_RUN (default true), MATCH_MAX_PAIRS (default 20000), MATCH_NO_AI (only count candidates).
import { brandOf } from '../../src/lib/filters.ts';
import { MODEL } from '../collect/ai.ts';

const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN ?? '';
const H = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const DRY = (process.env.MATCH_DRY_RUN ?? 'true') !== 'false';
const MAX_PAIRS = Number(process.env.MATCH_MAX_PAIRS ?? 20000);
const NO_AI = process.env.MATCH_NO_AI === '1';
const MIN_JACCARD = 0.35, TOP = 3, BATCH = 40, PARALLEL = 6;

type P = { id: number; name_ar: string; match_key: string; gtin: string | null; gpt_path: number[] | null };

async function all<T>(path: string, cols: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let res: Response | null = null;
    for (let t = 0; t < 4; t++) {
      res = await fetch(`${url}/rest/v1/${path}?select=${cols}&order=id.asc`, { headers: { ...H, range: `${from}-${from + 999}` } }).catch(() => null);
      if (res?.ok) break;
      await new Promise((r) => setTimeout(r, 2000 * (t + 1)));
    }
    if (!res?.ok) throw new Error(`read ${path} at ${from}: ${res?.status}`);
    const page = (await res.json()) as T[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

// The pack size part of match_key, such as "0.5kgx1".
const sizeKey = (mk: string) => mk.split('|')[1] ?? '';
// Same thing, different words across stores (Fawaz's survey 2026-12-24: KDD «روب ملكي» is City Hyper's «زبادي رويال»).
const SAME: Record<string, string> = { روب: 'زبادي', رويال: 'ملكي', royale: 'ملكي', royal: 'ملكي', يوناي: 'يوناني', من: '' };
const words = (mk: string) => new Set((mk.split('|')[0] ?? '').replace(/(^| )(ام اف|شركه المطاحن( الكويتيه)?)(?= |$)/g, ' المطاحن').split(' ').map((w) => SAME[w] ?? w).filter((w) => w.length >= 2 && !/^\d/.test(w)));
// Words that make two otherwise similar names different products (milk is not laban, diet is not zero...).
const CLASH: [RegExp, RegExp][] = [[/حليب/, /(^|\s)(ال)?لبن(\s|$)/], [/دايت|diet/i, /زيرو|zero/i], [/شبيه/, /^(?!.*شبيه)/], [/كفير|كيفير/, /^(?!.*(كفير|كيفير))/],
  // A multi-pack or carton whose count is unknown is never one piece (Drops packs, 2026-12-23).
  [/عبوه متعدده|عبوة متعددة|كرتون/, /^(?!.*(عبوه متعدده|عبوة متعددة|كرتون))/]];
const clash = (a: string, b: string) => CLASH.some(([x, y]) => (x.test(a) && y.test(b) && !x.test(b)) || (x.test(b) && y.test(a) && !x.test(a)));
const jaccard = (a: Set<string>, b: Set<string>) => {
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n / (a.size + b.size - n || 1);
};

async function main() {
  const products = await all<P>('products', 'id,name_ar,match_key,gtin,gpt_path');
  const listings = await all<{ id: number; store_id: string; product_id: number }>('listings', 'id,store_id,product_id');
  const stores = new Map<number, Set<string>>();
  for (const l of listings) (stores.get(l.product_id) ?? stores.set(l.product_id, new Set()).get(l.product_id)!).add(l.store_id);
  console.log(`${products.length} products, ${listings.length} listings`);

  // Candidates, per size.
  const bySize = new Map<string, P[]>();
  for (const p of products) {
    const s = sizeKey(p.match_key ?? '');
    if (!s || s === '1pcx1' || !stores.has(p.id)) continue;
    (bySize.get(s) ?? bySize.set(s, []).get(s)!).push(p);
  }
  const cand = new Map<string, { a: P; b: P; j: number }>();
  for (const group of bySize.values()) {
    if (group.length < 2) continue;
    const ws = new Map(group.map((p) => [p.id, words(p.match_key)]));
    const brand = new Map(group.map((p) => [p.id, brandOf(p.name_ar)]));
    const index = new Map<string, P[]>();
    for (const p of group) for (const w of ws.get(p.id)!) (index.get(w) ?? index.set(w, []).get(w)!).push(p);
    for (const a of group) {
      const seen = new Set<number>(), best: { b: P; j: number }[] = [];
      for (const w of ws.get(a.id)!) {
        const list = index.get(w)!;
        if (list.length > 400) continue; // very common word: not a signal
        for (const b of list) {
          if (b.id === a.id || seen.has(b.id)) continue;
          seen.add(b.id);
          const sa = stores.get(a.id)!, sb = stores.get(b.id)!;
          if ([...sa].some((s) => sb.has(s))) continue; // one store selling both: they are different products
          const ba = brand.get(a.id), bb = brand.get(b.id);
          if (ba && bb && ba !== bb) continue;
          if (a.gpt_path?.[1] && b.gpt_path?.[1] && a.gpt_path[1] !== b.gpt_path[1]) continue;
          const j = jaccard(ws.get(a.id)!, ws.get(b.id)!);
          if (j >= MIN_JACCARD && !clash(a.name_ar, b.name_ar)) best.push({ b, j });
        }
      }
      for (const { b, j } of best.sort((x, y) => y.j - x.j).slice(0, TOP)) {
        const k = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
        if (!cand.has(k)) cand.set(k, a.id < b.id ? { a, b, j } : { a: b, b: a, j });
      }
    }
  }
  const pairs = [...cand.values()].sort((x, y) => y.j - x.j).slice(0, MAX_PAIRS);
  console.log(`${cand.size} candidate pairs, checking ${pairs.length}`);
  for (const p of pairs.slice(0, 15)) console.log(`  ${p.j.toFixed(2)} | ${p.a.name_ar} || ${p.b.name_ar}`);
  if (NO_AI) return;

  // Claude checks each pair.
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const { jsonSchemaOutputFormat } = await import('@anthropic-ai/sdk/helpers/json-schema');
  const client = new Anthropic();
  const schema = {
    type: 'object', additionalProperties: false, required: ['items'],
    properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['i', 'same'], properties: { i: { type: 'integer' }, same: { type: 'boolean' } } } } },
  } as const;
  const system = `You check pairs of product names from two different Kuwaiti shops. Both names in a pair have the same pack size.
Answer same=true only when you are certain both are the very same product a shopper would buy: same brand, same product
line, same variant, same size and count. Shoppers must never be shown a different product as the same one, so when in doubt answer false.
Answer false when ONE name has a word that changes what the product is and the other name lacks it, for example:
- a flavour, scent or added ingredient: "شاي أسود بالهيل" vs "شاي أسود" -> false; "سردين بالفلفل الحار" vs "سردين بالفلفل" -> false
- an imitation or substitute: "شبيه زبدة" / "شبيهة زبدة" vs "زبدة" -> false
- a type: كفير vs لبن, عضوي (organic) vs not, light/لايت, zero, خالي السكر vs normal, قليل vs كامل vs خالي الدسم, طويل الأمد vs طازج
- an age stage or number (1, 2, 3), a colour, a model, a pack count.
Words that only describe the same thing are fine: طازج on dairy, "كيس", the store's spelling, English vs Arabic, word order, typos
(e.g. "المراعي زبادي طازج كامل الدسم 500 جم" vs "المراعي زبادي كامل الدسم 500 جم" -> true).`;
  let calls = 0, inTok = 0, outTok = 0;
  const yes: { a: P; b: P }[] = [];
  const jobs: (() => Promise<void>)[] = [];
  for (let i = 0; i < pairs.length; i += BATCH) {
    const chunk = pairs.slice(i, i + BATCH);
    jobs.push(async () => {
      for (let t = 0; t < 3; t++) {
        try {
          const res = await client.messages.parse({
            model: MODEL, max_tokens: 4000,
            output_config: { effort: 'medium', format: jsonSchemaOutputFormat(schema) },
            system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
            messages: [{ role: 'user', content: chunk.map((p, k) => `${k}. A: ${p.a.name_ar}\n   B: ${p.b.name_ar}`).join('\n') }],
          });
          calls++; inTok += res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0); outTok += res.usage.output_tokens;
          for (const r of res.parsed_output?.items ?? []) if (r.same && chunk[r.i]) yes.push(chunk[r.i]);
          return;
        } catch (e) {
          if (t === 2) console.warn('check failed:', String(e).slice(0, 200));
          await new Promise((r) => setTimeout(r, 3000 * (t + 1)));
        }
      }
    });
  }
  let k = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => { while (k < jobs.length) await jobs[k++](); }));
  console.log(`Claude: ${calls} calls, ${inTok} in / ${outTok} out tokens (about $${((inTok * 0.1 + outTok * 0.5) / 1e6).toFixed(2)}); ${yes.length} of ${pairs.length} pairs are the same product`);

  // Groups (union-find), refusing any join that would put two products of one store together.
  const parent = new Map<number, number>();
  const find = (x: number): number => { const p = parent.get(x) ?? x; if (p === x) return x; const r = find(p); parent.set(x, r); return r; };
  const groupStores = new Map<number, Set<string>>();
  const st = (r: number) => groupStores.get(r) ?? new Set(stores.get(r));
  let refused = 0;
  for (const { a, b } of yes) {
    const ra = find(a.id), rb = find(b.id);
    if (ra === rb) continue;
    const sa = st(ra), sb = st(rb);
    if ([...sa].some((s) => sb.has(s))) { refused++; continue; }
    parent.set(rb, ra);
    groupStores.set(ra, new Set([...sa, ...sb]));
  }
  const byId = new Map(products.map((p) => [p.id, p]));
  const groups = new Map<number, P[]>();
  for (const id of new Set(yes.flatMap((x) => [x.a.id, x.b.id]))) {
    const r = find(id);
    (groups.get(r) ?? groups.set(r, []).get(r)!).push(byId.get(id)!);
  }
  const merges: [number, number][] = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    // Keep the one with a barcode, then the one most stores list, then the oldest.
    g.sort((x, y) => Number(!!y.gtin) - Number(!!x.gtin) || stores.get(y.id)!.size - stores.get(x.id)!.size || x.id - y.id);
    for (const d of g.slice(1)) merges.push([g[0].id, d.id]);
  }
  console.log(`${groups.size} groups, ${merges.length} products to join (${refused} joins refused: same store twice)`);
  for (const [a, b] of DRY ? merges : merges.slice(0, 25)) console.log(`  keep ${byId.get(a)!.name_ar}  <=  ${byId.get(b)!.name_ar}`);
  if (DRY) return console.log('Dry run: nothing changed.');

  let merged = 0, skipped = 0;
  for (let i = 0; i < merges.length; i += 200) {
    const res = await fetch(`${url}/rest/v1/rpc/merge_products`, { method: 'POST', headers: H, body: JSON.stringify({ p_token: token, p_pairs: merges.slice(i, i + 200) }) });
    if (!res.ok) throw new Error(`merge_products: ${res.status} ${await res.text()}`);
    const r = (await res.json()) as { merged: number; skipped: number };
    merged += r.merged; skipped += r.skipped;
  }
  console.log(`Joined ${merged} products (${skipped} skipped).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
