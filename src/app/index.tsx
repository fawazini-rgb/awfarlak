import { Link, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { getOffers, searchProducts, usingSampleData } from '@/lib/data';
import { compare, isLive, kwd, UNIT_AR } from '@/lib/pricing';
import { usePrefs } from '@/lib/prefs';
import type { Product } from '@/lib/types';

type Row = Product & { best?: number };

export default function SearchScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { prefs } = usePrefs();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | undefined>();
  const [all, setAll] = useState<Product[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    searchProducts('').then(setAll).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setError(null);
    const t = setTimeout(async () => {
      try {
        const found = await searchProducts(q, cat);
        const withBest = await Promise.all(
          found.map(async (p) => {
            const best = compare(await getOffers(p.id), p.freshnessClass, prefs).find(isLive);
            return { ...p, best: best?.unitPrice };
          }),
        );
        if (alive) setRows(withBest);
      } catch {
        if (alive) setError('ما قدرنا نجيب النتائج. تأكد من الإنترنت وحاول مرة ثانية.');
      }
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, cat, prefs]);

  const cats = useMemo(() => [...new Set(all.map((p) => p.category))], [all]);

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
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="ابحث بالعربي أو English أو الباركود"
          placeholderTextColor={c.textSecondary}
          style={st.input}
          returnKeyType="search"
          accessibilityLabel="بحث"
        />
        <Text style={st.hint}>جرّب: دياي، كلينكس، pepsi، ارز، قهوه</Text>
        <View style={st.chips}>
          {[undefined, ...cats].map((k) => (
            <Pressable key={k ?? 'all'} onPress={() => setCat(k)} style={[st.chip, cat === k && st.chipOn]}>
              <Text style={[st.chipText, cat === k && { color: c.onAccent }]}>{k ?? 'الكل'}</Text>
            </Pressable>
          ))}
        </View>
        {error ? (
          <View style={st.center}>
            <Text style={st.text}>{error}</Text>
            <Pressable onPress={() => setQ((v) => v + '')} style={st.btn}>
              <Text style={st.btnText}>حاول مرة ثانية</Text>
            </Pressable>
          </View>
        ) : rows === null ? (
          <ActivityIndicator style={{ marginTop: Spacing.five }} />
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(p) => String(p.id)}
            ListEmptyComponent={<Text style={[st.hint, st.center]}>{all.length ? 'ما لقينا شي. جرّب اسم ثاني أو باركود.' : 'ما فيه منتجات للحين. أول ما تنضاف الأسعار بتطلع هني.'}</Text>}
            ListFooterComponent={usingSampleData ? <Text style={st.hint}>الأسعار والمنتجات هنا أمثلة تجريبية، مو أسعار حقيقية.</Text> : undefined}
            renderItem={({ item }) => (
              <Link href={{ pathname: '/product/[id]', params: { id: String(item.id) } }} asChild>
                <Pressable style={st.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.name}>{item.nameAr}</Text>
                    <Text style={st.sub}>
                      {item.nameEn} · {item.gtin ?? item.modelNo}
                    </Text>
                  </View>
                  {item.best != null && (
                    <Text style={st.price}>
                      {kwd(item.best)} / {UNIT_AR[item.unit]}
                    </Text>
                  )}
                </Pressable>
              </Link>
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    inner: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three },
    headerLink: { color: c.text, fontSize: 15, paddingHorizontal: Spacing.two },
    input: { borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 12, fontSize: 16, color: c.text, textAlign: 'right', minHeight: 44 },
    hint: { color: c.textSecondary, fontSize: 13, marginVertical: Spacing.two, textAlign: 'right' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.two },
    chip: { borderWidth: 1, borderColor: c.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    chipOn: { backgroundColor: c.accent, borderColor: c.accent },
    chipText: { color: c.text, fontSize: 14 },
    row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.line },
    name: { color: c.text, fontSize: 16, fontWeight: '600', textAlign: 'right' },
    sub: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    price: { color: c.text, fontWeight: '700', fontSize: 14 },
    center: { alignItems: 'center', marginTop: Spacing.five, gap: Spacing.three },
    text: { color: c.text, textAlign: 'center' },
    btn: { backgroundColor: c.text, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
    btnText: { color: c.background, fontWeight: '600' },
  });
