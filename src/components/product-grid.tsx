import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';

import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { getStores, type BrowseRow } from '@/lib/data';
import { kwd, perContainer, UNIT_AR } from '@/lib/pricing';
import { Icon, SectionHead } from '@/components/ui';

/** Columns for the space the grid has: 2 on phones, up to 5 on a wide screen. */
export function useColumns(min = 2, tile = 170, available?: number) {
  const { width } = useWindowDimensions();
  return Math.max(min, Math.min(5, Math.floor((available ?? Math.min(width, MaxContentWidth)) / tile)));
}

/** Smaller picture where the store's image server can resize (Shopify: Blink, Level Up, Makani). */
function thumb(url: string): string {
  if (/cdn\.shopify\.com\//.test(url)) return url + (url.includes('?') ? '&' : '?') + 'width=360';
  return url;
}

let storeNames: Map<string, string> | null = null;
let storeNamesLoading: Promise<Map<string, string>> | null = null;
/** Arabic store names by id, loaded once and shared by every card. */
export function useStoreNames() {
  const [names, setNames] = useState(storeNames);
  useEffect(() => {
    if (storeNames) return;
    storeNamesLoading ??= getStores().then((s) => (storeNames = new Map(s.map((x) => [x.id, x.nameAr]))));
    storeNamesLoading.then(setNames).catch(() => (storeNamesLoading = null));
  }, []);
  return names;
}

export function ProductCard({ item, width }: { item: BrowseRow; width?: number }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const names = useStoreNames();
  const many = (item.storeCount ?? 0) > 1;
  const deal = item.deal ?? (item.discountPct ? { price: item.discountPrice!, wasPrice: item.discountWas!, pct: item.discountPct, store: item.discountStore ?? '', observedAt: '' } : undefined);
  const saving = !deal && many && (item.savingPct ?? 0) >= 5 ? item.savingPct : undefined;
  const store = item.atStore ? names?.get(item.atStore.store) : deal ? names?.get(deal.store) : item.cheapestStore ? names?.get(item.cheapestStore) : undefined;

  const price = item.atStore && !deal ? item.atStore.price : deal ? deal.price : item.minPrice ?? item.bestUnitPrice;
  const perLine = !deal && !item.atStore && item.bestUnitPrice != null && !perContainer(item.unit) ? `${kwd(item.bestUnitPrice)} / ${UNIT_AR[item.unit]}` : '';
  return (
    <Link href={{ pathname: '/product/[id]', params: { id: String(item.id) } }} asChild>
      <Pressable style={width ? { width } : { flex: 1 }} accessibilityLabel={item.nameAr}>
        <View style={st.card}>
          <View style={st.imgBox}>
            {item.imageUrl ? (
              <Image source={{ uri: thumb(item.imageUrl) }} style={st.img} contentFit="contain" transition={150} />
            ) : (
              <Icon name="basket-outline" size={40} color={c.line} />
            )}
            {deal && (
              <View style={st.ribbon}>
                <Text style={st.ribbonText}>خصم {deal.pct}٪</Text>
              </View>
            )}
            {saving != null && (
              <View style={[st.ribbon, st.ribbonSave]}>
                <Text style={[st.ribbonText, { color: '#1a1a1a' }]}>وفّر {saving}٪</Text>
              </View>
            )}
          </View>
          <Text style={st.name} numberOfLines={2}>{item.nameAr}</Text>
          {price != null ? (
            <View style={st.priceRow}>
              <Text style={[st.price, deal && { color: c.accent }]}>{kwd(price)}</Text>
              {deal?.wasPrice ? <Text style={st.was}>{deal.wasPrice.toFixed(3)}</Text> : null}
            </View>
          ) : (
            <Text style={st.per}>ما فيه سعر حالي</Text>
          )}
          <View style={st.meta}>
            {store ? (
              <View style={st.storeChip}>
                <Icon name="storefront-outline" size={12} color={c.textSecondary} />
                <Text style={st.storeText} numberOfLines={1}>{store}</Text>
              </View>
            ) : null}
            {perLine ? <Text style={st.per} numberOfLines={1}>{perLine}</Text> : null}
            {item.atStore && !item.atStore.inStock ? <Text style={[st.per, { color: c.warn }]}>غير متوفر حالياً</Text> : null}
          </View>
          {many ? (
            <View style={st.cta}>
              <Icon name="scale-balance" size={14} color="#fff" />
              <Text style={st.ctaText}>قارن {item.storeCount} محلات</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}

/** A titled horizontal row of products, like a shelf. */
export function ProductShelf({ title, icon, rows, onMore }: { title: string; icon?: string; rows: BrowseRow[]; onMore?: () => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  if (!rows.length) return null;
  return (
    <View style={st.shelf}>
      <SectionHead title={title} icon={icon} onMore={onMore} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 5, paddingBottom: 8, paddingTop: 2 }}>
        {rows.map((r) => (
          <ProductCard key={r.id} item={r} width={170} />
        ))}
      </ScrollView>
    </View>
  );
}

type Props = {
  rows: BrowseRow[];
  header?: React.ReactElement;
  empty?: React.ReactElement;
  footer?: React.ReactElement;
  /** Width the grid has, when something (like the side menu) takes part of the screen. */
  width?: number;
};

export function ProductGrid({ rows, header, empty, footer, width }: Props) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const cols = useColumns(2, width && width < 400 ? 140 : 175, width);

  const render: ListRenderItem<BrowseRow> = ({ item }) => (
    <View style={StyleSheet.flatten([st.tile, { flexBasis: `${100 / cols}%`, maxWidth: `${100 / cols}%` }])}>
      <ProductCard item={item} />
    </View>
  );

  return (
    <FlatList
      key={cols}
      data={rows}
      numColumns={cols}
      keyExtractor={(p) => String(p.id)}
      renderItem={render}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      contentContainerStyle={st.list}
    />
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    list: { paddingBottom: Spacing.five },
    tile: { padding: 6 },
    card: { flex: 1, backgroundColor: c.background, borderRadius: 18, padding: 10, gap: 4, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
    imgBox: { aspectRatio: 1, backgroundColor: '#ffffff', borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    img: { width: '86%', height: '86%' },
    ribbon: { position: 'absolute', top: 8, right: 8, backgroundColor: c.accent, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
    ribbonSave: { backgroundColor: c.sun },
    ribbonText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
    name: { color: c.text, fontSize: 13.5, lineHeight: 20, minHeight: 40, textAlign: 'right', marginTop: 6, fontWeight: '600' },
    priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
    price: { color: c.text, fontSize: 18, fontWeight: '900', textAlign: 'right' },
    was: { color: c.textSecondary, fontSize: 12.5, textDecorationLine: 'line-through' },
    meta: { gap: 3, minHeight: 22 },
    storeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: c.card, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
    storeText: { color: c.textSecondary, fontSize: 11.5, fontWeight: '600' },
    per: { color: c.textSecondary, fontSize: 11.5, textAlign: 'right' },
    cta: { marginTop: 6, flexDirection: 'row', gap: 6, borderRadius: 10, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent },
    ctaText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
    shelf: { marginBottom: 28 },
  });
