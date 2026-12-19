import { Link, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ProductGrid, useColumns } from '@/components/product-grid';
import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { getOffers, searchProducts, usingSampleData, type SearchRow } from '@/lib/data';
import { compare, isLive } from '@/lib/pricing';
import { usePrefs } from '@/lib/prefs';
import { DEPARTMENTS } from '@/lib/taxonomy';

export default function HomeScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { prefs } = usePrefs();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<SearchRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const deptCols = useColumns(3, 150);
  const searching = q.trim().length > 0;

  useEffect(() => {
    if (!searching) return;
    let alive = true;
    setError(null);
    setRows(null);
    const t = setTimeout(async () => {
      try {
        const found = await searchProducts(q);
        // Sample data: work out the best price here. Live data: the database already did.
        const withBest = usingSampleData
          ? await Promise.all(found.map(async (p) => ({ ...p, bestUnitPrice: compare(await getOffers(p.id), p.freshnessClass, prefs).find(isLive)?.unitPrice })))
          : found;
        if (alive) setRows(withBest);
      } catch {
        if (alive) setError('ما قدرنا نجيب النتائج. تأكد من الإنترنت وحاول مرة ثانية.');
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, searching, prefs, retry]);

  const searchBox = (
    <View style={st.searchWrap}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="ابحث عن منتج: رز، دياي، حليب، pepsi، باركود"
        placeholderTextColor={c.textSecondary}
        style={st.input}
        returnKeyType="search"
        accessibilityLabel="بحث"
        clearButtonMode="while-editing"
      />
      {searching && (
        <Pressable onPress={() => setQ('')} style={st.clear} accessibilityLabel="امسح البحث">
          <Text style={st.clearText}>✕</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={st.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/settings" style={st.headerLink}>
              الإعدادات
            </Link>
          ),
          headerLeft: () => (
            <Link href="/add" style={st.headerLink}>
              + أضف سعر
            </Link>
          ),
        }}
      />
      <View style={st.inner}>
        {searchBox}
        {!searching ? (
          <ScrollView contentContainerStyle={{ paddingBottom: Spacing.five }}>
            <Text style={st.h2}>تسوّق حسب القسم</Text>
            <View style={st.deptGrid}>
              {DEPARTMENTS.map((d) => (
                <Link key={d.id} href={{ pathname: '/dept/[id]', params: { id: d.id } }} asChild>
                  <Pressable style={StyleSheet.flatten([st.deptTile, { flexBasis: `${100 / deptCols}%`, maxWidth: `${100 / deptCols}%` }])} accessibilityLabel={d.name}>
                    <View style={st.deptCard}>
                      <Text style={st.deptIcon}>{d.icon}</Text>
                      <Text style={st.deptName} numberOfLines={2}>
                        {d.name}
                      </Text>
                    </View>
                  </Pressable>
                </Link>
              ))}
            </View>
            <Text style={st.h2}>وصول سريع</Text>
            <View style={st.quick}>
              {DEPARTMENTS.flatMap((d) => d.groups.slice(0, 2).map((g) => ({ d, g }))).map(({ d, g }) => (
                <Link key={d.id + g.id} href={{ pathname: '/dept/[id]', params: { id: d.id, group: g.id } }} asChild>
                  <Pressable style={st.chip}>
                    <Text style={st.chipText}>{g.name}</Text>
                  </Pressable>
                </Link>
              ))}
            </View>
            {usingSampleData && <Text style={st.hint}>الأسعار والمنتجات هنا أمثلة تجريبية، مو أسعار حقيقية.</Text>}
          </ScrollView>
        ) : error ? (
          <View style={st.center}>
            <Text style={st.text}>{error}</Text>
            <Pressable onPress={() => setRetry((n) => n + 1)} style={st.btn}>
              <Text style={st.btnText}>حاول مرة ثانية</Text>
            </Pressable>
          </View>
        ) : rows === null ? (
          <ActivityIndicator style={{ marginTop: Spacing.five }} />
        ) : (
          <ProductGrid rows={rows} empty={<Text style={[st.hint, { textAlign: 'center', marginTop: Spacing.five }]}>ما لقينا شي. جرّب اسم ثاني أو باركود.</Text>} />
        )}
      </View>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    inner: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.two, paddingTop: Spacing.three },
    headerLink: { color: c.text, fontSize: 15, paddingHorizontal: Spacing.two },
    searchWrap: { marginHorizontal: 5, marginBottom: Spacing.two, justifyContent: 'center' },
    input: { backgroundColor: c.background, borderWidth: 1, borderColor: c.line, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, paddingLeft: 40, fontSize: 16, color: c.text, textAlign: 'right', minHeight: 48 },
    clear: { position: 'absolute', left: 4, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    clearText: { color: c.textSecondary, fontSize: 16 },
    h2: { color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'right', marginTop: Spacing.three, marginBottom: Spacing.two, marginHorizontal: 5 },
    deptGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    deptTile: { padding: 5 },
    deptCard: { flex: 1, backgroundColor: c.background, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingVertical: 18, paddingHorizontal: 8, alignItems: 'center', gap: 8, minHeight: 112 },
    deptIcon: { fontSize: 34 },
    deptName: { color: c.text, fontSize: 14, fontWeight: '600', textAlign: 'center', lineHeight: 20 },
    quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginHorizontal: 5 },
    chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.background, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    chipText: { color: c.text, fontSize: 13 },
    hint: { color: c.textSecondary, fontSize: 13, marginVertical: Spacing.two, textAlign: 'right' },
    center: { alignItems: 'center', marginTop: Spacing.five, gap: Spacing.three },
    text: { color: c.text, textAlign: 'center' },
    btn: { backgroundColor: c.text, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
    btnText: { color: c.background, fontWeight: '600' },
  });
