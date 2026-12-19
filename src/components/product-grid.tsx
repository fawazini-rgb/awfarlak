import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';

import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import type { BrowseRow } from '@/lib/data';
import { kwd, UNIT_AR } from '@/lib/pricing';

/** Columns for the current width: 2 on phones, up to 5 on a wide screen. */
export function useColumns(min = 2, tile = 170) {
  const { width } = useWindowDimensions();
  return Math.max(min, Math.min(5, Math.floor(Math.min(width, MaxContentWidth) / tile)));
}

type Props = {
  rows: BrowseRow[];
  header?: React.ReactElement;
  empty?: React.ReactElement;
  footer?: React.ReactElement;
};

export function ProductGrid({ rows, header, empty, footer }: Props) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const cols = useColumns();

  const render: ListRenderItem<BrowseRow> = ({ item }) => (
    <Link href={{ pathname: '/product/[id]', params: { id: String(item.id) } }} asChild>
      <Pressable style={StyleSheet.flatten([st.tile, { flexBasis: `${100 / cols}%`, maxWidth: `${100 / cols}%` }])} accessibilityLabel={item.nameAr}>
        <View style={st.card}>
          <View style={st.imgBox}>
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={st.img} contentFit="contain" transition={150} accessibilityIgnoresInvertColors />
            ) : (
              <Text style={st.noImg}>لا توجد صورة</Text>
            )}
            {!!item.storeCount && item.storeCount > 1 && (
              <View style={st.badge}>
                <Text style={st.badgeText}>{item.storeCount} محلات</Text>
              </View>
            )}
          </View>
          <Text style={st.name} numberOfLines={2}>
            {item.nameAr}
          </Text>
          {item.bestUnitPrice != null ? (
            <Text style={st.price}>
              {kwd(item.bestUnitPrice)}
              <Text style={st.per}> / {UNIT_AR[item.unit]}</Text>
            </Text>
          ) : (
            <Text style={st.per}>ما فيه سعر حالي</Text>
          )}
          <Text style={st.cta}>قارن الأسعار</Text>
        </View>
      </Pressable>
    </Link>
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
    card: { flex: 1, backgroundColor: c.background, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 10, gap: 4 },
    imgBox: { aspectRatio: 1, backgroundColor: '#ffffff', borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    img: { width: '88%', height: '88%' },
    noImg: { color: '#8a918d', fontSize: 12 },
    badge: { position: 'absolute', top: 6, right: 6, backgroundColor: c.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
    badgeText: { color: c.onAccent, fontSize: 11, fontWeight: '700' },
    name: { color: c.text, fontSize: 13, lineHeight: 19, minHeight: 38, textAlign: 'right', marginTop: 4 },
    price: { color: c.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
    per: { color: c.textSecondary, fontSize: 12, fontWeight: '400', textAlign: 'right' },
    cta: { color: c.ok, fontSize: 12, fontWeight: '600', textAlign: 'right', marginTop: 2 },
  });
