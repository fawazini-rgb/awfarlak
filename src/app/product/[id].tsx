import { Image } from 'expo-image';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon, storeTint } from '@/components/ui';
import { MaxContentWidth, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { getOffers, getProduct, logOutbound, usingSampleData } from '@/lib/data';
import { agoText, compare, isLive, kwd, perContainer, perLabel, qtyText, type Evaluated } from '@/lib/pricing';
import { usePrefs } from '@/lib/prefs';
import type { Offer, Product } from '@/lib/types';

const KIND: Record<string, string> = { coop: 'جمعية', supermarket: 'سوبرماركت', hyper: 'هايبر ماركت', delivery: 'توصيل', online: 'متجر أونلاين', market: 'سوق', home: 'منزل', electronics: 'إلكترونيات', general: 'متجر' };

/** Where a price came from, in words a shopper understands. */
function sourceText(e: Offer): string {
  if (e.source === 'user') return 'سعر من مستخدم';
  if (e.source === 'store') return 'سعر رسمي من المتجر';
  if (e.url?.includes('instagram.com')) return 'من عروض انستقرام';
  return 'من موقع المحل';
}

const initial = (name: string) => name.replace(/^(سوق|أسواق|مركز|جمعية)\s+/, '').replace(/^ال/, '').slice(0, 1);

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { prefs } = usePrefs();
  const [product, setProduct] = useState<(Product & { imageUrl?: string | null }) | null | undefined>();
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
  const dearest = live.length > 1 ? live[live.length - 1] : undefined;
  const save = best && dearest ? dearest.unitPrice - best.unitPrice : 0;
  const savePct = best && dearest && dearest.unitPrice > 0 ? Math.round((save / dearest.unitPrice) * 100) : 0;

  if (failed) return <Text style={[st.text, st.pad]}>ما قدرنا نجيب الأسعار. حاول مرة ثانية.</Text>;
  if (product === undefined) return <ActivityIndicator style={{ marginTop: Spacing.five }} />;
  if (product === null) return <Text style={[st.text, st.pad]}>المنتج مو موجود.</Text>;

  const per = perLabel(product.unit);
  const container = perContainer(product.unit);
  const open = async (e: Evaluated) => {
    if (!e.url) return;
    logOutbound(e.listingId).catch(() => {});
    await WebBrowser.openBrowserAsync(e.url);
  };

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.inner}>
      <Stack.Screen options={{ title: 'مقارنة الأسعار' }} />

      <View style={st.head}>
        <View style={st.imgBox}>
          {product.imageUrl ? <Image source={{ uri: product.imageUrl }} style={st.img} contentFit="contain" transition={150} /> : <Icon name="basket-outline" size={44} color={c.line} />}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={st.name}>{product.nameAr}</Text>
          <View style={st.pillRow}>
            <View style={st.pill}><Icon name="storefront-outline" size={13} color={c.accent} /><Text style={st.pillText}>{live.length} {live.length === 1 ? 'محل' : 'محلات'}</Text></View>
            {savePct >= 3 && <View style={[st.pill, { backgroundColor: c.sun }]}><Text style={[st.pillText, { color: '#1a1a1a' }]}>وفّر حتى {savePct}٪</Text></View>}
          </View>
        </View>
      </View>

      {best ? (
        <View style={st.hero}>
          <Text style={st.heroSmall}>الأرخص الحين عند</Text>
          <Text style={st.heroStore}>{best.store.nameAr}</Text>
          <View style={st.heroRow}>
            <Text style={st.heroNum}>{kwd(best.paid)}</Text>
            {best.wasPrice ? <Text style={st.heroWas}>{kwd(best.wasPrice)}</Text> : null}
          </View>
          <Text style={st.heroSmall}>
            {container ? 'للعلبة' : `${kwd(best.unitPrice)} ${per}`}
            {best.delivery ? ' · شامل التوصيل' : ''}
            {save > 0.0005 ? ` · أرخص من ${dearest!.store.nameAr} بـ ${kwd(save)}` : ''}
          </Text>
          {best.url ? (
            <Pressable onPress={() => open(best)} style={st.heroBuy} accessibilityRole="link" accessibilityLabel={`اشتر من ${best.store.nameAr}`}>
              <Icon name="cart-outline" size={18} color={c.deep} />
              <Text style={st.heroBuyText}>{best.url.includes('instagram.com') ? 'شوف العرض' : `اشترِ من ${best.store.nameAr}`}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={st.hero}>
          <Text style={st.heroSmall}>ما فيه أسعار حديثة لهالمنتج</Text>
        </View>
      )}

      <Text style={st.section}>كل الأسعار</Text>
      {live.length < 3 && <Text style={st.warnLine}>أقل من ٣ محلات عندنا لهالمنتج للحين، ونضيف محلات جديدة كل يوم.</Text>}

      {rows.map((e) => {
        const isBest = e === best;
        return (
          <View key={e.listingId} style={[st.row, isBest && st.rowBest, !isLive(e) && { opacity: 0.55 }]}>
            <View style={st.rowTop}>
              <View style={[st.badge, { backgroundColor: storeTint(e.store.id) }]}><Text style={st.badgeText}>{initial(e.store.nameAr)}</Text></View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={st.store} numberOfLines={1}>{e.store.nameAr}</Text>
                  {isBest && <Text style={st.bestTag}>الأرخص</Text>}
                </View>
                <Text style={st.sub} numberOfLines={1}>{KIND[e.store.kind] ?? e.store.kind} · {sourceText(e)} · {agoText(e.hoursAgo)}</Text>
              </View>
              <View style={{ alignItems: 'flex-start' }}>
                <Text style={[st.price, isBest && { color: c.accent }]}>{kwd(e.paid)}</Text>
                {e.wasPrice ? <Text style={st.was}>{kwd(e.wasPrice)}</Text> : null}
              </View>
            </View>
            <View style={st.facts}>
              <Fact st={st} label="الحجم" value={qtyText(e, product.unit)} />
              <Fact st={st} label={container ? 'سعر العلبة' : `السعر ${per}`} value={kwd(e.unitPrice)} />
              <Fact st={st} label="الجودة" value={e.rating != null && e.ratingCount >= 5 ? `★ ${e.rating.toFixed(1)}` : 'ما فيه تقييم بعد'} />
            </View>
            <View style={st.rowBottom}>
              <View style={st.tags}>
                {!e.inStock && <Tag c={c} label="غير متوفر" />}
                {e.age === 'stale' && <Tag c={c} label="يحتاج تأكيد" />}
                {e.age === 'gone' && <Tag c={c} label="قديم" />}
                {e.verified && <Tag c={c} label="موثّق" color={c.ok} />}
                {e.usedShareholder && <Tag c={c} label="سعر مساهمين" />}
                {e.delivery ? <Tag c={c} label={`+ توصيل ${e.delivery.toFixed(3)}`} /> : null}
                {e.unitPriceNoDeal ? <Tag c={c} label={`بدون العرض ${kwd(e.unitPriceNoDeal)}`} /> : null}
              </View>
              {e.url ? (
                <Pressable onPress={() => open(e)} style={[st.buy, isBest && { backgroundColor: c.accent }]} accessibilityRole="link" accessibilityLabel={`اشتر من ${e.store.nameAr}`}>
                  <Text style={st.buyText}>{e.url.includes('instagram.com') ? 'العرض' : 'اشترِ'}</Text>
                </Pressable>
              ) : (
                <Text style={st.sub}>بالمحل</Text>
              )}
            </View>
          </View>
        );
      })}
      <Link href={{ pathname: '/add', params: { code: product.gtin ?? product.modelNo ?? '' } }} style={st.addLink}>
        شفت سعر ثاني؟ أضفه
      </Link>
      {usingSampleData && <Text style={st.sub}>الأسعار هنا أمثلة تجريبية، مو أسعار حقيقية.</Text>}
    </ScrollView>
  );
}

