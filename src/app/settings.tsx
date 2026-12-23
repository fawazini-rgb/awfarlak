import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useAuth } from '@/lib/auth';
import { usingSampleData } from '@/lib/data';
import { usePrefs } from '@/lib/prefs';
import { STORES } from '@/lib/sample-data';

const AREAS = ['الجهراء', 'المنطقة الرابعة', 'العاصمة', 'حولي', 'الفروانية', 'الأحمدي', 'مبارك الكبير', 'الكويت كلها'];

export default function SettingsScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { prefs, setPrefs } = usePrefs();
  const coops = STORES.filter((s) => s.isCoop);
  const { session, signInWithEmail, verifyEmailCode, signOut, deleteAccount } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.inner}>
      <Pressable onPress={() => router.push('/price-index')} style={st.row} accessibilityRole="link">
        <Text style={st.label}>📈 مؤشر غلاء الكويت</Text>
        <Text style={st.sub}>كم صار سعر سلة المقاضي هالشهر ›</Text>
      </Pressable>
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

      {!usingSampleData && (
        <>
          <Text style={st.h}>حسابي</Text>
          {session ? (
            <>
              <Text style={st.sub}>{session.user.email}</Text>
              <Text style={[st.sub, { color: c.ok }]}>✓ كل شي محفوظ في حسابك: مشترياتك، سلتك، المفضلة، وتفضيلاتك.</Text>
              <Pressable onPress={signOut} style={st.btnGhost}>
                <Text style={st.chipText}>تسجيل الخروج</Text>
              </Pressable>
              {confirmDelete ? (
                <View style={{ gap: Spacing.two }}>
                  <Text style={st.sub}>متأكد؟ بننمسح حسابك وبياناتك، والأسعار اللي أضفتها تبقى بدون اسمك.</Text>
                  <Pressable onPress={() => deleteAccount().catch(() => setMsg('ما قدرنا نحذف الحساب. حاول مرة ثانية.'))} style={st.btnDanger}>
                    <Text style={st.btnText}>إيه، احذف حسابي</Text>
                  </Pressable>
                  <Pressable onPress={() => setConfirmDelete(false)} style={st.btnGhost}>
                    <Text style={st.chipText}>لا، رجوع</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => setConfirmDelete(true)} style={st.btnGhost}>
                  <Text style={[st.chipText, { color: c.warn }]}>احذف حسابي</Text>
                </Pressable>
              )}
            </>
          ) : (
            <View style={{ gap: Spacing.two }}>
              <Text style={st.sub}>سجّل دخول بإيميلك عشان ينحفظ كل شي في حسابك للأبد: مشترياتك السابقة، وسلتك، والمفضلة، ومنطقتك وجمعياتك، وتلقاها على أي جهاز.</Text>
              <TextInput value={email} onChangeText={setEmail} placeholder="إيميلك" autoCapitalize="none" keyboardType="email-address" style={st.input} accessibilityLabel="الإيميل" />
              <Pressable onPress={() => signInWithEmail(email.trim()).then(() => { setSent(true); setMsg('أرسلنا لك رابط دخول على إيميلك. افتحه من نفس هالجهاز.'); }).catch(() => setMsg('ما قدرنا نرسل الرابط. تأكد من الإيميل وحاول بعد دقيقة.'))} style={st.btn} disabled={!email.includes('@')}>
                <Text style={st.btnText}>أرسل لي رابط الدخول</Text>
              </Pressable>
              {sent && (
                <>
                  <TextInput value={code} onChangeText={setCode} placeholder="أو اكتب الرمز اللي في الإيميل" keyboardType="number-pad" style={st.input} accessibilityLabel="رمز الدخول" />
                  {code.length >= 6 && (
                    <Pressable onPress={() => verifyEmailCode(email.trim(), code.trim()).catch(() => setMsg('الرمز غلط أو انتهى.'))} style={st.btnGhost}>
                      <Text style={st.chipText}>ادخل بالرمز</Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          )}
          {msg && <Text style={st.sub}>{msg}</Text>}
        </>
      )}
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
    input: { borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, color: c.text, textAlign: 'right', fontSize: 15 },
    h: { color: c.text, fontSize: 18, fontWeight: '700', marginTop: Spacing.three, textAlign: 'right' },
    sub: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { borderWidth: 1, borderColor: c.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    chipOn: { backgroundColor: c.accent, borderColor: c.accent },
    chipText: { color: c.text, fontSize: 14 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: c.line },
    label: { color: c.text, fontSize: 16, flex: 1, textAlign: 'right' },
    btn: { backgroundColor: c.text, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
    btnText: { color: c.background, fontWeight: '600', fontSize: 16 },
    btnGhost: { borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
    btnDanger: { backgroundColor: c.warn, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  });
