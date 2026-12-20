import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { BarcodeScanner } from '@/components/barcode-scanner';
import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useAuth } from '@/lib/auth';
import { addUserPrice, findByCode, getStores, usingSampleData } from '@/lib/data';
import { UNIT_AR } from '@/lib/pricing';
import type { Product, Store, Unit } from '@/lib/types';

const CATEGORIES = ['ألبان', 'مواد غذائية', 'مشروبات', 'لحوم', 'خضار وفواكه', 'منظفات وعناية', 'إلكترونيات', 'منزل وأدوات', 'أثاث', 'أخرى'];
const UNITS: Unit[] = ['kg', 'L', 'pc'];

export default function AddPriceScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const params = useLocalSearchParams<{ code?: string; store?: string }>();
  const { session, ready, signInWithGoogle } = useAuth();

  const [stores, setStores] = useState<Store[]>([]);
  const [code, setCode] = useState(params.code ?? '');
  const [scanning, setScanning] = useState(false);
  const [existing, setExisting] = useState<Product | null | undefined>();
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [unit, setUnit] = useState<Unit>('kg');
  const [storeId, setStoreId] = useState(params.store ?? '');
  const [qty, setQty] = useState('1');
  const [pack, setPack] = useState('1');
  const [price, setPrice] = useState('');
  const [shareholder, setShareholder] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    getStores().then(setStores).catch(() => setMsg('ما قدرنا نجيب المتاجر.'));
  }, []);

  // Look the barcode up as it is typed or scanned.
  useEffect(() => {
    setExisting(undefined);
    if (code.trim().length < 4) return;
    const t = setTimeout(() => findByCode(code).then(setExisting).catch(() => setExisting(null)), 300);
    return () => clearTimeout(t);
  }, [code]);

  useEffect(() => {
    if (existing) setUnit(existing.unit);
  }, [existing]);

  const store = stores.find((s) => s.id === storeId);
  const p = Number(price.replace(',', '.'));
  const q = Number(qty.replace(',', '.'));
  const n = Math.max(1, Math.round(Number(pack)) || 1);
  const canSave = code.trim() && (existing || nameAr.trim()) && storeId && p > 0 && q > 0 && !busy;

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const status = await addUserPrice({
        code, nameAr: existing?.nameAr ?? nameAr, nameEn: existing?.nameEn ?? nameEn,
        category: existing?.category ?? category, unit, storeId, qty: q, packCount: n, price: p, shareholder,
      });
      setMsg(status === 'held' ? 'وصلنا السعر! بس هو بعيد عن المعتاد، فبيطلع لما يأكده مستخدم ثاني.' : 'تم! أضفنا سعرك وكسبت نقطة.');
      setPrice('');
      setShareholder(false);
      const found = await findByCode(code);
      setExisting(found);
    } catch {
      setMsg('ما قدرنا نحفظ السعر. تأكد من البيانات وحاول مرة ثانية.');
    } finally {
      setBusy(false);
    }
  }

  if (usingSampleData) return <Text style={[st.text, st.pad]}>إضافة الأسعار تشتغل بعد ربط قاعدة البيانات.</Text>;
  if (!ready) return <ActivityIndicator style={{ marginTop: Spacing.five }} />;
  if (!session) {
    return (
      <View style={[st.inner, st.center]}>
        <Text style={st.h}>سجّل دخولك عشان تضيف سعر</Text>
        <Text style={st.sub}>التصفح بدون تسجيل، بس الإضافة تحتاج حساب عشان نحمي الأسعار من العبث.</Text>
        <Pressable onPress={() => signInWithGoogle().catch(() => setMsg('ما قدرنا نسجّل الدخول. حاول مرة ثانية.'))} style={st.btn}>
          <Text style={st.btnText}>الدخول بحساب Google</Text>
        </Pressable>
        {msg && <Text style={st.sub}>{msg}</Text>}
      </View>
    );
  }

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.inner} keyboardShouldPersistTaps="handled">
      <Text style={st.label}>الباركود أو رقم الموديل</Text>
      <View style={st.rowGap}>
        <TextInput value={code} onChangeText={setCode} style={[st.input, { flex: 1 }]} keyboardType="default" placeholder="مثلاً 6281007000013" placeholderTextColor={c.textSecondary} />
        {Platform.OS !== 'web' && (
          <Pressable onPress={() => setScanning(true)} style={st.btnSmall}>
            <Text style={st.btnText}>صوّر</Text>
          </Pressable>
        )}
      </View>
      {scanning && (
        <BarcodeScanner
          onCode={(v) => {
            setCode(v);
            setScanning(false);
          }}
          onClose={() => setScanning(false)}
        />
      )}

      {existing ? (
        <View style={st.found}>
          <Text style={st.foundText}>{existing.nameAr}</Text>
          <Pressable onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(existing.id) } })}>
            <Text style={st.link}>شوف المقارنة</Text>
          </Pressable>
        </View>
      ) : existing === null ? (
        <>
          <Text style={st.sub}>منتج جديد، عرّفنا عليه:</Text>
          <Text style={st.label}>الاسم بالعربي</Text>
          <TextInput value={nameAr} onChangeText={setNameAr} style={st.input} placeholder="مثلاً: حليب كامل الدسم" placeholderTextColor={c.textSecondary} />
          <Text style={st.label}>الاسم بالإنجليزي (اختياري)</Text>
          <TextInput value={nameEn} onChangeText={setNameEn} style={[st.input, { textAlign: 'left' }]} placeholder="Full cream milk" placeholderTextColor={c.textSecondary} />
          <Text style={st.label}>القسم</Text>
          <Chips st={st} c={c} items={CATEGORIES} value={category} onChange={setCategory} />
          <Text style={st.label}>يُباع بـ</Text>
          <Chips st={st} c={c} items={UNITS} labels={UNIT_AR} value={unit} onChange={(u) => setUnit(u as Unit)} />
        </>
      ) : null}

      <Text style={st.label}>المتجر</Text>
      <Chips st={st} c={c} items={stores.map((s) => s.id)} labels={Object.fromEntries(stores.map((s) => [s.id, s.nameAr]))} value={storeId} onChange={setStoreId} />

      <View style={st.rowGap}>
        <View style={{ flex: 1 }}>
          <Text style={st.label}>الحجم ({UNIT_AR[unit]})</Text>
          <TextInput value={qty} onChangeText={setQty} style={st.input} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.label}>العدد بالعبوة</Text>
          <TextInput value={pack} onChangeText={setPack} style={st.input} keyboardType="number-pad" />
        </View>
      </View>
      <Text style={st.label}>السعر (د.ك)</Text>
      <TextInput value={price} onChangeText={setPrice} style={st.input} keyboardType="decimal-pad" placeholder="0.000" placeholderTextColor={c.textSecondary} />
      {store?.isCoop && (
        <View style={st.switchRow}>
          <Text style={st.text}>هذا سعر مساهمين</Text>
          <Switch value={shareholder} onValueChange={setShareholder} />
        </View>
      )}
      {p > 0 && q > 0 && (
        <Text style={st.sub}>
          {unit === 'L' ? `سعر العلبة: ${(p / n).toFixed(3)} د.ك` : `سعر الوحدة: ${(p / (q * n)).toFixed(3)} د.ك لكل ${UNIT_AR[unit]}`}
        </Text>
      )}
      <Pressable onPress={save} disabled={!canSave} style={[st.btn, !canSave && { opacity: 0.4 }]}>
        <Text style={st.btnText}>{busy ? 'جاري الحفظ...' : 'أضف السعر'}</Text>
      </Pressable>
      {msg && <Text style={[st.sub, { fontWeight: '600' }]}>{msg}</Text>}
    </ScrollView>
  );
}

