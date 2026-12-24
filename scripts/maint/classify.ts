// Puts each product in its deepest Google Product Taxonomy category (products.gpt_id, 0026), with Claude.
// Walks down the tree: first the top two levels, then the chosen branch, until a leaf or no finer fit.
// Only products without a category yet; CLASSIFY_MAX per run (default 20,000).
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { MODEL } from '../collect/ai.ts';
import { loadTaxonomy, type Cat } from './gpt.ts';
import { fixCategory } from './category-rules.ts';

const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
const H = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const MAX = Number(process.env.CLASSIFY_MAX ?? 20000);
const BATCH = 80, PARALLEL = 6, LIST_MAX = 450;

const cats = loadTaxonomy();
const byId = new Map(cats.map((c) => [c.id, c]));
const kids = new Map<number | null, Cat[]>();
for (const c of cats) (kids.get(c.parent_id) ?? kids.set(c.parent_id, []).get(c.parent_id)!).push(c);

/** Categories offered under a node: its descendants, cut to fewer levels when the branch is big. */
function choices(node: number | null): Cat[] {
  const base = node == null ? 0 : byId.get(node)!.depth;
  const all = node == null ? cats : cats.filter((c) => c.path.includes(node) && c.id !== node);
  for (let span = 6; span >= 1; span--) {
    const list = all.filter((c) => c.depth <= base + span);
    if (list.length <= LIST_MAX || span === 1) return list;
  }
  return all;
}

const schema = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['i', 'id'], properties: { i: { type: 'integer' }, id: { type: 'integer' } } } } },
} as const;

const client = new Anthropic();
let calls = 0, inTok = 0, outTok = 0;

async function pick(node: number | null, items: { i: number; name: string }[]): Promise<Map<number, number>> {
  const list = choices(node);
  const here = node == null ? 'the whole catalogue' : byId.get(node)!.full_en;
  const system = `You file Kuwaiti shop products into the Google Product Taxonomy. The products already belong to: ${here}.
For each product give the id of the most specific category below that truly fits it. Use 0 when none below fits better than "${here}".
Names are mostly Arabic, sometimes English; read brands and words like حفاض (diaper), عطر (perfume), شاحن (charger).
Categories (id: English path | Arabic):
${list.map((c) => `${c.id}: ${c.full_en} | ${c.name_ar}`).join('\n')}`;
  const res = await client.messages.parse({
    model: MODEL, max_tokens: 8000,
    output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema) },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: items.map((x) => `${x.i}. ${x.name}`).join('\n') }],
  });
  calls++; inTok += res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0); outTok += res.usage.output_tokens;
  const ok = new Set(list.map((c) => c.id));
  const out = new Map<number, number>();
  for (const r of res.parsed_output?.items ?? []) if (ok.has(r.id)) out.set(r.i, r.id);
  return out;
}

async function pool<T>(jobs: (() => Promise<T>)[], n: number): Promise<T[]> {
  const out: T[] = []; let k = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (k < jobs.length) { const j = k++; out[j] = await jobs[j](); } }));
  return out;
}

async function save(rows: { id: number; gpt: number }[]) {
  for (let i = 0; i < rows.length; i += 1000) {
    for (const wait of [0, 5000, 20000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      const res = await fetch(`${url}/rest/v1/rpc/set_product_gpt`, { method: 'POST', headers: H, body: JSON.stringify({ p_token: token, p_rows: rows.slice(i, i + 1000) }) });
      if (res.ok) break;
      console.log('save', res.status, (await res.text()).slice(0, 200));
    }
  }
}

let done = 0, filed = 0, last = 0, corrected = 0;
while (done < MAX) {
  const r = await fetch(`${url}/rest/v1/products?select=id,name_ar,name_en,brand&gpt_id=is.null&id=gt.${last}&order=id&limit=${Math.min(2000, MAX - done)}`, { headers: H });
  const ps = (await r.json()) as { id: number; name_ar: string; name_en: string | null; brand: string | null }[];
  if (!Array.isArray(ps) || !ps.length) break;
  last = ps.at(-1)!.id; done += ps.length;
  const name = new Map(ps.map((p) => [p.id, [p.brand, p.name_ar, p.name_en].filter(Boolean).join(' / ').slice(0, 160)]));
  // Every product starts at the root and goes down while a finer category fits.
  let at = new Map<number, number | null>(ps.map((p) => [p.id, null]));
  const final = new Map<number, number>();
  const answered = new Set<number>(); // got an answer at the root, so "none fits" is real, not a failed call
  for (let round = 0; round < 4 && at.size; round++) {
    const groups = new Map<number | null, number[]>();
    for (const [pid, node] of at) (groups.get(node) ?? groups.set(node, []).get(node)!).push(pid);
    const jobs: (() => Promise<[number | null, number[], Map<number, number>]>)[] = [];
    for (const [node, pids] of groups)
      for (let i = 0; i < pids.length; i += BATCH) {
        const part = pids.slice(i, i + BATCH);
        jobs.push(async () => {
          try { return [node, part, await pick(node, part.map((id, j) => ({ i: j, name: name.get(id)! })))]; }
          catch (e) { console.log('claude:', (e as Error).message.slice(0, 200)); return [node, [], new Map()]; }
        });
      }
    const next = new Map<number, number | null>();
    for (const [node, part, got] of await pool(jobs, PARALLEL))
      part.forEach((pid, j) => {
        if (round === 0 && got.size) answered.add(pid);
        const c = got.get(j);
        if (c && c !== node) {
          final.set(pid, c);
          if (kids.get(c)?.length) next.set(pid, c);
        }
      });
    at = next;
  }
  const arabic = new Map(ps.map((p) => [p.id, p.name_ar]));
  const rows = [...final].map(([id, gpt]) => {
    const fixed = fixCategory(arabic.get(id)!, byId.get(gpt)!.path, (c) => byId.get(c)?.path);
    if (fixed) corrected++;
    return { id, gpt: fixed ?? gpt };
  });
  for (const p of ps) if (!final.has(p.id) && answered.has(p.id)) rows.push({ id: p.id, gpt: -1 });
  await save(rows);
  filed += rows.length;
  console.log(`classified ${filed}/${done} so far (${calls} calls, ${(inTok / 1e6).toFixed(2)}M in, ${(outTok / 1e6).toFixed(2)}M out)`);
}
console.log(`done: ${filed} of ${done} products filed (${corrected} corrected by rule); ${calls} Claude calls, ${inTok} input and ${outTok} output tokens`);
