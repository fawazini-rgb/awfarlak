// Google Product Taxonomy files (data/google-taxonomy.*.txt, from google.com/basepages/producttype).
import { readFileSync } from 'node:fs';

export type Cat = { id: number; parent_id: number | null; depth: number; name_ar: string; name_en: string; path: number[]; full_ar: string; full_en: string };

function read(lang: string): Map<number, string> {
  const m = new Map<number, string>();
  for (const line of readFileSync(new URL(`../../data/google-taxonomy.${lang}.txt`, import.meta.url), 'utf8').split('\n')) {
    const x = /^(\d+) - (.+)$/.exec(line.trim());
    if (x) m.set(Number(x[1]), x[2]);
  }
  return m;
}

export function loadTaxonomy(): Cat[] {
  const ar = read('ar-SA'), en = read('en-US');
  const byEn = new Map<string, number>();
  for (const [id, full] of en) byEn.set(full, id);
  const out: Cat[] = [];
  for (const [id, fullEn] of en) {
    const parts = fullEn.split(' > ');
    const path = parts.map((_, i) => byEn.get(parts.slice(0, i + 1).join(' > '))!);
    const fullAr = ar.get(id) ?? fullEn;
    out.push({
      id, parent_id: path.length > 1 ? path[path.length - 2] : null, depth: parts.length,
      name_ar: fullAr.split(' > ').at(-1)!, name_en: parts.at(-1)!, path, full_ar: fullAr, full_en: fullEn,
    });
  }
  return out;
}
