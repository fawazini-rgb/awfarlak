import { Image } from 'expo-image';
import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AlertStatus } from '@/components/alert-status';
import { Icon, StoreLogo } from '@/components/ui';
import { Radius, Spacing, type Palette } from '@/constants/theme';
import { addToBasket, useBasket } from '@/lib/basket';
import { alertsAvailable, enablePush, setAlert, useAlerts } from '@/lib/alerts';
import { toggleFavorite, useFavorites } from '@/lib/favorites';
import { usePalette } from '@/hooks/use-palette';
import { cheaperAlternatives, getOffers, getProduct, logOutbound, packOptions, usingSampleData, type Alternative, type PackOption } from '@/lib/data';
import { agoText, compare, isLive, kwd, perContainer, perLabel, qtyText, type Evaluated } from '@/lib/pricing';
import { usePrefs } from '@/lib/prefs';
import { shareOnWhatsApp } from '@/lib/share';
import type { Offer, Product } from '@/lib/types';
import { offerDatesText } from '@/lib/offer-dates';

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
  const { width } = useWindowDimensions();
  const wide = width > 900;
  const favs = useFavorites();
  const basket = useBasket();
  const alerts = useAlerts();
  const [alertFailed, setAlertFailed] = useState(false);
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
  const rows = useMemo(() => (product ? compare(offers, product.freshnessClass, prefs, Date.now(), product.unit, product.gptPath).filter((e) => !e.fakeDeal && e.inStock) : []), [offers, product, prefs]);  // out-of-stock stores are not shown (Fawaz 2026-12-22)
  const live = rows.filter(isLive);
  // No price from the last days: the newest known one still shows, marked as needing confirmation (fixed rule 5).
  // 68% of City Hyper's prices were 3 to 5 days old on 2026-12-26, and their pages showed no price at all.
  const best = live[0] ?? rows.find((e) => e.age === 'stale');
  const unsure = best != null && !live.length;
  const dearest = live.length > 1 ? live[live.length - 1] : undefined;
  const save = best && dearest ? dearest.unitPrice - best.unitPrice : 0;
  const savePct = best && dearest && dearest.unitPrice > 0 ? Math.round((save / dearest.unitPrice) * 100) : 0;

  const [packs, setPacks] = useState<PackOption[]>([]);
  useEffect(() => {
    setPacks([]);
    if (product) packOptions(product.id, product.nameAr).then(setPacks).catch(() => {});
  }, [product]);

  const [alts, setAlts] = useState<Alternative[]>([]);
  const bestPaid = best?.paid;
  useEffect(() => {
    setAlts([]);
    if (bestPaid) cheaperAlternatives(Number(id), bestPaid).then(setAlts).catch(() => {});
  }, [id, bestPaid]);

  if (failed) return <Text style={[st.text, st.pad]}>ما قدرنا نجيب الأسعار. حاول مرة ثانية.</Text>;
  if (product === undefined) return <ActivityIndicator style={{ marginTop: Spacing.five }} />;
  if (product === null) return <Text style={[st.text, st.pad]}>المنتج مو موجود.</Text>;

  const following = alerts.ids.includes(product.id);
  const toggleAlert = () => {
    setAlertFailed(false);
    // Permission first: browsers accept the question only straight from a press.
    if (!following && alerts.push === 'off') enablePush().catch(() => {}); // the box below offers it again
    setAlert(product.id, !following).catch(() => setAlertFailed(true));
  };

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

      <View style={[st.top, wide && st.topWide]}>
        <View style={[st.gal, wide && st.galWide]}>
          {product.imageUrl ? <Image source={{ uri: product.imageUrl }} style={st.img} contentFit="contain" transition={150} /> : <Icon name="basket-outline" size={64} color={c.sel} />}
          {product.imageUrl?.endsWith('#similar') ? <Text style={st.similar}>صورة تقريبية لمنتج مشابه</Text> : null}
          {best?.wasPrice ? <View style={st.disc}><Text style={st.discText}>-{Math.round((1 - best.paid / best.wasPrice) * 100)}%</Text></View> : null}
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          {best ? <View style={st.lowBadge}><Text style={st.lowText}>{unsure ? 'آخر سعر' : 'أرخص سعر'}: {best.store.nameAr}</Text></View> : null}
          <Text style={st.name}>{product.nameAr}</Text>
          {packs.length > 1 ? (
            // Pack choice, like Makani Foods (Fawaz 2026-12-23): the single piece and the carton side by side.
            <View style={st.packs}>
              {packs.map((o) => (
                <Pressable key={o.id} onPress={() => !o.current && router.replace({ pathname: '/product/[id]', params: { id: String(o.id) } })}
                  style={[st.pack, o.current && st.packOn]} accessibilityRole="button" accessibilityState={{ selected: o.current }}>
                  <Text style={[st.packText, o.current && st.packTextOn]}>{o.label}{o.price != null ? ` · ${kwd(o.price)}` : ''}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {best && product.unit === 'kg' ? <Text style={st.weight}>الوزن: {qtyText(best, product.unit)}</Text> : null}
          {best ? (
            <>
              <View style={st.bigRow}>
                <Text style={[st.big, best.wasPrice ? { color: c.deal } : null]}>{kwd(best.paid)}</Text>
                {best.wasPrice ? <Text style={st.bigWas}>{kwd(best.wasPrice)}</Text> : null}
              </View>
              <Text style={st.sub}>
                {container ? 'للعلبة' : `${kwd(best.unitPrice)} ${per}`}
                {best.delivery ? ' · شامل التوصيل' : ''}
                {unsure ? '' : ` · متوفر في ${live.length} ${live.length === 1 ? 'متجر' : 'متاجر'}`}
                {save > 0.0005 ? ` · توفّر ${kwd(save)} مقارنة بأغلى متجر` : ''}
              </Text>
              {unsure ? <Text style={st.warnLine}>هذا آخر سعر شفناه {agoText(best.hoursAgo)}، وممكن تغيّر. تأكد منه في موقع المحل.</Text> : null}
            </>
          ) : (
            <Text style={st.sub}>ما فيه أسعار حديثة لهالمنتج</Text>
          )}
          <View style={st.acts}>
            {best?.url ? (
              <Pressable onPress={() => open(best)} style={st.primary} accessibilityRole="link" accessibilityLabel={`زيارة ${best.store.nameAr}`}>
                <Text style={st.primaryText}>{best.url.includes('instagram.com') ? 'شوف العرض ↗' : `اشترِ من ${best.store.nameAr} ↗`}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => addToBasket(product.id)} style={st.secondary} accessibilityRole="button">
              <Text style={st.secondaryText}>{(() => { const n = basket.find((b) => b.id === product.id)?.n; return n ? `🛒 في السلة (${n}) +` : '🛒 أضف للسلة'; })()}</Text>
            </Pressable>
            <Pressable onPress={() => toggleFavorite(product.id)} style={st.secondary} accessibilityRole="button">
              <Text style={st.secondaryText}>{favs.includes(product.id) ? '♥ في المفضلة' : '♡ أضف للمفضلة'}</Text>
            </Pressable>
            {alertsAvailable && (
              <Pressable onPress={toggleAlert} style={st.secondary} accessibilityRole="button" accessibilityState={{ selected: following }}>
                <Text style={st.secondaryText}>{following ? '🔔 التنبيه شغال' : '🔔 نبهني إذا نزل سعره'}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => shareOnWhatsApp({ id: product.id, name: product.nameAr, price: best?.paid, store: best?.store.nameAr })} style={st.secondary} accessibilityRole="link" accessibilityLabel="شارك بالواتساب">
              <Text style={st.secondaryText}>شارك بالواتساب</Text>
            </Pressable>
          </View>
          {following && <AlertStatus />}
          {alertFailed && <Text style={st.warnLine}>ما قدرنا نحفظ التنبيه. حاول مرة ثانية.</Text>}
        </View>
      </View>

      <View style={st.box}>
        <Text style={st.section}>الأسعار في {rows.length} {rows.length === 1 ? 'متجر' : 'متاجر'}</Text>
        <Text style={st.sub}>رتبناها من الأرخص. الشراء يتم من موقع المتجر نفسه.</Text>
        {live.length < 3 && <Text style={st.warnLine}>أقل من ٣ محلات عندنا لهالمنتج للحين، ونضيف محلات جديدة كل يوم.</Text>}
      {rows.map((e) => {
        const isBest = e === best;
        return (
          <View key={e.listingId} style={[st.row, isBest && st.rowBest, !isLive(e) && { opacity: 0.55 }]}>
            <View style={st.rowTop}>
              <StoreLogo id={e.store.id} name={e.store.nameAr} size={30} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={st.store} numberOfLines={1}>{e.store.nameAr}</Text>
                  {isBest && <Text style={st.bestTag}>أرخص</Text>}
                </View>
                <Text style={st.sub} numberOfLines={1}>{KIND[e.store.kind] ?? e.store.kind} · {sourceText(e)} · {agoText(e.hoursAgo)}</Text>
                {offerDatesText(e) ? <Text style={[st.sub, { color: c.deal }]}>{offerDatesText(e)}</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-start' }}>
                <Text style={[st.price, isBest && { color: c.deal }]}>{kwd(e.paid)}</Text>
                {e.wasPrice ? <Text style={st.was}>{kwd(e.wasPrice)}</Text> : null}
              </View>
            </View>
            <View style={st.facts}>
              <Fact st={st} label={product.unit === 'kg' ? 'وزن المنتج' : 'الحجم'} value={qtyText(e, product.unit)} />
              <Fact st={st} label={container ? 'سعر العلبة' : `السعر ${per}`} value={kwd(e.unitPrice)} />
            </View>
            <View style={st.rowBottom}>
              <View style={st.tags}>
                {e.age === 'stale' && <Tag c={c} label="يحتاج تأكيد" />}
                {e.age === 'gone' && <Tag c={c} label="قديم" />}
                {e.verified && <Tag c={c} label="موثّق" color={c.ok} />}
                {e.usedShareholder && <Tag c={c} label="سعر مساهمين" />}
                {e.delivery ? <Tag c={c} label={`+ توصيل ${e.delivery.toFixed(3)}`} /> : null}
                {e.unitPriceNoDeal ? <Tag c={c} label={`بدون العرض ${kwd(e.unitPriceNoDeal)}`} /> : null}
              </View>
              {e.url ? (
                <Pressable onPress={() => open(e)} style={st.buy} accessibilityRole="link" accessibilityLabel={`زيارة ${e.store.nameAr}`}>
                  <Text style={st.buyText}>{e.url.includes('instagram.com') ? 'العرض ↗' : wide ? 'زيارة المتجر ↗' : '↗'}</Text>
                </Pressable>
              ) : (
                <Text style={st.sub}>بالمحل</Text>
              )}
            </View>
          </View>
        );
      })}
      </View>
      {alts.length > 0 && best && (
        <View style={st.box}>
          <Text style={st.section}>بديل أرخص بنفس الحجم</Text>
          {alts.map((a) => (
            <Pressable key={a.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(a.id) } })} style={st.alt} accessibilityRole="link">
              {a.imageUrl ? <Image source={{ uri: a.imageUrl }} style={st.altImg} contentFit="contain" /> : <View style={st.altImg}><Icon name="basket-outline" size={22} color={c.sel} /></View>}
              <View style={{ flex: 1 }}>
                <Text style={st.store} numberOfLines={2}>{a.nameAr}</Text>
                <Text style={st.sub}>من {a.storeName} · أرخص بـ {kwd(best.paid - a.price)}</Text>
              </View>
              <Text style={[st.price, { color: c.deal }]}>{kwd(a.price)}</Text>
            </Pressable>
          ))}
        </View>
      )}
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
    inner: { width: '100%', maxWidth: 1100, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    pad: { padding: Spacing.four },
    text: { color: c.text, textAlign: 'center' },
    top: { gap: 16 },
    topWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
    gal: { backgroundColor: c.soft, borderRadius: Radius.card, aspectRatio: 1.4, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    galWide: { width: '40%', aspectRatio: 1 },
    img: { width: '80%', height: '80%' },
    packs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    pack: { borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.card },
    packOn: { borderColor: c.accent, backgroundColor: c.accent },
    packText: { color: c.text, fontSize: 14, fontWeight: '600' },
    packTextOn: { color: '#fff' },
    similar: { position: 'absolute', bottom: 6, left: 6, fontSize: 11, color: '#555', backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
    disc: { position: 'absolute', top: 14, right: 14, backgroundColor: c.deal, borderRadius: Radius.badge, paddingHorizontal: 10, paddingVertical: 3 },
    discText: { color: '#fff', fontSize: 14, fontWeight: '700' },
    lowBadge: { alignSelf: 'flex-start', backgroundColor: c.soft, borderRadius: Radius.badge, paddingHorizontal: 10, paddingVertical: 3 },
    lowText: { color: c.link, fontSize: 13, fontWeight: '700' },
    weight: { color: c.textSecondary, fontSize: 14, fontWeight: '700', textAlign: 'right' },
    name: { color: c.text, fontSize: 26, fontWeight: '700', textAlign: 'right', lineHeight: 34 },
    bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' },
    big: { color: c.text, fontSize: 34, fontWeight: '700' },
    bigWas: { color: c.textSecondary, fontSize: 16, textDecorationLine: 'line-through' },
    acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
    primary: { backgroundColor: c.accent, borderRadius: Radius.button, minHeight: 44, paddingHorizontal: 18, justifyContent: 'center' },
    primaryText: { color: c.onAccent, fontSize: 15, fontWeight: '500' },
    secondary: { backgroundColor: c.background, borderColor: c.sel, borderWidth: 2, borderRadius: Radius.button, minHeight: 44, paddingHorizontal: 18, justifyContent: 'center' },
    secondaryText: { color: c.text, fontSize: 15, fontWeight: '500' },
    box: { backgroundColor: c.background, borderRadius: Radius.card, borderWidth: 1, borderColor: c.line, padding: 16, gap: 8 },
    section: { color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'right' },
    warnLine: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    row: { paddingVertical: 12, gap: 10, borderTopWidth: 1, borderTopColor: c.line },
    rowBest: {},
    rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    badge: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
    badgeText: { color: '#fff', fontSize: 18, fontWeight: '900' },
    store: { color: c.text, fontSize: 16, fontWeight: '500', textAlign: 'right', flexShrink: 1 },
    bestTag: { backgroundColor: c.soft, color: c.link, fontSize: 12, fontWeight: '700', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
    sub: { color: c.textSecondary, fontSize: 12, textAlign: 'right' },
    price: { color: c.text, fontSize: 18, fontWeight: '700' },
    was: { color: c.textSecondary, fontSize: 12, textDecorationLine: 'line-through' },
    facts: { flexDirection: 'row', gap: 8 },
    fact: { flex: 1, backgroundColor: c.card, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 },
    factLabel: { color: c.textSecondary, fontSize: 11, textAlign: 'right' },
    factValue: { color: c.text, fontSize: 13.5, fontWeight: '500', textAlign: 'right' },
    rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
    buy: { backgroundColor: c.background, borderColor: c.sel, borderWidth: 2, borderRadius: Radius.button, paddingHorizontal: 14, minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
    buyText: { color: c.text, fontWeight: '500', fontSize: 15 },
    alt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line },
    altImg: { width: 52, height: 52, borderRadius: 8, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' },
    addLink: { color: c.text, textDecorationLine: 'underline', textAlign: 'center', paddingVertical: Spacing.three, fontSize: 15 },
  });
