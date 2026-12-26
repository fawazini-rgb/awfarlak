// Flyer photos and PDFs that Fawaz drops into the Supabase Storage folder "flyers".
// Claude reads every new file once: which store it is, and each product's name, size and price.
// A file is "done" once any listing carries its path in external_id ("up:<path>:<n>").
// Optional: put files in a sub-folder named after a store id (e.g. flyers/coop-jahra/...).
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mapCategory, matchKey, type Item } from './lib.ts';
import { MODEL } from './ai.ts';

const URL_ = process.env.SUPABASE_URL!;
const KEY = process.env.SUPABASE_ANON_KEY!;
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };
const MAX_FILES = Number(process.env.UPLOADS_MAX ?? 60);

export type Store = { id: string; name_ar: string; name_en: string };

async function listFiles(prefix = ''): Promise<string[]> {
  const res = await fetch(`${URL_}/storage/v1/object/list/flyers`, {
    method: 'POST',
    headers: { ...H, 'content-type': 'application/json' },
    body: JSON.stringify({ prefix, limit: 1000, sortBy: { column: 'name', order: 'asc' } }),
  });
  if (!res.ok) { console.log('uploads: cannot list folder', res.status, await res.text()); return []; }
  const out: string[] = [];
  for (const e of (await res.json()) as { name: string; id: string | null }[]) {
    const path = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.id === null) out.push(...(await listFiles(path))); // a sub-folder
    else if (/\.(jpe?g|png|webp|gif|heic|heif|pdf)$/i.test(e.name)) out.push(path);
  }
  return out;
}

async function doneFiles(): Promise<Set<string>> {
  const res = await fetch(`${URL_}/rest/v1/listings?select=external_id&external_id=like.up:*&limit=50000`, { headers: H });
  const rows = res.ok ? ((await res.json()) as { external_id: string }[]) : [];
  return new Set(rows.map((r) => r.external_id.slice(3, r.external_id.lastIndexOf(':'))));
}

const publicUrl = (path: string) => `${URL_}/storage/v1/object/public/flyers/${path.split('/').map(encodeURIComponent).join('/')}`;

/** Download; shrink big photos and turn HEIC into JPEG with ImageMagick when it is installed. */
async function load(path: string): Promise<Anthropic.ContentBlockParam | null> {
  const res = await fetch(publicUrl(path));
  if (!res.ok) return null;
  let buf = Buffer.from(await res.arrayBuffer());
  if (/\.pdf$/i.test(path)) return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') } };
  let media = /\.png$/i.test(path) ? 'image/png' : /\.webp$/i.test(path) ? 'image/webp' : /\.gif$/i.test(path) ? 'image/gif' : 'image/jpeg';
  if (/\.hei[cf]$/i.test(path) || buf.length > 3_500_000) {
    try {
      const dir = mkdtempSync(join(tmpdir(), 'fl-'));
      const src = join(dir, 'in' + path.slice(path.lastIndexOf('.'))), dst = join(dir, 'out.jpg');
      writeFileSync(src, buf);
      execFileSync('convert', [src, '-auto-orient', '-resize', '2400x2400>', '-quality', '85', dst]);
      buf = readFileSync(dst);
      media = 'image/jpeg';
    } catch {
      console.log(`uploads: could not convert ${path}; send it as JPG or a screenshot`);
      return null;
    }
  }
  return { type: 'image', source: { type: 'base64', media_type: media as 'image/jpeg', data: buf.toString('base64') } };
}

export function schema(storeIds: string[]) {
  return {
    type: 'object',
    properties: {
      store_id: { type: 'string', enum: [...storeIds, 'unknown'] },
      valid_from: { type: 'string', description: 'Offer start date YYYY-MM-DD if printed or said, else empty (never guess)' },
      valid_until: { type: 'string', description: 'Offer end date YYYY-MM-DD if printed, else empty' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Clean Arabic name: brand + product + variant, no size or price' },
            size: { type: 'number' },
            unit: { type: 'string', enum: ['g', 'kg', 'ml', 'L', 'pc'] },
            pack_count: { type: 'integer' },
            price: { type: 'number', description: 'Offer price in KWD (fils / 1000)' },
            old_price: { type: 'number', description: 'Crossed-out price in KWD, 0 if none' },
            scope: { type: 'string', enum: ['food', 'drink', 'cleaning', 'personal_care', 'other'] },
          },
          required: ['name', 'size', 'unit', 'pack_count', 'price', 'old_price', 'scope'],
          additionalProperties: false,
        },
      },
    },
    required: ['store_id', 'valid_from', 'valid_until', 'items'],
    additionalProperties: false,
  } as const;
}