function Tag({ c, label, color }: { c: Palette; label: string; color?: string }) {
  return (
    <Text style={{ borderWidth: 1, borderColor: color ?? c.line, color: color ?? c.textSecondary, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1, fontSize: 11.5, fontWeight: color ? '600' : '400' }}>
      {label}
    </Text>
  );
}

function Fact({ st, label, value }: { st: ReturnType<typeof styles>; label: string; value: string }) {
  return (
    <View style={st.fact}>
      <Text style={st.factLabel}>{label}</Text>
      <Text style={st.factValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    pad: { padding: Spacing.four },
    text: { color: c.text, textAlign: 'center' },
    head: { flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: c.background, borderRadius: 20, padding: 12 },
    imgBox: { width: 104, height: 104, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: c.line },
    img: { width: '88%', height: '88%' },
    name: { color: c.text, fontSize: 17, fontWeight: '800', textAlign: 'right', lineHeight: 25 },
    pillRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
    pillText: { color: c.accent, fontSize: 12, fontWeight: '800' },
    hero: { backgroundColor: c.accent, borderRadius: 20, padding: Spacing.three, gap: 4 },
    heroSmall: { color: '#ffffffe0', fontSize: 13.5, textAlign: 'right', lineHeight: 20 },
    heroStore: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'right' },
    heroRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
    heroNum: { color: '#fff', fontSize: 38, fontWeight: '900', textAlign: 'right' },
    heroWas: { color: '#ffffffb0', fontSize: 16, textDecorationLine: 'line-through' },
    heroBuy: { marginTop: 8, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sun, borderRadius: 14, paddingVertical: 12 },
    heroBuyText: { color: c.deep, fontSize: 16, fontWeight: '900' },
    section: { color: c.text, fontSize: 18, fontWeight: '900', textAlign: 'right', marginTop: 4 },
    warnLine: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    row: { backgroundColor: c.background, borderRadius: 18, padding: 12, gap: 10, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
    rowBest: { borderWidth: 2, borderColor: c.accent },
    rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    badge: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
    badgeText: { color: '#fff', fontSize: 18, fontWeight: '900' },
    store: { color: c.text, fontSize: 16, fontWeight: '800', textAlign: 'right', flexShrink: 1 },
    bestTag: { backgroundColor: c.accent, color: '#fff', fontSize: 11, fontWeight: '900', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
    sub: { color: c.textSecondary, fontSize: 12, textAlign: 'right' },
    price: { color: c.text, fontSize: 19, fontWeight: '900' },
    was: { color: c.textSecondary, fontSize: 12, textDecorationLine: 'line-through' },
    facts: { flexDirection: 'row', gap: 8 },
    fact: { flex: 1, backgroundColor: c.card, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 },
    factLabel: { color: c.textSecondary, fontSize: 11, textAlign: 'right' },
    factValue: { color: c.text, fontSize: 13.5, fontWeight: '800', textAlign: 'right' },
    rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
    buy: { backgroundColor: c.text, borderRadius: 12, paddingHorizontal: 18, minHeight: 38, justifyContent: 'center' },
    buyText: { color: '#fff', fontWeight: '800' },
    addLink: { color: c.text, textDecorationLine: 'underline', textAlign: 'center', paddingVertical: Spacing.three, fontSize: 15 },
  });
