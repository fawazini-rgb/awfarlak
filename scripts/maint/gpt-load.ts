// Loads the Google Product Taxonomy into gpt_categories (0026), 1,000 rows per call.
import { loadTaxonomy } from './gpt.ts';
const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_ANON_KEY!, token = process.env.INGEST_TOKEN!;
const cats = loadTaxonomy();
if (cats.some((c) => c.path.includes(undefined as never))) throw new Error('broken taxonomy path');
let n = 0;
for (let i = 0; i < cats.length; i += 1000) {
  const rows = cats.slice(i, i + 1000).map(({ full_ar, full_en, ...c }) => c);
  const res = await fetch(`${url}/rest/v1/rpc/load_gpt`, {
    method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_rows: rows }),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  n += Number(await res.text());
}
console.log(`google taxonomy: ${n} categories loaded`);
