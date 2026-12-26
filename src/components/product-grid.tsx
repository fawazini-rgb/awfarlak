import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';

import { MaxContentWidth, Radius, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { getStores, type BrowseRow } from '@/lib/data';
import { kwd, perContainer, UNIT_AR } from '@/lib/pricing';
import { sizeOf } from '@/lib/filters';
import { Icon, SectionHead, StoreLogo } from '@/components/ui';
import { toggleFavorite, useFavorites } from '@/lib/favorites';
import { shareOnWhatsApp } from '@/lib/share';

/** Columns for the space the grid has: 2 on phones, up to 5 on a wide screen. */
export function useColumns(min = 2, tile = 170, available?: number) {
  const { width } = useWindowDimensions();
  return Math.max(min, Math.min(5, Math.floor((available ?? Math.min(width, MaxContentWidth)) / tile)));
}

/** Smaller picture where the store's image server can resize (Shopify: Blink, Level Up, Makani). */
function thumb(url: string): string {
  url = url.split('#')[0]; // "#similar" is only a label (similar-images.ts)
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
  const favs = useFavorites();
  const fav = favs.includes(item.id);
  const n = item.storeCount ?? 0;
  const many = n > 1;
  const deal = item.deal ?? (item.discountPct ? { price: item.discountPrice!, wasPrice: item.discountWas!, pct: item.discountPct, store: item.discountStore ?? '', observedAt: '' } : undefined);
  const saving = !deal && many && (item.savingPct ?? 0) >= 5 ? item.savingPct : undefined;
  const storeId = item.atStore ? item.atStore.store : deal ? deal.store : item.cheapestStore;
  const store = storeId ? names?.get(storeId) : undefined;
  const price = item.atStore && !deal ? item.atStore.price : deal ? deal.price : item.minPrice ?? item.bestUnitPrice;
  const perLine = !deal && !item.atStore && item.bestUnitPrice != null && !perContainer(item.unit) ? `${kwd(item.bestUnitPrice)} / ${UNIT_AR[item.unit]}` : '';
  // Weight or size as sold (Fawaz 2026-12-22: fruit and vegetables always show their weight in kilograms).
  const sz = sizeOf(item.matchKey);
  const weight = sz ? `${/kgx/.test(item.matchKey ?? '') ? 'الوزن' : 'الحجم'}: ${sz.label}` : '';
  // Cheapest store first, then up to two more.
  const logos = [...new Set([storeId, ...(item.stores ?? [])].filter(Boolean) as string[])].slice(0, 3);
  return (
    <Link href={{ pathname: '/product/[id]', params: { id: String(item.id) } }} asChild>
      <Pressable style={width ? { width } : { flex: 1 }} accessibilityLabel={item.nameAr}>
        <View style={st.card}>
          <View style={st.imgBox}>
            {item.imageUrl ? (
              <>
                <Image source={{ uri: thumb(item.imageUrl) }} style={st.img} contentFit="contain" transition={150} />
                {/* A photo borrowed from a similar product (similar-images.ts): said plainly (fixed rule 5). */}
                {item.imageUrl.endsWith('#similar') ? <Text style={st.similar}>صورة تقريبية</Text> : null}
              </>
            ) : (
              <Icon name="basket-outline" size={40} color={c.sel} />
            )}
            {deal ? (
              <View style={st.ribbon}><Text style={st.ribbonText}>-{deal.pct}%</Text></View>
            ) : saving != null ? (
              <View style={[st.ribbon, st.ribbonSave]}><Text style={[st.ribbonText, { color: c.onSel }]}>وفّر {saving}%</Text></View>
            ) : null}
            <Pressable onPress={(e) => { e.preventDefault?.(); e.stopPropagation?.(); toggleFavorite(item.id); }} style={st.heart} accessibilityRole="button" accessibilityLabel={fav ? 'شيل من المفضلة' : 'أضف للمفضلة'} hitSlop={6}>
              <Icon name={fav ? 'heart' : 'heart-outline'} size={20} color={fav ? c.deal : c.text} />
            </Pressable>
            <Pressable onPress={(e) => { e.preventDefault?.(); e.stopPropagation?.(); shareOnWhatsApp({ id: item.id, name: item.nameAr, price, store }); }} style={[st.heart, st.share]} accessibilityRole="link" accessibilityLabel="شارك بالواتساب">
              <Icon name="whatsapp" size={20} color={c.text} />
            </Pressable>
          </View>
          <View style={st.body}>
            {many ? <View style={st.lowBadge}><Text style={st.lowText}>أرخص سعر</Text></View> : null}
            <Text style={st.name} numberOfLines={2}>{item.nameAr}</Text>
            {price != null ? (
              <View style={st.priceRow}>
                <Text style={[st.price, deal && { color: c.deal }]}>{kwd(price)}</Text>
                {deal?.wasPrice ? <Text style={st.was}>{deal.wasPrice.toFixed(3)}</Text> : null}
              </View>
            ) : (
              <Text style={st.per}>ما فيه سعر حالي</Text>
            )}
            {perLine ? <Text style={st.per} numberOfLines={1}>{perLine}</Text> : null}
            {weight ? <Text style={st.per} numberOfLines={1}>{weight}</Text> : null}
            <View style={st.storesRow}>
              {logos.map((id) => <StoreLogo key={id} id={id} name={names?.get(id) ?? id} size={18} />)}
              <Text style={st.storeText} numberOfLines={1}>{many ? `متوفر في ${n} متاجر` : store ?? ''}</Text>
            </View>
            <View style={st.cta}>
              <Text style={st.ctaText}>{many ? 'قارن الأسعار' : 'شوف السعر'}</Text>
            </View>
          </View>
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
    card: { flex: 1, backgroundColor: c.background, borderRadius: Radius.card, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
    imgBox: { aspectRatio: 1.15, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    img: { width: '78%', height: '82%' },
    similar: { position: 'absolute', bottom: 4, left: 4, fontSize: 10, color: '#555', backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 4, borderRadius: 4, overflow: 'hidden' },
    ribbon: { position: 'absolute', top: 10, right: 10, backgroundColor: c.deal, borderRadius: Radius.badge, paddingHorizontal: 9, paddingVertical: 3 },
    ribbonSave: { backgroundColor: c.sel },
    ribbonText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
    heart: { position: 'absolute', top: 8, left: 8, width: 36, height: 36, borderRadius: 18, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
    share: { top: 50 },
    body: { flex: 1, padding: 10, gap: 5 },
    lowBadge: { alignSelf: 'flex-start', backgroundColor: c.soft, borderRadius: Radius.badge, paddingHorizontal: 8, paddingVertical: 2 },
    lowText: { color: c.link, fontSize: 12, fontWeight: '700' },
    name: { color: c.text, fontSize: 14, lineHeight: 20, minHeight: 40, textAlign: 'right', fontWeight: '500' },
    priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
    price: { color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'right' },
    was: { color: c.textSecondary, fontSize: 12.5, textDecorationLine: 'line-through' },
    storesRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 22 },
    storeText: { flex: 1, color: c.textSecondary, fontSize: 12, textAlign: 'right' },
    per: { color: c.textSecondary, fontSize: 11.5, textAlign: 'right' },
    cta: { marginTop: 'auto', borderRadius: Radius.button, minHeight: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent },
    ctaText: { color: c.onAccent, fontSize: 14, fontWeight: '500' },
    shelf: { marginBottom: 28 },
  });
