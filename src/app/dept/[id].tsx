import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProductGrid } from '@/components/product-grid';
import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { browseProducts, usingSampleData, type BrowseRow } from '@/lib/data';
import { findDepartment } from '@/lib/taxonomy';

export default function DepartmentScreen() {
  const { id, group } = useLocalSearchParams<{ id: string; group?: string }>();
  const dept = findDepartment(id);
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [groupId, setGroupId] = useState<string | undefined>(group);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!dept) return;
    let alive = true;
    setRows(null);
    setError(false);
    const groups = groupId ? dept.groups.filter((g) => g.id === groupId) : dept.groups;
    browseProducts(groups, groupId ? 80 : 60)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [dept, groupId, retry]);

  if (!dept) {
    return (
      <View style={[st.screen, st.center]}>
        <Text style={st.text}>هذا القسم مو موجود.</Text>
      </View>
    );
  }

  const chips = (
    <View style={st.chips}>
      {[{ id: undefined as string | undefined, name: 'الكل' }, ...dept.groups].map((g) => {
        const on = groupId === g.id;
        return (
          <Pressable key={g.id ?? 'all'} onPress={() => setGroupId(g.id)} style={[st.chip, on && st.chipOn]} accessibilityState={{ selected: on }}>
            <Text style={[st.chipText, on && { color: c.onAccent, fontWeight: '700' }]}>{g.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={st.screen}>
      <Stack.Screen options={{ title: `${dept.icon} ${dept.name}` }} />
      <View style={st.inner}>
        {chips}
        {error ? (
          <View style={st.center}>
            <Text style={st.text}>ما قدرنا نجيب المنتجات. تأكد من الإنترنت.</Text>
            <Pressable onPress={() => setRetry((n) => n + 1)} style={st.btn}>
              <Text style={st.btnText}>حاول مرة ثانية</Text>
            </Pressable>
          </View>
        ) : rows === null ? (
          <ActivityIndicator style={{ marginTop: Spacing.five }} />
        ) : (
          <ProductGrid
            rows={rows}
            empty={<Text style={[st.hint, { textAlign: 'center', marginTop: Spacing.five }]}>ما فيه منتجات هني للحين. أول ما تنضاف أسعارها بتطلع.</Text>}
            footer={usingSampleData ? <Text style={st.hint}>الأسعار هنا أمثلة تجريبية.</Text> : undefined}
          />
        )}
      </View>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    inner: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.two },
    chips: { gap: 6, paddingVertical: Spacing.three, paddingHorizontal: 5, flexDirection: 'row', flexWrap: 'wrap' },
    chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.background, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
    chipOn: { backgroundColor: c.accent, borderColor: c.accent },
    chipText: { color: c.text, fontSize: 14 },
    hint: { color: c.textSecondary, fontSize: 13, marginVertical: Spacing.two, textAlign: 'right' },
    center: { alignItems: 'center', justifyContent: 'center', marginTop: Spacing.five, gap: Spacing.three },
    text: { color: c.text, textAlign: 'center' },
    btn: { backgroundColor: c.text, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
    btnText: { color: c.background, fontWeight: '600' },
  });