function Chips({ st, c, items, labels, value, onChange }: { st: ReturnType<typeof styles>; c: Palette; items: string[]; labels?: Record<string, string>; value: string; onChange: (v: string) => void }) {
  return (
    <View style={st.chips}>
      {items.map((k) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[st.chip, value === k && st.chipOn]}>
          <Text style={[st.chipText, value === k && { color: c.onAccent }]}>{labels?.[k] ?? k}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.two },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.three },
    pad: { padding: Spacing.four },
    h: { color: c.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
    text: { color: c.text, fontSize: 15, textAlign: 'right' },
    sub: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    label: { color: c.textSecondary, fontSize: 14, marginTop: Spacing.two, textAlign: 'right' },
    input: { borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 12, fontSize: 16, color: c.text, textAlign: 'right', minHeight: 44 },
    rowGap: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-end' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { borderWidth: 1, borderColor: c.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    chipOn: { backgroundColor: c.accent, borderColor: c.accent },
    chipText: { color: c.text, fontSize: 14 },
    found: { backgroundColor: c.card, borderRadius: 10, padding: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    foundText: { color: c.text, fontWeight: '600', fontSize: 15 },
    link: { color: c.text, textDecorationLine: 'underline' },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
    btn: { backgroundColor: c.text, borderRadius: 10, paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center', marginTop: Spacing.two },
    btnSmall: { backgroundColor: c.text, borderRadius: 10, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
    btnText: { color: c.background, fontWeight: '600', fontSize: 16 },
  });
