import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { usePrefs } from '@/lib/prefs';
import { STORES } from '@/lib/sample-data';

const AREAS = ['الجهراء', 'المنطقة الرابعة', 'العاصمة', 'حولي', 'الفروانية', 'الأحمدي', 'مبارك الكبير', 'الكويت كلها'];

export default function SettingsScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { prefs, setPrefs } = usePrefs();
  const coops = STORES.filter((s) => s.isCoop);

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.inner}>
      <Text style={st.h}>منطقتي</Text>
      <View style={st.chips}>
        {AREAS.map((a) => (
          <Pressable key={a} onPress={() => setPrefs({ area: a })} style={[st.chip, prefs.area === a && st.chipOn]}>
            <Text style={[st.chipText, prefs.area === a && { color: c.onAccent }]}>{a}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={st.sub}>متاجر منطقتك تطلع أول لما يتساوى السعر.</Text>

      <Row st={st} label="احسب التوصيل في السعر النهائي" value={prefs.includeDelivery} onChange={(v) => setPrefs({ includeDelivery: v })} />
      <Row st={st} label="اعرض الأسعار القديمة بالمقارنة" value={prefs.showStale} onChange={(v) => setPrefs({ showStale: v })} />

      <Text style={st.h}>أنا مساهم في</Text>
      {coops.map((s) => (
        <Row
          key={s.id}
          st={st}
          label={s.nameAr}
          value={prefs.coopIds.includes(s.id)}
          onChange={(v) => setPrefs({ coopIds: v ? [...prefs.coopIds, s.id] : prefs.coopIds.filter((x) => x !== s.id) })}
        />
      ))}
      <Text style={st.sub}>تشوف سعر المساهمين في جمعياتك، والترتيب يتغيّر لك أنت بس.</Text>
    </ScrollView>
  );
}

function Row({ st, label, value, onChange }: { st: ReturnType<typeof styles>; label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={st.row}>
      <Text style={st.label}>{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.two },
    h: { color: c.text, fontSize: 18, fontWeight: '700', marginTop: Spacing.three, textAlign: 'right' },
    sub: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { borderWidth: 1, borderColor: c.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    chipOn: { backgroundColor: c.accent, borderColor: c.accent },
    chipText: { color: c.text, fontSize: 14 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: c.line },
    label: { color: c.text, fontSize: 16, flex: 1, textAlign: 'right' },
  });
