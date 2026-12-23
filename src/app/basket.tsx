// «سلة المقاضي» (fixed feature 10): the user's list, and which store is cheapest for all of it.
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ListPhoto } from '@/components/list-photo';
import { Icon, StoreLogo } from '@/components/ui';
import { Radius, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { addToBasket, clearBasket, setBasketCount, splitPlan, storePlans, useBasket, type Line } from '@/lib/basket';
import { getOffersMany, productsPlain, searchProducts, type SearchRow } from '@/lib/data';
import { compare, isLive, kwd, qtyText } from '@/lib/pricing';
import { usePrefs } from '@/lib/prefs';

export default function BasketScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { prefs } = usePrefs();
  const basket = useBasket();
  const [lines, setLines] = useState<Line[] | undefined>();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<SearchRow[]>([]);
  const ids = basket.map((b) => b.id).join(',');

  // Prices load once per set of products; changing a count only changes the sums.
  const [priced, setPriced] = useState<Map<number, Omit<Line, 'n'>>>(new Map());
  useEffect(() => {
    const list = basket.map((b) => b.id);
    if (!list.length) { setPriced(new Map()); setLines([]); return; }
    let live = true;
    Promise.all([productsPlain(list), getOffersMany(list)]).then(([ps, offers]) => {
      if (!live) return;
      const m = new Map<number, Omit<Line, 'n'>>();
      for (const p of ps) {
        // Same rules as the product page: no fake deals, nothing out of stock or too old, one price per store.
        const rows = compare(offers.get(p.id) ?? [], p.freshnessClass, prefs, Date.now(), p.unit).filter((e) => !e.fakeDeal && e.inStock && isLive(e));
        const seen = new Set<string>();
        const os = rows.filter((e) => (seen.has(e.store.id) ? false : (seen.add(e.store.id), true)))
          .map((e) => ({ storeId: e.store.id, storeName: e.store.nameAr, price: e.paid, size: qtyText(e, p.unit), url: e.url }));
        m.set(p.id, { id: p.id, name: p.nameAr, imageUrl: p.imageUrl, offers: os });
      }
      setPriced(m);
    }).catch(() => setLines([]));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, prefs]);
  useEffect(() => {
    setLines(basket.filter((b) => priced.has(b.id)).map((b) => ({ ...priced.get(b.id)!, n: b.n })));
  }, [basket, priced]);

  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => searchProducts(q.trim()).then((r) => setFound(r.slice(0, 8))).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q]);

  const plans = useMemo(() => (lines ? storePlans(lines) : []), [lines]);
  const split = useMemo(() => (lines ? splitPlan(lines) : undefined), [lines]);
  const best = plans[0];
  const total = lines?.length ?? 0;

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.inner} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'سلة المقاضي' }} />
      <ListPhoto c={c} />
      <View style={st.box}>
        <Text style={st.h}>أضف صنف</Text>
        <TextInput value={q} onChangeText={setQ} placeholder="اكتب اسم المنتج، مثلاً: حليب المراعي" placeholderTextColor={c.textSecondary} style={st.input} accessibilityLabel="أضف صنف للسلة" />
        {found.map((r) => (
          <Pressable key={r.id} onPress={() => { addToBasket(r.id); setQ(''); }} style={st.found} accessibilityRole="button">
            <Icon name="plus-circle-outline" size={20} color={c.link} />
            <Text style={st.foundText} numberOfLines={1}>{r.nameAr}</Text>
            {r.storeCount ? <Text style={st.sub}>{r.storeCount} محل</Text> : null}
          </Pressable>
        ))}
      </View>

      {lines === undefined ? (
        <ActivityIndicator style={{ marginTop: Spacing.four }} />
      ) : total === 0 ? (
        <View style={[st.box, { alignItems: 'center', gap: 10 }]}>
          <Icon name="cart-outline" size={48} color={c.sel} />
          <Text style={st.h}>السلة فاضية</Text>
          <Text style={[st.sub, { textAlign: 'center' }]}>أضف مقاضيك من هني، أو من زر «أضف للسلة» في صفحة أي منتج، ونقولك أي محل أرخص للسلة كلها.</Text>
        </View>
      ) : (
        <>
          {best && (
            <View style={[st.box, st.win]}>
              <Text style={st.winLabel}>{best.have === total ? 'أرخص محل للسلة كلها' : 'ما فيه محل عنده كل الأصناف. أقرب محل لسلتك:'}</Text>
              <View style={st.row}>
                <StoreLogo id={best.storeId} name={best.storeName} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={st.winStore}>{best.storeName}</Text>
                  <Text style={st.sub}>{best.have === total ? `عنده كل الأصناف (${total})` : `عنده ${best.have} من ${total} أصناف`}</Text>
                </View>
                <Text style={st.winPrice}>{kwd(best.total)}</Text>
              </View>
              {best.missing.length > 0 && <Text style={st.sub}>ناقصه: {best.missing.join('، ')}</Text>}
            </View>
          )}

          {split && split.stores.length > 1 && (
            <View style={st.box}>
              <Text style={st.h}>لو تقسمها على أكثر من محل: {kwd(split.total)}</Text>
              <Text style={st.sub}>كل صنف من أرخص محل عنده.{best && best.have === total && best.total > split.total ? ` توفّر ${kwd(best.total - split.total)} عن محل واحد.` : ''}</Text>
              {split.stores.map((s) => (
                <View key={s.storeId} style={st.splitRow}>
                  <StoreLogo id={s.storeId} name={s.storeName} size={26} />
                  <Text style={st.splitStore} numberOfLines={2}>{s.storeName}: {s.names.join('، ')}</Text>
                  <Text style={st.price}>{kwd(s.total)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={st.box}>
            <Text style={st.h}>كل المحلات</Text>
            {plans.map((p) => (
              <View key={p.storeId} style={st.splitRow}>
                <StoreLogo id={p.storeId} name={p.storeName} size={26} />
                <View style={{ flex: 1 }}>
                  <Text style={st.splitStore}>{p.storeName}</Text>
                  <Text style={st.sub}>{p.have} من {total} أصناف</Text>
                </View>
                <Text style={st.price}>{kwd(p.total)}</Text>
              </View>
            ))}
          </View>

          <View style={st.box}>
            <View style={[st.row, { justifyContent: 'space-between' }]}>
              <Text style={st.h}>الأصناف ({total})</Text>
              <Pressable onPress={clearBasket} accessibilityRole="button"><Text style={st.clear}>فضّي السلة</Text></Pressable>
            </View>
            {lines.map((l) => {
              const cheap = [...l.offers].sort((a, b) => a.price - b.price)[0];
              return (
                <View key={l.id} style={st.line}>
                  <Pressable onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(l.id) } })} style={st.lineMain}>
                    {l.imageUrl ? <Image source={{ uri: l.imageUrl }} style={st.img} contentFit="contain" /> : <View style={st.img}><Icon name="basket-outline" size={24} color={c.sel} /></View>}
                    <View style={{ flex: 1 }}>
                      <Text style={st.lineName} numberOfLines={2}>{l.name}</Text>
                      <Text style={st.sub}>{cheap ? `أرخص: ${kwd(cheap.price)} من ${cheap.storeName} · ${cheap.size}` : 'ما فيه سعر متوفر حالياً'}</Text>
                    </View>
                  </Pressable>
                  <View style={st.step}>
                    <Pressable onPress={() => setBasketCount(l.id, l.n + 1)} style={st.stepBtn} accessibilityLabel="زيد"><Text style={st.stepText}>+</Text></Pressable>
                    <Text style={st.stepN}>{l.n}</Text>
                    <Pressable onPress={() => setBasketCount(l.id, l.n - 1)} style={st.stepBtn} accessibilityLabel="نقّص"><Text style={st.stepText}>−</Text></Pressable>
                  </View>
                </View>
              );
            })}
          </View>
          <Text style={[st.sub, { textAlign: 'center' }]}>المجموع بدون رسوم التوصيل. الأسعار من مواقع المحلات نفسها، وكل سعر في صفحة المنتج يبين متى تحدّث.</Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    inner: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    box: { backgroundColor: c.background, borderRadius: Radius.card, borderWidth: 1, borderColor: c.line, padding: 16, gap: 8 },
    win: { borderColor: c.sel, borderWidth: 2 },
    winLabel: { color: c.link, fontSize: 13, fontWeight: '700', textAlign: 'right' },
    winStore: { color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'right' },
    winPrice: { color: c.deal, fontSize: 24, fontWeight: '700' },
    h: { color: c.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
    sub: { color: c.textSecondary, fontSize: 12.5, textAlign: 'right' },
    input: { borderWidth: 1, borderColor: c.line, borderRadius: Radius.button, paddingHorizontal: 12, minHeight: 44, color: c.text, textAlign: 'right', fontSize: 15 },
    found: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line },
    foundText: { flex: 1, color: c.text, fontSize: 14, textAlign: 'right' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    splitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.line },
    splitStore: { flex: 1, color: c.text, fontSize: 14, textAlign: 'right' },
    price: { color: c.text, fontSize: 15, fontWeight: '700' },
    clear: { color: c.deal, fontSize: 13, textDecorationLine: 'underline' },
    line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line },
    lineMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    img: { width: 48, height: 48, borderRadius: 8, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' },
    lineName: { color: c.text, fontSize: 14, fontWeight: '500', textAlign: 'right' },
    step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    stepBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
    stepText: { color: c.text, fontSize: 18, fontWeight: '700' },
    stepN: { color: c.text, fontSize: 15, fontWeight: '700', minWidth: 18, textAlign: 'center' },
  });
