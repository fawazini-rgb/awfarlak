// «مؤشر غلاء الكويت» (fixed feature 14): what one fixed basket of everyday products costs, month by month.
// The numbers are made every morning by scripts/maint/price-index.ts and kept on the images branch.
import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { kwd } from '@/lib/pricing';

const SRC = 'https://raw.githubusercontent.com/fawazini-rgb/awfarlak/images/index/kuwait.json';
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthName = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

type Data = {
  updated: string;
  basket: { id: number; name: string }[];
  days: { date: string; total: number; prices: Record<string, number> }[];
  months: { month: string; total: number; days: number; change: number | null }[];
};

export default function PriceIndexScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [d, setD] = useState<Data | null | undefined>();
  useEffect(() => { fetch(SRC).then((r) => r.json()).then(setD).catch(() => setD(null)); }, []);

  if (d === undefined) return <ActivityIndicator style={{ marginTop: Spacing.five }} />;
  if (!d) return <Text style={[st.sub, { padding: Spacing.four, textAlign: 'center' }]}>ما قدرنا نجيب المؤشر. حاول بعد شوي.</Text>;
  const now = d.months.at(-1)!;
  const today = d.days.at(-1)!;
  const max = Math.max(...d.days.map((x) => x.total));
  const min = Math.min(...d.days.map((x) => x.total));

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.inner}>
      <Stack.Screen options={{ title: 'مؤشر غلاء الكويت' }} />
      <View style={[st.box, st.hero]}>
        <Text style={st.label}>سعر سلة المقاضي الثابتة · {monthName(now.month)}</Text>
        <Text style={st.big}>{kwd(now.total)}</Text>
        {now.change == null ? (
          <Text style={st.sub}>أول شهر للمؤشر. نسبة الزيادة أو النقص تطلع من الشهر الجاي.</Text>
        ) : (
          <Text style={[st.change, { color: now.change > 0 ? c.deal : c.ok }]}>
            {now.change > 0 ? `▲ زاد ${now.change}%` : now.change < 0 ? `▼ نقص ${Math.abs(now.change)}%` : 'ما تغيّر'} عن الشهر اللي قبله
          </Text>
        )}
        <Text style={st.sub}>متوسط {now.days} يوم · اليوم {kwd(today.total)} · آخر تحديث {new Date(d.updated).toLocaleDateString('ar-KW')}</Text>
      </View>

      <View style={st.box}>
        <Text style={st.h}>كل يوم</Text>
        <View style={st.chart}>
          {d.days.slice(-60).map((x) => (
            <View key={x.date} style={st.barWrap}>
              <View style={[st.bar, { height: 20 + (max > min ? ((x.total - min) / (max - min)) * 80 : 40) }]} />
            </View>
          ))}
        </View>
        <Text style={st.sub}>من {d.days[0].date} إلى {today.date} · أعلى {kwd(max)} · أقل {kwd(min)}</Text>
      </View>

      {d.months.length > 1 && (
        <View style={st.box}>
          <Text style={st.h}>كل شهر</Text>
          {[...d.months].reverse().map((m) => (
            <View key={m.month} style={st.row}>
              <Text style={st.name}>{monthName(m.month)}</Text>
              {m.change != null && <Text style={[st.sub, { color: m.change > 0 ? c.deal : c.ok }]}>{m.change > 0 ? '+' : ''}{m.change}%</Text>}
              <Text style={st.price}>{kwd(m.total)}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={st.box}>
        <Text style={st.h}>شنو في السلة ({d.basket.length} منتج)</Text>
        <Text style={st.sub}>كل منتج بأرخص سعر له اليوم في أي محل، وبنفس الحجم دايماً.</Text>
        {d.basket.map((b) => (
          <Pressable key={b.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(b.id) } })} style={st.row} accessibilityRole="link">
            <Text style={st.name}>{b.name}</Text>
            <Text style={st.price}>{today.prices[b.id] != null ? kwd(today.prices[b.id]) : '-'}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    inner: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    box: { backgroundColor: c.background, borderRadius: Radius.card, borderWidth: 1, borderColor: c.line, padding: 16, gap: 8 },
    hero: { borderColor: c.sel, borderWidth: 2, alignItems: 'flex-start' },
    label: { color: c.link, fontSize: 13, fontWeight: '700', textAlign: 'right', alignSelf: 'stretch' },
    big: { color: c.text, fontSize: 38, fontWeight: '700', alignSelf: 'stretch', textAlign: 'right' },
    change: { fontSize: 16, fontWeight: '700', alignSelf: 'stretch', textAlign: 'right' },
    h: { color: c.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
    sub: { color: c.textSecondary, fontSize: 12.5, textAlign: 'right', alignSelf: 'stretch' },
    chart: { flexDirection: 'row-reverse', alignItems: 'flex-end', height: 110, gap: 4 },
    barWrap: { flex: 1, maxWidth: 28, justifyContent: 'flex-end' },
    bar: { backgroundColor: c.sel, borderRadius: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line },
    name: { flex: 1, color: c.text, fontSize: 14, textAlign: 'right' },
    price: { color: c.text, fontSize: 14, fontWeight: '700' },
  });
