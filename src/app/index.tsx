import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { ProductGrid, ProductShelf, useStoreNames } from '@/components/product-grid';
import { DealBanner, DeptIcon, Icon, SectionHead, storeTint } from '@/components/ui';
import { Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { biggestSavings, browseProducts, ESSENTIALS, essentialRows, hotDeals, storeProducts, storesWithProducts, type StoreCount, searchProducts, topProducts, usingSampleData, type BrowseRow } from '@/lib/data';
import { ACTIVE_DEPARTMENTS as DEPARTMENTS, findDepartment, type Department } from '@/lib/taxonomy';

const PAGE_MAX = 1320;
const BASICS = 'basics'; // "السلع الأساسية" page id (?dept=basics)
const HOT = 'hot'; // "العروض النارية" page id in the URL (?dept=hot)
const WIDE = 760; // from here the side menu shows names and groups; below it is an icon rail

export default function HomeScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const railW = wide ? 230 : 84;
  const mainW = Math.min(width, PAGE_MAX) - railW - Spacing.two * 2;

  const params = useLocalSearchParams<{ dept?: string; group?: string; store?: string }>();
  const storeId = params.store || undefined;
  const hot = params.dept === HOT;
  const basics = params.dept === BASICS;
  const dept = params.dept && !hot && !basics ? findDepartment(params.dept) : undefined;
  const groupId = params.group;
  const select = (d?: string, g?: string) => router.setParams({ dept: d ?? '', group: g ?? '', store: '' });
  const pickStore = (id?: string) => { setQ(''); router.setParams({ dept: '', group: '', store: id ?? '' }); };

  const [q, setQ] = useState('');
  const searching = q.trim().length > 0;

  return (
    <View style={st.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={st.top}>
        <View style={st.topInner}>
          <Pressable onPress={() => { setQ(''); select(); }} style={st.brand} accessibilityRole="link" accessibilityLabel="أوفر لكم، الرئيسية">
            <View style={st.logo}><Icon name="tag-heart" size={22} color={c.accent} /></View>
            {wide && (
              <View>
                <Text style={st.brandName}>أوفر لكم</Text>
                <Text style={st.brandSub}>قارن ووفّر في الكويت</Text>
              </View>
            )}
          </Pressable>
          <View style={st.searchWrap}>
            <Icon name="magnify" size={22} color={c.textSecondary} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="ابحث وقارن: رز، دياي، حليب، باركود"
              placeholderTextColor={c.textSecondary}
              style={st.input}
              returnKeyType="search"
              accessibilityLabel="بحث"
            />
            {searching && (
              <Pressable onPress={() => setQ('')} style={st.clear} accessibilityLabel="امسح البحث">
                <Icon name="close-circle" size={20} color={c.textSecondary} />
              </Pressable>
            )}
          </View>
          <Link href="/add" asChild>
            <Pressable style={st.topBtn} accessibilityLabel="أضف سعر">
              <Icon name="plus-circle-outline" size={20} color="#fff" />
              {wide && <Text style={st.topBtnText}>أضف سعر</Text>}
            </Pressable>
          </Link>
          <Link href="/settings" asChild>
            <Pressable style={st.topBtn} accessibilityLabel="الإعدادات">
              <Icon name="cog-outline" size={20} color="#fff" />
            </Pressable>
          </Link>
        </View>
      </View>
      <View style={st.page}>
        <SideMenu wide={wide} width={railW} dept={dept} hot={hot} basics={basics} storeSelected={!!storeId} groupId={groupId} onSelect={(d, g) => { setQ(''); select(d, g); }} />
        <View style={st.main}>
          {!searching && <StoreStrip selected={storeId} onPick={pickStore} />}
          {searching ? (
            <SearchResults q={q} width={mainW} />
          ) : storeId ? (
            <StoreView key={storeId} storeId={storeId} width={mainW} />
          ) : basics ? (
            <BasicsView />
          ) : hot ? (
            <HotDealsView width={mainW} />
          ) : dept ? (
            <DepartmentView key={dept.id + (groupId ?? '')} dept={dept} groupId={groupId || undefined} width={mainW} onGroup={(g) => select(dept.id, g)} />
          ) : (
            <HomeShelves onMore={(d) => select(d)} />
          )}
        </View>
      </View>
    </View>
  );
}

function SideMenu({ wide, width, dept, hot, basics, storeSelected, groupId, onSelect }: { wide: boolean; width: number; dept?: Department; hot: boolean; basics: boolean; storeSelected: boolean; groupId?: string; onSelect: (d?: string, g?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const items: { id?: string; icon: string; name: string; d?: Department }[] = [{ icon: '🏠', name: 'الرئيسية' }, { id: HOT, icon: '🔥', name: 'العروض النارية' }, { id: BASICS, icon: '🧺', name: 'السلع الأساسية' }, ...DEPARTMENTS.map((d) => ({ id: d.id, icon: d.icon, name: d.name, d }))];
  return (
    <ScrollView style={[st.rail, { width }]} contentContainerStyle={{ paddingVertical: Spacing.two }} showsVerticalScrollIndicator={false}>
      {wide && <Text style={st.railTitle}>الأقسام</Text>}
      {items.map((it) => {
        const on = !storeSelected && (hot ? HOT : basics ? BASICS : dept?.id ?? undefined) === it.id;
        return (
          <View key={it.id ?? 'home'}>
            <Pressable
              onPress={() => onSelect(it.id)}
              style={[wide ? st.railItemWide : st.railItem, on && st.railOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={it.name}>
              <DeptIcon id={it.id ?? 'home'} size={wide ? 17 : 19} />
              <Text style={[wide ? st.railNameWide : st.railName, on && st.railNameOn]} numberOfLines={2}>
                {it.name}
              </Text>
            </Pressable>
            {wide && on && it.d && (
              <View style={st.subList}>
                {it.d.groups.map((g) => (
                  <Pressable key={g.id} onPress={() => onSelect(it.id, g.id)} style={st.subItem}>
                    <Text style={[st.subName, groupId === g.id && st.subNameOn]}>{g.name}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

function HomeShelves({ onMore }: { onMore: (dept: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [savings, setSavings] = useState<BrowseRow[]>([]);
  const [deals, setDeals] = useState<BrowseRow[]>([]);
  const [top, setTop] = useState<BrowseRow[] | null>(null);
  const [shelves, setShelves] = useState<Record<string, BrowseRow[]>>({});

  useEffect(() => {
    biggestSavings(16).then(setSavings).catch(() => {});
    hotDeals(16).then(setDeals).catch(() => {});
    topProducts(16).then(setTop).catch(() => setTop([]));
    for (const d of DEPARTMENTS) {
      browseProducts(d.groups, 14)
        .then((rows) => setShelves((s) => ({ ...s, [d.id]: rows })))
        .catch(() => {});
    }
  }, []);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: Spacing.five }}>
      <DealBanner rows={deals} />
      <ProductShelf title="العروض النارية" icon={HOT} rows={deals} onMore={() => onMore(HOT)} />
      <ProductShelf title="أكبر فرق سعر بين المحلات" icon="basics" rows={savings} />
      {top === null && !deals.length && <ActivityIndicator style={{ marginVertical: Spacing.four }} />}
      <ProductShelf title="الأكثر مقارنة" icon="basics" rows={(top ?? []).filter((r) => (r.storeCount ?? 0) > 1)} />
      {DEPARTMENTS.map((d) => (
        <ProductShelf key={d.id} title={d.name} icon={d.id} rows={shelves[d.id] ?? []} onMore={() => onMore(d.id)} />
      ))}
      {usingSampleData && <Text style={st.hint}>الأسعار والمنتجات هنا أمثلة تجريبية، مو أسعار حقيقية.</Text>}
    </ScrollView>
  );
}

function DepartmentView({ dept, groupId, width, onGroup }: { dept: Department; groupId?: string; width: number; onGroup: (g?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    const groups = groupId ? dept.groups.filter((g) => g.id === groupId) : dept.groups;
    browseProducts(groups, groupId ? 90 : 72)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [dept, groupId, retry]);

  const header = (
    <View>
      <View style={st.titleRow}><DeptIcon id={dept.id} size={20} /><Text style={st.deptTitle}>{dept.name}</Text></View>
      <View style={st.chips}>
        {[{ id: undefined as string | undefined, name: 'الكل' }, ...dept.groups].map((g) => {
          const on = groupId === g.id;
          return (
            <Pressable key={g.id ?? 'all'} onPress={() => onGroup(g.id)} style={[st.chip, on && st.chipOn]} accessibilityState={{ selected: on }}>
              <Text style={[st.chipText, on && { color: c.onAccent, fontWeight: '700' }]}>{g.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  if (error)
    return (
      <View style={st.center}>
        {header}
        <Text style={st.text}>ما قدرنا نجيب المنتجات. تأكد من الإنترنت.</Text>
        <Pressable onPress={() => setRetry((n) => n + 1)} style={st.btn}>
          <Text style={st.btnText}>حاول مرة ثانية</Text>
        </Pressable>
      </View>
    );
  if (rows === null)
    return (
      <View>
        {header}
        <ActivityIndicator style={{ marginTop: Spacing.five }} />
      </View>
    );
  return <ProductGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه منتجات هني للحين.</Text>} />;
}

let storeCache: StoreCount[] | null = null;
/** Row of markets at the top of the site: Al-Nader first, then every store we have products from. */
function StoreStrip({ selected, onPick }: { selected?: string; onPick: (id?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [stores, setStores] = useState(storeCache);
  useEffect(() => {
    if (storeCache) return;
    storesWithProducts()
      .then((s) => setStores((storeCache = s)))
      .catch(() => {});
  }, []);
  if (!stores?.length) return null;
  return (
    <View style={st.storeStrip}>
      <Text style={st.storeStripTitle}>الأسواق</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 5 }}>
        {stores.map((s) => {
          const on = selected === s.id;
          return (
            <Pressable key={s.id} onPress={() => onPick(on ? undefined : s.id)} style={[st.storeTile, on && st.storeTileOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={s.nameAr}>
              <View style={[st.storeBadge, { backgroundColor: on ? '#fff' : storeTint(s.id) }]}>
                <Text style={[st.storeBadgeText, on && { color: c.accent }]}>{s.nameAr.replace(/^(سوق|أسواق|مركز|جمعية)\s+/, '').replace(/^ال/, '').slice(0, 1)}</Text>
              </View>
              <Text style={[st.storeName, on && { color: c.onAccent }]} numberOfLines={1}>{s.nameAr}</Text>
              <Text style={[st.storeCount, on && { color: c.onAccent }]}>{s.count.toLocaleString('en')} منتج</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function StoreView({ storeId, width }: { storeId: string; width: number }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const names = useStoreNames();
  const name = names?.get(storeId) ?? '';
  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    storeProducts(storeId, 120)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [storeId, retry]);
  const header = (
    <View style={[st.titleRow, { marginBottom: Spacing.two }]}>
      <View style={[st.storeBadge, { backgroundColor: storeTint(storeId), width: 36, height: 36 }]}><Text style={st.storeBadgeText}>{name.replace(/^(سوق|أسواق|مركز|جمعية)\s+/, '').replace(/^ال/, '').slice(0, 1)}</Text></View>
      <Text style={st.deptTitle}>{name}</Text>
    </View>
  );
  if (error)
    return (
      <View style={st.center}>
        {header}
        <Text style={st.text}>ما قدرنا نجيب منتجات السوق. تأكد من الإنترنت.</Text>
        <Pressable onPress={() => setRetry((n) => n + 1)} style={st.btn}>
          <Text style={st.btnText}>حاول مرة ثانية</Text>
        </Pressable>
      </View>
    );
  if (rows === null)
    return (
      <View>
        {header}
        <ActivityIndicator style={{ marginTop: Spacing.five }} />
      </View>
    );
  return <ProductGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما عندنا منتجات من هالسوق للحين.</Text>} />;
}

/** Daily essentials: one shelf per item, cheapest real price first. */
function BasicsView() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<Record<string, BrowseRow[]>>({});
  const [done, setDone] = useState(0);
  useEffect(() => {
    for (const e of ESSENTIALS)
      essentialRows(e.id, 12)
        .then((r) => setRows((s) => ({ ...s, [e.id]: r })))
        .catch(() => {})
        .finally(() => setDone((n) => n + 1));
  }, []);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: Spacing.five }}>
      <View style={st.titleRow}><DeptIcon id={BASICS} size={20} /><Text style={st.deptTitle}>السلع الأساسية</Text></View>
      <Text style={[st.hint, { marginBottom: Spacing.three }]}>أرخص سعر حقيقي لكل سلعة يومية من كل المحلات، يتحدث كل ٦ ساعات.</Text>
      {done < ESSENTIALS.length && <ActivityIndicator style={{ marginVertical: Spacing.three }} />}
      {ESSENTIALS.map((e) => (
        <ProductShelf key={e.id} title={e.name} rows={rows[e.id] ?? []} />
      ))}
    </ScrollView>
  );
}

function HotDealsView({ width }: { width: number }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    hotDeals(90)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [retry]);
  const header = (
    <View>
      <View style={st.titleRow}><DeptIcon id={HOT} size={20} /><Text style={st.deptTitle}>العروض النارية</Text></View>
      <Text style={[st.hint, { textAlign: 'right', marginBottom: Spacing.two }]}>
        خصومات حقيقية ١٥٪ وأكثر من المواقع والنشرات وحسابات المحلات، آخر ٧ أيام. العروض الوهمية مخفية.
      </Text>
    </View>
  );
  if (error)
    return (
      <View style={st.center}>
        {header}
        <Text style={st.text}>ما قدرنا نجيب العروض. تأكد من الإنترنت.</Text>
        <Pressable onPress={() => setRetry((n) => n + 1)} style={st.btn}>
          <Text style={st.btnText}>حاول مرة ثانية</Text>
        </Pressable>
      </View>
    );
  if (rows === null)
    return (
      <View>
        {header}
        <ActivityIndicator style={{ marginTop: Spacing.five }} />
      </View>
    );
  return <ProductGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه عروض نارية الحين.</Text>} />;
}

function SearchResults({ q, width }: { q: string; width: number }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    const t = setTimeout(() => {
      searchProducts(q)
        .then((r) => alive && setRows(r))
        .catch(() => alive && setError(true));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);
  if (error) return <Text style={[st.text, { marginTop: Spacing.five }]}>ما قدرنا نجيب النتائج. تأكد من الإنترنت.</Text>;
  if (rows === null) return <ActivityIndicator style={{ marginTop: Spacing.five }} />;
  return <ProductGrid rows={rows} width={width} empty={<Text style={[st.hint, { textAlign: 'center', marginTop: Spacing.five }]}>ما لقينا شي. جرّب اسم ثاني أو باركود.</Text>} />;
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    page: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' },
    main: { flex: 1, paddingHorizontal: Spacing.two, paddingTop: Spacing.three },
    top: { backgroundColor: c.accent, paddingVertical: 12, paddingHorizontal: 12 },
    topInner: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    logo: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
    brandName: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'right', lineHeight: 26 },
    brandSub: { color: '#ffffffd0', fontSize: 12, textAlign: 'right' },
    topBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#ffffff26', borderRadius: 999, paddingHorizontal: 12, height: 40 },
    topBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 5 },
    cats: { gap: 10, paddingHorizontal: 5, paddingBottom: 20 },
    cat: { width: 92, alignItems: 'center', gap: 8, paddingVertical: 12, backgroundColor: c.background, borderRadius: 16 },
    catName: { color: c.text, fontSize: 12, fontWeight: '700', textAlign: 'center', lineHeight: 16 },
    headerLink: { color: c.text, fontSize: 15, paddingHorizontal: Spacing.two },
    rail: { flexGrow: 0, backgroundColor: c.background, borderLeftWidth: 1, borderLeftColor: c.line },
    railTitle: { color: c.textSecondary, fontSize: 12, fontWeight: '700', textAlign: 'right', paddingHorizontal: 16, paddingVertical: 8 },
    railItem: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, gap: 3, borderRightWidth: 3, borderRightColor: 'transparent' },
    railItemWide: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRightWidth: 3, borderRightColor: 'transparent' },
    railOn: { backgroundColor: c.soft, borderRightColor: c.accent },
    railIcon: { fontSize: 24 },
    railIconWide: { fontSize: 20, width: 26, textAlign: 'center' },
    railName: { color: c.text, fontSize: 11, textAlign: 'center', lineHeight: 15 },
    railNameWide: { color: c.text, fontSize: 14, textAlign: 'right', flex: 1 },
    railNameOn: { fontWeight: '800' },
    subList: { paddingRight: 50, paddingBottom: 6, backgroundColor: c.card },
    subItem: { paddingVertical: 7 },
    subName: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    subNameOn: { color: c.ok, fontWeight: '700' },
    searchWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.background, borderRadius: 999, paddingHorizontal: 14, height: 46 },
    input: { flex: 1, minWidth: 0, width: '100%', fontSize: 16, color: c.text, textAlign: 'right', height: 46, outlineStyle: 'none' } as object,
    clear: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    clearText: { color: c.textSecondary, fontSize: 16 },
    storeStrip: { marginBottom: Spacing.three },
    storeStripTitle: { color: c.textSecondary, fontSize: 12, fontWeight: '700', textAlign: 'right', marginHorizontal: 5, marginBottom: 6 },
    storeTile: { width: 120, alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16, backgroundColor: c.background, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
    storeTileOn: { backgroundColor: c.accent, borderColor: c.accent },
    storeBadge: { width: 46, height: 46, borderRadius: 23, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' },
    storeBadgeText: { color: '#fff', fontSize: 20, fontWeight: '900' },
    storeName: { color: c.text, fontSize: 13, fontWeight: '700', textAlign: 'center' },
    storeCount: { color: c.textSecondary, fontSize: 11, textAlign: 'center' },
    hero: { backgroundColor: c.accent, borderRadius: 14, padding: Spacing.three, marginHorizontal: 5, marginBottom: Spacing.four, gap: 4 },
    heroTitle: { color: c.onAccent, fontSize: 20, fontWeight: '800', textAlign: 'right' },
    heroSub: { color: c.onAccent, fontSize: 13, textAlign: 'right', lineHeight: 20 },
    deptTitle: { color: c.text, fontSize: 22, fontWeight: '900', textAlign: 'right' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: Spacing.three, paddingHorizontal: 5 },
    chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.background, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
    chipOn: { backgroundColor: c.accent, borderColor: c.accent },
    chipText: { color: c.text, fontSize: 14 },
    hint: { color: c.textSecondary, fontSize: 13, marginVertical: Spacing.two, textAlign: 'right' },
    center: { alignItems: 'center', gap: Spacing.three },
    text: { color: c.text, textAlign: 'center' },
    btn: { backgroundColor: c.text, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
    btnText: { color: c.background, fontWeight: '600' },
  });