export const SYSTEM = `You read Kuwaiti supermarket and co-op flyers (photos, screenshots or PDFs).
Return the store (pick its id from the list; "unknown" when you cannot tell), the offer end date if printed, and EVERY product with a readable price.
Rules: prices are KWD; "950 فلس" or ".950" = 0.950. Arabic decimal comma "٢،٢٥" = 2.25. "6 × 1.5 لتر" = size 1.5 L, pack_count 6.
"للكيلو / per kg" = size 1 kg. Never invent a product, size or price you cannot read. Skip products with no readable price.`;

export const toSize = (size: number, unit: string): { qty: number; unit: Item['unit'] } =>
  unit === 'g' ? { qty: +(size / 1000).toFixed(4), unit: 'kg' } : unit === 'ml' ? { qty: +(size / 1000).toFixed(4), unit: 'L' }
  : unit === 'kg' || unit === 'L' ? { qty: size > 0 ? size : 1, unit } : { qty: 1, unit: 'pc' };

/** Read new uploaded flyers; returns items grouped by store id. */
export async function collectUploads(): Promise<Record<string, (Item & { valid_until?: string | null })[]>> {
  const out: Record<string, (Item & { valid_until?: string | null })[]> = {};
  if (!process.env.ANTHROPIC_API_KEY || !URL_) return out;
  const client = new Anthropic();
  const stores = (await (await fetch(`${URL_}/rest/v1/stores?select=id,name_ar,name_en`, { headers: H })).json()) as Store[];
  const ids = stores.map((s) => s.id);
  const done = await doneFiles();
  const todo = (await listFiles()).filter((p) => !done.has(p)).slice(0, MAX_FILES);
  console.log(`uploads: ${todo.length} new files`);
  const storeList = stores.map((s) => `${s.id} = ${s.name_ar} / ${s.name_en}`).join('\n');
  for (const path of todo) {
    const block = await load(path);
    if (!block) continue;
    const folder = path.includes('/') ? path.split('/')[0] : '';
    try {
      const res = await client.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema(ids)) },
        system: SYSTEM,
        messages: [{ role: 'user', content: [block, { type: 'text', text: `Stores:\n${storeList}${ids.includes(folder) ? `\nThis file is from store ${folder}.` : ''}` }] }],
      });
      const r = res.parsed_output;
      if (!r) { console.log(`uploads: ${path}: no answer (${res.stop_reason})`); continue; }
      const store = ids.includes(folder) ? folder : r.store_id;
      if (store === 'unknown') { console.log(`uploads: ${path}: store not recognised; put it in a folder named after the store`); continue; }
      const until = /^\d{4}-\d{2}-\d{2}$/.test(r.valid_until) ? r.valid_until : null;
      let n = 0;
      for (const x of r.items) {
        if (!x.name.trim() || x.scope === 'other' || !(x.price > 0)) continue;
        const s = toSize(x.size, x.unit);
        const pack = x.pack_count > 0 ? x.pack_count : 1;
        (out[store] ??= []).push({
          name: x.name.trim().slice(0, 160), url: publicUrl(path), price: x.price,
          old_price: x.old_price > x.price ? x.old_price : null, qty: s.qty, pack_count: pack, unit: s.unit,
          category: mapCategory(x.name), image: null, in_stock: true, external_id: `up:${path}:${n++}`,
          match_key: matchKey(x.name, { qty: s.qty, pack, unit: s.unit }), valid_until: until,
        });
      }
      console.log(`uploads: ${path} → ${store}: ${n} products`);
    } catch (e) {
      console.error(`uploads: ${path} failed:`, (e as Error).message);
    }
  }
  return out;
}
