// Filter bar above product lists (search, departments, groups, stores, deals): sort, brand, type, size and store,
// built from the shown products themselves.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { BrowseRow } from '@/lib/data';
import { brandOf, facet, formOf, sizeOf, type Facet } from '@/lib/filters';
import type { Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { ProductGrid, useStoreNames } from './product-grid';

export type Sort = 'deals' | 'cheap' | 'dear' | 'name' | 'stores';
export type Picks = { sort: Sort; brand?: string; form?: string; size?: string; store?: string };

export function useFacets(rows: BrowseRow[] | null) {
  const names = useStoreNames();
  return useMemo(() => {
    const r = rows ?? [];
    const brands = facet(r, (x) => { const b = brandOf(x.nameAr); return b ? { key: b, label: b } : null; }, 2, 12);
    // Types (powder, liquid, cream…) only where most products have one: in fruit or meat lists "آيس كريم" read as cream.
    const typed = r.filter((x) => formOf(x.nameAr)).length;
    const forms = typed >= r.length * 0.4 ? facet(r, (x) => { const f = formOf(x.nameAr); return f ? { key: f, label: f } : null; }, 2, 9) : [];
    const sizes = facet(r, (x) => sizeOf(x.matchKey), 1, 16);
    const storeCount = new Map<string, number>();
    for (const x of r) for (const s of x.stores ?? []) storeCount.set(s, (storeCount.get(s) ?? 0) + 1);
    const stores: Facet[] = [...storeCount].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ key: k, label: names?.get(k) ?? k, count: n }));
    return { brands, forms, sizes, stores };
  }, [rows, names]);
}

export function applyPicks(rows: BrowseRow[], p: Picks): BrowseRow[] {
  const price = (x: BrowseRow) => x.minPrice ?? Infinity;
  const out = rows.filter((x) =>
    (!p.brand || brandOf(x.nameAr) === p.brand) &&
    (!p.form || formOf(x.nameAr) === p.form) &&
    (!p.size || sizeOf(x.matchKey)?.key === p.size) &&
    (!p.store || (x.stores ?? []).includes(p.store)));
  if (p.sort === 'cheap') return [...out].sort((a, b) => price(a) - price(b));
  if (p.sort === 'dear') return [...out].sort((a, b) => (b.minPrice ?? -1) - (a.minPrice ?? -1));
  if (p.sort === 'name') return [...out].sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar'));
  if (p.sort === 'stores') return [...out].sort((a, b) => (b.storeCount ?? 0) - (a.storeCount ?? 0) || price(a) - price(b));
  return out;
}

// Fawaz 2026-12-22: sort the products themselves (price up/down, name), not deals first.
const SORTS: [Sort, string][] = [['deals', 'الأنسب'], ['cheap', 'السعر: الأقل أولاً'], ['dear', 'السعر: الأعلى أولاً'], ['name', 'الاسم (أ - ي)'], ['stores', 'الأكثر مقارنة']];

export function SearchFilters({ rows, picks, onChange, shown }: { rows: BrowseRow[]; picks: Picks; onChange: (p: Picks) => void; shown: number }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const f = useFacets(rows);
  const row = (title: string, list: Facet[], key: 'brand' | 'form' | 'size' | 'store') =>
    list.length > 1 || picks[key] ? (
      <View style={st.line} key={key}>
        <Text style={st.title}>{title}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
          {list.map((x) => {
            const on = picks[key] === x.key;
            return (
              <Pressable key={x.key} onPress={() => onChange({ ...picks, [key]: on ? undefined : x.key })} style={[st.chip, on && st.on]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <Text style={[st.text, on && st.onText]}>{x.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    ) : null;
  const any = picks.brand || picks.form || picks.size || picks.store;
  return (
    <View style={st.box}>
      <View style={st.line}>
        <Text style={st.title}>الترتيب</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
          {SORTS.map(([k, label]) => (
            <Pressable key={k} onPress={() => onChange({ ...picks, sort: k })} style={[st.chip, picks.sort === k && st.on]} accessibilityRole="button" accessibilityState={{ selected: picks.sort === k }}>
              <Text style={[st.text, picks.sort === k && st.onText]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {row('الماركة', f.brands, 'brand')}
      {row('النوع', f.forms, 'form')}
      {row('الحجم', f.sizes, 'size')}
      {row('المتجر', f.stores, 'store')}
      <View style={st.foot}>
        <Text style={st.count}>{shown} من {rows.length} منتج</Text>
        {any ? (
          <Pressable onPress={() => onChange({ sort: picks.sort })} accessibilityRole="button">
            <Text style={st.clear}>مسح الفلاتر ✕</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** A product grid with the sort and filter bar under its header. Filters reset when `resetKey` or the rows change. */
// Departments and store pages open cheapest first (Fawaz 2026-12-23, a site rule); other lists keep 'deals'.
// `growing`: the list gets longer while it is open ("عرض المزيد"), so new rows keep the visitor's filters.
export function FilteredGrid({ rows, width, header, empty, resetKey, sort = 'deals', growing, onSort, footer }: { rows: BrowseRow[]; width: number; header?: ReactElement; empty?: ReactElement; resetKey?: string; sort?: Sort; growing?: boolean; onSort?: (s: Sort) => void; footer?: ReactElement }) {
  const [picks, setPicks] = useState<Picks>({ sort });
  const list = growing ? undefined : rows;
  useEffect(() => setPicks({ sort }), [resetKey, list, sort]);
  const change = (p: Picks) => { if (p.sort !== picks.sort) onSort?.(p.sort); setPicks(p); };
  const shown = useMemo(() => applyPicks(rows, picks), [rows, picks]);
  const bar = rows.length > 1 ? <SearchFilters rows={rows} picks={picks} onChange={change} shown={shown.length} /> : null;
  return <ProductGrid rows={shown} width={width} header={<>{header}{bar}</>} empty={empty} footer={footer} />;
}

const styles = (c: Palette) =>
  StyleSheet.create({
    box: { gap: 6, marginBottom: 10, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: c.line },
    line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    title: { color: c.text, fontWeight: '700', fontSize: 13, width: 56 },
    chips: { gap: 6, paddingVertical: 2 },
    chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.background, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, minHeight: 36, justifyContent: 'center' },
    on: { backgroundColor: c.sel, borderColor: c.sel },
    text: { color: c.text, fontSize: 13 },
    onText: { color: c.onSel, fontWeight: '700' },
    count: { color: c.textSecondary, fontSize: 12 },
    foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    clear: { color: c.link, fontWeight: '700', fontSize: 13 },
  });
