// «امسح الباركود» (fixed feature 12): scan a product and see its price in every store.
import { router, Stack } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BarcodeScanner } from '@/components/barcode-scanner';
import { Radius, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { findByCode } from '@/lib/data';

export default function ScanScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [scanning, setScanning] = useState(true);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const look = useCallback(async (raw: string) => {
    const v = raw.replace(/\D/g, '');
    setCode(v);
    setScanning(false);
    if (v.length < 8) { setMsg('الرقم قصير. الباركود عادة 8 أو 13 رقم.'); return; }
    setMsg('ندوّر...');
    const p = await findByCode(v).catch(() => null);
    if (p) router.replace({ pathname: '/product/[id]', params: { id: String(p.id) } });
    else setMsg(`ما لقينا منتج بالباركود ${v} للحين. نضيف منتجات جديدة كل يوم.`);
  }, []);

  return (
    <View style={st.screen}>
      <Stack.Screen options={{ title: 'امسح الباركود' }} />
      <View style={st.inner}>
        <Text style={st.h}>وجّه الكاميرا على باركود المنتج</Text>
        <Text style={st.sub}>ونفتح لك سعره في كل المحلات.</Text>
        {scanning ? (
          <BarcodeScanner onCode={look} onClose={() => setScanning(false)} />
        ) : (
          <Pressable onPress={() => { setMsg(null); setScanning(true); }} style={st.btn}><Text style={st.btnText}>امسح مرة ثانية</Text></Pressable>
        )}
        <Text style={st.sub}>أو اكتب الرقم اللي تحت الباركود:</Text>
        <View style={st.row}>
          <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="6281007012345" placeholderTextColor={c.textSecondary} style={st.input} onSubmitEditing={() => look(code)} accessibilityLabel="رقم الباركود" />
          <Pressable onPress={() => look(code)} style={st.btn}><Text style={st.btnText}>دوّر</Text></Pressable>
        </View>
        {msg && <Text style={st.msg}>{msg}</Text>}
      </View>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    inner: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: Spacing.three, gap: 12 },
    h: { color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'right' },
    sub: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    row: { flexDirection: 'row', gap: 8 },
    input: { flex: 1, borderWidth: 1, borderColor: c.line, borderRadius: Radius.button, paddingHorizontal: 12, minHeight: 44, color: c.text, textAlign: 'right', fontSize: 16, backgroundColor: c.background },
    btn: { backgroundColor: c.accent, borderRadius: Radius.button, minHeight: 44, paddingHorizontal: 18, justifyContent: 'center', alignItems: 'center' },
    btnText: { color: c.onAccent, fontSize: 15, fontWeight: '600' },
    msg: { color: c.text, fontSize: 14, textAlign: 'right', lineHeight: 22 },
  });
