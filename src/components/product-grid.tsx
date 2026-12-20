import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';

import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { getStores, type BrowseRow } from '@/lib/data';
import { kwd, perContainer, UNIT_AR } from '@/lib/pricing';

/** Columns for the space the grid has: 2 on phones, up to 5 on a wide screen. */
export function useColumns(min = 2, tile = 170, available?: number) {
  const { width } = useWindowDimensions();
  return Math.max(min, Math.min(5, Math.floor((available ?? Math.min(width, MaxContentWidth)) / tile)));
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

  return (
    <Link href={{ pathname: '/product/[id]', params: { id: String(item.id) } }} asChild>
      <Pressable style={width ? { width } : { flex: 1 }} accessibilityLabel={item.nameAr}>
        <View style={st.card}>
          <View style={st.imgBox}>
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={st.img} contentFit="contain" transition={150} />
            ) : (
              <Text style={st.noImg}>🛒</Text>
            )}
            {deal && (
              <View style={[st.badge, st.badgeHot]}>
                <Text style={st.badgeSaveText}>🔥 خصم {deal.pct}٪</Text>
              </View>
            )}
            {saving != null && (
              <View style={[st.badge, st.badgeSave]}>
                <Text style={st.badgeSaveText}>وفّر {saving}٪</Text>
              </View>
            )}
          </View>
          <Text style={st.name} numberOfLines={2}>
            {item.nameAr}
          </Text>
          {item.atStore && !deal ? (
            <>
              <Text style={st.price}>{kwd(item.atStore.price)}</Text>
              <Text style={st.per} numberOfLines={1}>
                {store ?? ''}{item.atStore.inStock ? '' : ' · غير متوفر حالياً'}
              </Text>
            </>
          ) : deal ? (
            <>
              <Text style={st.price}>
                {kwd(deal.price)} <Text style={st.was}>{deal.wasPrice.toFixed(3)}</Text>
              </Text>
              <Text style={st.per} numberOfLines={1}>
                {store ?? ''}
              </Text>
            </>
          ) : item.minPrice != null || item.bestUnitPrice != null ? (
            <>
              <Text style={st.price}>{kwd(item.minPrice ?? item.bestUnitPrice!)}</Text>
              <Text style={st.per} numberOfLines={1}>
                {item.bestUnitPrice != null && !perContainer(item.unit) ? `${kwd(item.bestUnitPrice)} / ${UNIT_AR[item.unit]}` : ''}
                {store ? (item.bestUnitPrice != null && !perContainer(item.unit) ? ` · ${store}` : store) : ''}
              </Text>
            </>
          ) : (
            <Text style={st.per}>ما فيه سعر حالي</Text>
          )}
          <View style={[st.cta, many && st.ctaMany]}>
            <Text style={[st.ctaText, many && st.ctaTextMany]}>{many ? `قارن ${item.storeCount} محلات` : 'محل واحد للحين'}</Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

/** A titled horizontal row of products, like a shelf. */
export function ProductShelf({ title, rows, onMore }: { title: string; rows: BrowseRow[]; onMore?: () => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  if (!rows.length) return null;
  return (
    <View style={st.shelf}>
      <View style={st.shelfHead}>
        <Text style={st.shelfTitle}>{title}</Text>
        {onMore && (
          <Pressable onPress={onMore} hitSlop={8}>
            <Text style={st.more}>عرض الكل ‹</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 5, paddingBottom: 4 }}>
        {rows.map((r) => (
          <ProductCard key={r.id} item={r} width={158} />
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
    tile: { padding: 5 },
    card: { flex: 1, backgroundColor: c.background, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 10, gap: 3 },
    imgBox: { aspectRatio: 1, backgroundColor: '#ffffff', borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    img: { width: '88%', height: '88%' },
    noImg: { fontSize: 30, opacity: 0.35 },
    badge: { position: 'absolute', top: 6, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
    badgeSave: { right: 6, backgroundColor: c.warn },
    badgeHot: { right: 6, backgroundColor: '#d92d20' },
    was: { color: c.textSecondary, fontSize: 12, fontWeight: '400', textDecorationLine: 'line-through' },
    badgeSaveText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
    name: { color: c.text, fontSize: 13, lineHeight: 19, minHeight: 38, textAlign: 'right', marginTop: 4 },
    price: { color: c.text, fontSize: 17, fontWeight: '800', textAlign: 'right' },
    per: { color: c.textSecondary, fontSize: 11.5, textAlign: 'right', minHeight: 16 },
    cta: { marginTop: 6, borderRadius: 8, paddingVertical: 7, alignItems: 'center', backgroundColor: c.card },
    ctaMany: { backgroundColor: c.accent },
    ctaText: { color: c.textSecondary, fontSize: 12, fontWeight: '600' },
    ctaTextMany: { color: c.onAccent, fontWeight: '700' },
    shelf: { marginBottom: Spacing.four },
    shelfHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.two, paddingHorizontal: 5 },
    shelfTitle: { color: c.text, fontSize: 17, fontWeight: '800', textAlign: 'right' },
    more: { color: c.ok, fontSize: 13, fontWeight: '600' },
  });
