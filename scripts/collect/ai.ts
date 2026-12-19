// Flyer text is OCR'd and messy ("٢،٢٥ كيلو" read as 25 kg, store slogans mixed into names).
// Claude reads each product's flyer text (and its cut-out picture when the text is unreadable)
// and returns a clean Arabic name, the real size and the pack count.
// Runs only when ANTHROPIC_API_KEY is set (a GitHub secret); otherwise the rule-based parser is used.
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { matchKey, type Item } from './lib.ts';

export const MODEL = process.env.CLAUDE_MODEL ?? 'claude-haiku-5-5';
const BATCH = 30;
export const AI_MAX = Number(process.env.AI_MAX ?? 1500); // cost cap per run, all stores together
let used = 0;

export type RawFlyerItem = Item & { raw_text: string };

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          i: { type: 'integer' },
          name: { type: 'string', description: 'Clean Arabic product name: brand + product + variant. No prices, slogans, store names or sizes. Empty if no product can be read.' },
          size: { type: 'number', description: 'Size of ONE unit in the given unit; 1 when sold by the kilo or by the piece' },
          unit: { type: 'string', enum: ['g', 'kg', 'ml', 'L', 'pc'] },
          pack_count: { type: 'integer', description: 'How many units are sold together for the price (6 for "6 × 1.5 لتر"), else 1' },
          scope: { type: 'string', enum: ['food', 'drink', 'cleaning', 'personal_care', 'other'] },
        },
        required: ['i', 'name', 'size', 'unit', 'pack_count', 'scope'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
} as const;

const SYSTEM = `You clean product data read by OCR from Kuwaiti supermarket flyers.
For each numbered entry return the product's clean Arabic name (translate from English if only English is readable; keep the brand name),
the size of one unit, its unit, the pack count, and its scope.
Rules:
- Arabic decimal comma: "٢،٢٥ كيلو" = 2.25 kg, "١،٦ كجم" = 1.6 kg. Eastern digits ٠-٩ are normal digits.
- "per kg", "للكيلو", "بالكيلو" = size 1, unit kg. "per 100g" = size 100, unit g.
- "6 × 1.5 لتر" or "1.5 ltr x 6 pcs" = size 1.5, unit L, pack_count 6. "2 × 800 جم" = size 800, unit g, pack_count 2.
- Ignore prices, "save %", store names, slogans, delivery adverts and text in other languages.
- When an entry is not a sellable product (an advert, "order on Talabat"), return an empty name.
- Never invent a size: when none is given, use size 1 and unit pc.`;

const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
export const aiEnabled = () => client !== null;

const toItemSize = (size: number, unit: string): { qty: number; unit: Item['unit'] } =>
  unit === 'g' ? { qty: +(size / 1000).toFixed(4), unit: 'kg' }
  : unit === 'ml' ? { qty: +(size / 1000).toFixed(4), unit: 'L' }
  : unit === 'kg' || unit === 'L' ? { qty: size, unit }
  : { qty: 1, unit: 'pc' };

async function refineBatch(batch: RawFlyerItem[]): Promise<(Item | null)[]> {
  const list = batch.map((it, i) => `#${i}\nprice ${it.price} KWD\n${it.raw_text.replace(/\s+/g, ' ').slice(0, 600)}`).join('\n\n');
  const res = await client!.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: 'low', format: jsonSchemaOutputFormat(SCHEMA) },
    system: SYSTEM,
    messages: [{ role: 'user', content: list }],
  });
  if (res.stop_reason === 'refusal' || !res.parsed_output) return batch.map(() => null);
  const byI = new Map(res.parsed_output.items.map((x) => [x.i, x]));
  return batch.map((it, i) => {
    const x = byI.get(i);
    if (!x) return it; // keep the rule-based result
    if (!x.name.trim() || x.scope === 'other') return null;
    const s = toItemSize(x.size > 0 ? x.size : 1, x.unit);
    const pack = x.pack_count > 0 ? x.pack_count : 1;
    const { raw_text: _drop, ...rest } = it;
    return { ...rest, name: x.name.trim().slice(0, 160), qty: s.qty, unit: s.unit, pack_count: pack, match_key: matchKey(x.name, { qty: s.qty, pack, unit: s.unit }) };
  });
}

/** Clean up to AI_MAX flyer items with Claude; items beyond the cap keep the rule-based parse. */
export async function refineWithAI(items: RawFlyerItem[]): Promise<Item[]> {
  const strip = ({ raw_text: _r, ...rest }: RawFlyerItem): Item => rest;
  if (!client) return items.filter((i) => i.name).map(strip);
  const head = items.slice(0, Math.max(0, AI_MAX - used));
  used += head.length;
  const out: Item[] = [];
  for (let i = 0; i < head.length; i += BATCH) {
    const batch = head.slice(i, i + BATCH);
    try {
      for (const r of await refineBatch(batch)) if (r) out.push('raw_text' in r ? strip(r as RawFlyerItem) : r);
    } catch (e) {
      console.error('ai batch failed:', (e as Error).message);
      out.push(...batch.filter((b) => b.name).map(strip));
    }
  }
  console.log(`ai (${MODEL}): ${head.length} items read, ${out.length} kept`);
  return [...out, ...items.slice(head.length).filter((i) => i.name).map(strip)];
}
