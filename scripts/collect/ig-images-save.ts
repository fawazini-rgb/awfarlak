// After the cropped photos are published on the "images" branch: puts each one on its product (only where none is set).
import { existsSync, readFileSync } from 'node:fs';

const URL_ = process.env.SUPABASE_URL!, KEY = process.env.SUPABASE_ANON_KEY!, TOKEN = process.env.INGEST_TOKEN!;
const file = `${process.env.IG_CROP_DIR || '/tmp/igcrops'}/map.json`;
const map = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as [number, string][]) : [];
let n = 0;
for (let i = 0; i < map.length; i += 300) {
  const res = await fetch(`${URL_}/rest/v1/rpc/set_product_images`, {
    method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: TOKEN, p_rows: map.slice(i, i + 300) }),
  });
  if (!res.ok) throw new Error(`set_product_images: ${res.status} ${await res.text()}`);
  n += Number(await res.json());
}
console.log(`ig-images: ${n} products got a photo`);
