import { Link, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { getOffers, getProduct, logOutbound, usingSampleData } from '@/lib/data';
import { agoText, compare, isLive, kwd, perContainer, perLabel, qtyText, type Evaluated } from '@/lib/pricing';
import { usePrefs } from '@/lib/prefs';
import type { Offer, Product } from '@/lib/types';

const SRC: Record<Offer['source'], string> = { user: 'من مستخدم', web: 'من الموقع', api: 'رسمي', store: 'سعر رسمي من المتجر' };

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { prefs } = usePrefs();
  const [product, setProduct] = useState<Product | null | undefined>();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const pid = Number(id);
    Promise.all([getProduct(pid), getOffers(pid)])
      .then(([p, o]) => {
        setProduct(p);
        setOffers(o);
      })
      .catch(() => setFailed(true));
  }, [id]);

  // Fake deals are hidden completely, not just labelled.
  const rows = useMemo(() => (product ? compare(offers, product.freshnessClass, prefs, Date.now(), product.unit).filter((e) => !e.fakeDeal) : []), [offers, product, prefs]);
  const live = rows.filter(isLive);
  const best = live[0];

  if (failed) return <Text style={[st.text, st.pad]}>ما قدرنا نجيب الأسعار. حاول مرة ثانية.</Text>;
  if (product === undefined) return <ActivityIndicator style={{ marginTop: Spacing.five }} />;
  if (product === null) return <Text style={[st.text, st.pad]}>المنتج مو موجود.</Text>;

  const per = perLabel(product.unit);
  const open = async (e: Evaluated) => {
    if (!e.url) return;
    logOutbound(e.listingId).catch(() => {});
    await WebBrowser.openBrowserAsync(e.url);
  };

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.inner}>
      <Stack.Screen options={{ title: product.nameAr }} />
      {best ? (
        <View style={st.hero}>
          <Text style={st.heroSmall}>{product.nameAr} · {perContainer(product.unit) ? 'أرخص سعر علبة' : 'أرخص سعر وحدة'}</Text>
          <Text style={st.heroNum}>{kwd(best.unitPrice)}</Text>
          <Text style={st.heroSmall}>
            {per} في {best.store.nameAr}
            {best.delivery ? ' شامل التوصيل' : ''}
          </Text>
        </View>
      ) : (
        <View style={st.hero}>
          <Text style={st.heroSmall}>ما فيه أسعار حديثة لهالمنتج</Text>
        </View>
      )}
      {live.length < 3 && <Text style={st.warnLine}>أقل من ٣ متاجر بأسعار حديثة. ساعدنا بإضافة سعر.</Text>}

      {rows.map((e) => (
        <View key={e.listingId} style={[st.card, e === best && st.cardBest, !isLive(e) && { opacity: 0.55 }]}>
          <View style={st.cardHead}>
            <Text style={st.store}>{e.store.nameAr}</Text>
            {e.url ? (
              <Pressable onPress={() => open(e)} style={st.buy} accessibilityRole="link">
                <Text style={st.buyText}>اشترِ</Text>
              </Pressable>
            ) : (
              <Text style={st.sub}>بالمحل</Text>
            )}
          </View>
          <Text style={st.sub}>
            {e.store.kind} · {SRC[e.source]} · {agoText(e.hoursAgo)}
          </Text>
          <View style={st.tags}>
            {!e.inStock && <Tag c={c} label="غير متوفر" />}
            {e.age === 'stale' && <Tag c={c} label="يحتاج تأكيد" />}
            {e.age === 'gone' && <Tag c={c} label="قديم" />}
            {e.verified && <Tag c={c} label="موثّق" color={c.ok} />}
            {e.usedShareholder && <Tag c={c} label="سعر مساهمين" />}
          </View>
          <View style={st.grid}>
            <Cell st={st} label="السعر" value={kwd(e.paid)} extra={[e.wasPrice ? `كان ${kwd(e.wasPrice)}` : '', e.delivery ? `+ توصيل ${e.delivery.toFixed(3)}` : '', e.store.minOrder ? `حد أدنى ${e.store.minOrder.toFixed(3)}` : '']} />
            <Cell st={st} label="الحجم / الكمية" value={qtyText(e, product.unit)} />
            <Cell st={st} label={perContainer(product.unit) ? "سعر العلبة" : "سعر الوحدة"} value={kwd(e.unitPrice)} extra={[per, e.unitPriceNoDeal ? `بدون العرض ${kwd(e.unitPriceNoDeal)}` : '']} />
            <Cell st={st} label="الجودة" value={e.rating != null && e.ratingCount >= 5 ? `★ ${e.rating.toFixed(1)}` : 'ما فيه تقييم بعد'} extra={[e.ratingCount >= 5 ? `${e.ratingCount} تقييم` : '']} />
          </View>
        </View>
      ))}
      <Link href={{ pathname: '/add', params: { code: product.gtin ?? product.modelNo ?? '' } }} style={st.addLink}>
        شفت سعر ثاني؟ أضفه
      </Link>
      {usingSampleData && <Text style={st.sub}>الأسعار هنا أمثلة تجريبية، مو أسعار حقيقية.</Text>}
    </ScrollView>
  );
}

function Tag({ c, label, color }: { c: Palette; label: string; color?: string }) {
  return (
    <Text style={{ borderWidth: 1, borderColor: color ?? c.line, color: color ?? c.textSecondary, borderRadius: 999, paddingHorizontal: 8, fontSize: 12, fontWeight: color ? '600' : '400' }}>
      {label}
    </Text>
  );
}

function Cell({ st, label, value, extra = [] }: { st: ReturnType<typeof styles>; label: string; value: string; extra?: string[] }) {
  return (
    <View style={st.cell}>
      <Text style={st.cellLabel}>{label}</Text>
      <Text style={st.cellValue}>{value}</Text>
      {extra.filter(Boolean).map((x) => (
        <Text key={x} style={st.sub}>
          {x}
        </Text>
      ))}
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.two },
    pad: { padding: Spacing.four },
    text: { color: c.text, textAlign: 'center' },
    hero: { backgroundColor: c.accent, borderRadius: 16, padding: Spacing.four, gap: 4 },
    heroSmall: { color: c.onAccent, fontSize: 15, textAlign: 'right' },
    heroNum: { color: c.onAccent, fontSize: 44, fontWeight: '700', textAlign: 'right' },
    warnLine: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    card: { backgroundColor: c.card, borderRadius: 14, padding: Spacing.three, gap: 6 },
    cardBest: { borderWidth: 2, borderColor: c.accent },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    store: { color: c.text, fontSize: 17, fontWeight: '700' },
    sub: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three, marginTop: 4 },
    cell: { minWidth: 130, flexGrow: 1, flexBasis: '40%' },
    cellLabel: { color: c.textSecondary, fontSize: 12, textAlign: 'right' },
    cellValue: { color: c.text, fontSize: 15, fontWeight: '700', textAlign: 'right' },
    buy: { backgroundColor: c.text, borderRadius: 8, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
    buyText: { color: c.background, fontWeight: '600' },
    addLink: { color: c.text, textDecorationLine: 'underline', textAlign: 'center', paddingVertical: Spacing.three, fontSize: 15 },
  });
