import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { ProductGrid, ProductShelf, useStoreNames } from '@/components/product-grid';
import { DealBanner, DeptIcon, Icon, SectionHead, StoreLogo } from '@/components/ui';
import { Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { applyPicks, SearchFilters, type Picks } from '@/components/search-filters';
import { biggestSavings, browseProducts, coopProducts, coopStores, ESSENTIALS, essentialRows, hotDeals, storeDepartmentCounts, storeProducts, storesWithProducts, type StoreCount, searchProducts, siteStats, topProducts, usingSampleData, type BrowseRow } from '@/lib/data';
import { ACTIVE_DEPARTMENTS, findDepartment, WORLD_DEPARTMENTS, WORLDS, worldOf, type Department, type World } from '@/lib/taxonomy';

const PAGE_MAX = 1320;
const BASICS = 'basics'; // "السلع الأساسية" page id (?dept=basics)
const HOT = 'hot'; // "العروض النارية" page id in the URL (?dept=hot): food and drinks
const COOPS = 'coops'; // "الأسواق المركزية": every co-op with its products and offers (Fawaz 2026-12-21)
const HOT2 = 'hot2'; // "العروض النارية الأخرى": cleaning, care, diapers
const WIDE = 760; // from here the side menu shows names and groups; below it is an icon rail

export default function HomeScreen() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const railW = wide ? 230 : 0; // phones get a category row and a bottom bar instead of the side rail
  const mainW = Math.min(width, PAGE_MAX) - railW - Spacing.two * 2;

  const params = useLocalSearchParams<{ dept?: string; group?: string; store?: string; world?: string }>();
  const storeId = params.store || undefined;
  const hot = params.dept === HOT || params.dept === HOT2;
  const hotOther = params.dept === HOT2;
  const basics = params.dept === BASICS;
  const coops = params.dept === COOPS;
  const dept = params.dept && !hot && !basics && !coops ? findDepartment(params.dept) : undefined;
  const groupId = params.group;
  // Two worlds (Fawaz 2026-12-21): everyday goods and food first, main devices second.
  const world: World = dept ? worldOf(dept.id) : params.world === 'devices' ? 'devices' : 'basics';
  const select = (d?: string, g?: string) => router.setParams({ dept: d ?? '', group: g ?? '', store: '', world: d ? '' : world === 'devices' ? 'devices' : '' });
  const pickWorld = (w: World) => { setQ(''); router.setParams({ dept: '', group: '', store: '', world: w === 'devices' ? 'devices' : '' }); };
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
          {wide && <Link href="/add" asChild>
            <Pressable style={st.topBtn} accessibilityLabel="أضف سعر">
              <Icon name="plus-circle-outline" size={20} color="#fff" />
              <Text style={st.topBtnText}>أضف سعر</Text>
            </Pressable>
          </Link>}
          <Link href="/settings" asChild>
            <Pressable style={st.topBtn} accessibilityLabel="الإعدادات">
              <Icon name="cog-outline" size={20} color="#fff" />
            </Pressable>
          </Link>
        </View>
      </View>
      {!searching && <WorldTabs world={world} home={!dept && !hot && !basics && !coops && !storeId} onPick={pickWorld} />}
      {!wide && !searching && (
        <CategoryChips world={world} dept={dept} hot={coops ? COOPS : hot ? (hotOther ? HOT2 : HOT) : ''} basics={basics} storeSelected={!!storeId} onSelect={(d) => { setQ(''); select(d); }} />
      )}
      <View style={st.page}>
        {wide && <SideMenu world={world} wide={wide} width={railW} dept={dept} hot={coops ? COOPS : hot ? (hotOther ? HOT2 : HOT) : ''} basics={basics} storeSelected={!!storeId} groupId={groupId} onSelect={(d, g) => { setQ(''); select(d, g); }} />}
        <View style={st.main}>
          {!searching && world === 'basics' && <StoreStrip selected={storeId} onPick={pickStore} />}
          {searching ? (
            <SearchResults q={q} width={mainW} />
          ) : storeId ? (
            <StoreView key={storeId} storeId={storeId} width={mainW} />
          ) : coops ? (
            <CoopsView width={mainW} onPick={pickStore} />
          ) : basics ? (
            <BasicsView />
          ) : hot ? (
            <HotDealsView key={hotOther ? 'o' : 'f'} width={mainW} other={hotOther} />
          ) : dept ? (
            <DepartmentView key={dept.id + (groupId ?? '')} dept={dept} groupId={groupId || undefined} width={mainW} onGroup={(g) => select(dept.id, g)} />
          ) : (
            <HomeShelves key={world} world={world} onMore={(d) => select(d)} onSearch={setQ} />
          )}
        </View>
      </View>
      {!wide && <BottomBar home={!dept && !hot && !basics && !coops && !storeId && !searching} hot={hot} basics={basics} onSelect={(d) => { setQ(''); select(d); }} />}
    </View>
  );
}

/** Phones: departments as a sliding row under the search bar. */
function CategoryChips({ world, dept, hot, basics, storeSelected, onSelect }: { world: World; dept?: Department; hot: string; basics: boolean; storeSelected: boolean; onSelect: (d?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const specials = world === 'basics' ? [{ id: HOT, name: 'العروض النارية' }, { id: HOT2, name: 'العروض النارية الأخرى' }, { id: BASICS, name: 'السلع الأساسية' }, { id: COOPS, name: 'الأسواق المركزية' }] : [];
  const items = [...specials, ...WORLD_DEPARTMENTS[world].map((d) => ({ id: d.id, name: d.name }))];
  const current = storeSelected ? undefined : hot ? hot : basics ? BASICS : dept?.id;
  return (
    <View style={st.chipBar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12 }}>
        {items.map((it) => {
          const on = current === it.id;
          return (
            <Pressable key={it.id} onPress={() => onSelect(on ? undefined : it.id)} style={[st.catChip, on && st.catChipOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={it.name}>
              <DeptIcon id={it.id} size={15} />
              <Text style={[st.catChipText, on && { color: c.onAccent }]} numberOfLines={1}>{it.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Phones: the main places, always one tap away. */
function BottomBar({ home, hot, basics, onSelect }: { home: boolean; hot: boolean; basics: boolean; onSelect: (d?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const tab = (on: boolean, icon: React.ComponentProps<typeof Icon>["name"], label: string, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} style={st.tab} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}>
      <View style={[st.tabIcon, on && { backgroundColor: c.soft }]}>
        <Icon name={icon} size={22} color={on ? c.accent : c.textSecondary} />
      </View>
      <Text style={[st.tabText, on && { color: c.accent, fontWeight: '800' }]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={st.bottomBar}>
      {tab(home, 'home-variant', 'الرئيسية', () => onSelect())}
      {tab(hot, 'fire', 'العروض', () => onSelect(HOT))}
      {tab(basics, 'basket', 'الأساسية', () => onSelect(BASICS))}
      {tab(false, 'plus-circle', 'أضف سعر', () => router.push('/add'))}
    </View>
  );
}

/** "اليوم 5:04 م" / "أمس 11:17 م" / "الأحد 3:17 ص", Kuwait time. */
function kuwaitTime(iso: string): string {
  const d = new Date(iso);
  const part = (o: Intl.DateTimeFormatOptions, x = d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuwait', ...o }).format(x);
  const day = (x: Date) => part({ year: 'numeric', month: '2-digit', day: '2-digit' }, x);
  const today = day(new Date());
  const yest = day(new Date(Date.now() - 864e5));
  const h = Number(part({ hour: 'numeric', hour12: false })) % 24;
  const m = part({ minute: '2-digit' }).padStart(2, '0');
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const wd = DAYS[new Date(day(d).split('/').reverse().join('-') + 'T12:00:00Z').getUTCDay()];
  const when = day(d) === today ? 'اليوم' : day(d) === yest ? 'أمس' : wd;
  return `${when} ${h % 12 || 12}:${m} ${h < 12 ? 'ص' : 'م'}`;
}

const QUICK = ['لبن', 'دجاج', 'رز', 'بيض', 'لحم مفروم', 'حليب', 'زيت', 'مناديل'];

/** The two worlds, always at the top: everyday goods and food, or the main devices. */
function WorldTabs({ world, home, onPick }: { world: World; home: boolean; onPick: (w: World) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  return (
    <View style={st.worldBar}>
      <View style={st.worldInner}>
        {WORLDS.map((w) => {
          const on = w.id === world;
          return (
            <Pressable key={w.id} onPress={() => (on && home ? undefined : onPick(w.id))} style={[st.worldTab, on && st.worldTabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={w.name}>
              <Icon name={w.icon as React.ComponentProps<typeof Icon>['name']} size={20} color={on ? c.onAccent : c.accent} />
              <Text style={[st.worldText, on && { color: c.onAccent }]}>{w.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Devices world welcome: the same model compared across the electronics stores. */
function DevicesHero() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  return (
    <View style={st.welcome}>
      <Text style={st.welcomeTitle}>قارن الأجهزة والملابس والعطور 📱</Text>
      <Text style={st.welcomeSub}>نفس الموديل بين محلات الكويت: جوالات، لابتوبات، تلفزيونات، بلايستيشن، أجهزة البيت، ملابس وأحذية وعطور.</Text>
    </View>
  );
}

/** Home page welcome: what the site is, live numbers, and one-tap searches. */
function HomeHero({ onSearch }: { onSearch: (q: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [stats, setStats] = useState<{ products: number; stores: number; updated: string | null } | null>(null);
  useEffect(() => { siteStats().then(setStats).catch(() => {}); }, []);
  const ago = stats?.updated ? Math.max(1, Math.round((Date.now() - new Date(stats.updated).getTime()) / 60000)) : null;
  return (
    <View style={st.welcome}>
      <Text style={st.welcomeTitle}>قارن أسعار الكويت ووفّر 💰</Text>
      <Text style={st.welcomeSub}>أسعار حقيقية من المحلات نفسها، والعروض الوهمية مخفية.</Text>
      {stats && (
        <View style={st.statRow}>
          <View style={st.stat}><Text style={st.statNum}>{stats.products.toLocaleString('en')}</Text><Text style={st.statLabel}>منتج</Text></View>
          <View style={st.stat}><Text style={st.statNum}>{stats.stores}</Text><Text style={st.statLabel}>محل وجمعية</Text></View>
          {ago != null && <View style={st.stat}><Text style={st.statNum}>{ago < 60 ? `${ago} د` : `${Math.round(ago / 60)} س`}</Text><Text style={st.statLabel}>آخر تحديث</Text></View>}
        </View>
      )}
      {stats?.updated && <Text style={st.welcomeSub}>آخر تحديث للأسعار: {kuwaitTime(stats.updated)} (بتوقيت الكويت)</Text>}
      <View style={st.quickRow}>
        {QUICK.map((w) => (
          <Pressable key={w} onPress={() => onSearch(w)} style={st.quick} accessibilityRole="button" accessibilityLabel={`ابحث عن ${w}`}>
            <Text style={st.quickText}>{w}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function SideMenu({ world, wide, width, dept, hot, basics, storeSelected, groupId, onSelect }: { world: World; wide: boolean; width: number; dept?: Department; hot: string; basics: boolean; storeSelected: boolean; groupId?: string; onSelect: (d?: string, g?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const specials = world === 'basics' ? [{ id: HOT, icon: '🔥', name: 'العروض النارية' }, { id: HOT2, icon: '🔥', name: 'العروض النارية الأخرى' }, { id: BASICS, icon: '🧺', name: 'السلع الأساسية' }, { id: COOPS, icon: '🏬', name: 'الأسواق المركزية' }] : [];
  const items: { id?: string; icon: string; name: string; d?: Department }[] = [{ icon: '🏠', name: 'الرئيسية' }, ...specials, ...WORLD_DEPARTMENTS[world].map((d) => ({ id: d.id, icon: d.icon, name: d.name, d }))];
  return (
    <ScrollView style={[st.rail, { width }]} contentContainerStyle={{ paddingVertical: Spacing.two }} showsVerticalScrollIndicator={false}>
      {wide && <Text style={st.railTitle}>الأقسام</Text>}
      {items.map((it) => {
        const on = !storeSelected && (hot ? hot : basics ? BASICS : dept?.id ?? undefined) === it.id;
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

function HomeShelves({ world, onMore, onSearch }: { world: World; onMore: (dept: string) => void; onSearch: (q: string) => void }) {
  const DEPARTMENTS = WORLD_DEPARTMENTS[world];
  const devices = world === 'devices';
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [savings, setSavings] = useState<BrowseRow[]>([]);
  const [deals, setDeals] = useState<BrowseRow[]>([]);
  const [otherDeals, setOtherDeals] = useState<BrowseRow[]>([]);
  const [top, setTop] = useState<BrowseRow[] | null>(null);
  const [shelves, setShelves] = useState<Record<string, BrowseRow[]>>({});

  useEffect(() => {
    if (!devices) {
      biggestSavings(16).then(setSavings).catch(() => {});
      hotDeals(16).then(setDeals).catch(() => {});
      hotDeals(16, 15, 'other').then(setOtherDeals).catch(() => {});
      topProducts(16).then(setTop).catch(() => setTop([]));
    } else setTop([]);
    // Devices: one shelf per kind of device (phones, laptops, TVs…); everyday goods: one per department.
    const shelvesOf = devices ? DEPARTMENTS.flatMap((d) => d.groups.map((g) => ({ key: `${d.id}/${g.id}`, groups: [g] }))) : DEPARTMENTS.map((d) => ({ key: d.id, groups: d.groups }));
    // Four shelves at a time, top of the page first: the first screen fills fast instead of 30 calls at once.
    let alive = true;
    (async () => {
      for (let i = 0; i < shelvesOf.length && alive; i += 4) {
        await Promise.allSettled(shelvesOf.slice(i, i + 4).map((sh) =>
          browseProducts(sh.groups, 14).then((rows) => alive && setShelves((s) => ({ ...s, [sh.key]: rows })))));
      }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: Spacing.five }}>
      {devices ? <DevicesHero /> : <HomeHero onSearch={onSearch} />}
      {!devices && <DealBanner rows={deals} />}
      <ProductShelf title="العروض النارية" icon={HOT} rows={deals} onMore={() => onMore(HOT)} />
      <ProductShelf title="العروض النارية الأخرى" icon={HOT} rows={otherDeals} onMore={() => onMore(HOT2)} />
      <ProductShelf title="أكبر فرق سعر بين المحلات" icon="basics" rows={savings} />
      {top === null && !deals.length && <ActivityIndicator style={{ marginVertical: Spacing.four }} />}
      <ProductShelf title="الأكثر مقارنة" icon="basics" rows={(top ?? []).filter((r) => (r.storeCount ?? 0) > 1)} />
      {devices
        ? DEPARTMENTS.flatMap((d) => d.groups.map((g) => (
            <ProductShelf key={`${d.id}/${g.id}`} title={g.name} icon={d.id} rows={shelves[`${d.id}/${g.id}`] ?? []} onMore={() => onMore(d.id)} />
          )))
        : DEPARTMENTS.map((d) => (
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
              <StoreLogo id={s.id} name={s.nameAr} size={44} />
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
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [deptId, setDeptId] = useState<string>();
  const [groupId, setGroupId] = useState<string>();
  const names = useStoreNames();
  const name = names?.get(storeId) ?? '';
  const dept = deptId ? findDepartment(deptId) : undefined;
  const group = dept?.groups.find((g) => g.id === groupId);
  useEffect(() => {
    storeDepartmentCounts(storeId).then(setCounts).catch(() => setCounts({}));
  }, [storeId]);
  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    storeProducts(storeId, 120, group ? [group] : dept?.groups)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [storeId, deptId, groupId, retry]);
  const chip = (label: string, on: boolean, onPress: () => void, key: string, icon?: string) => (
    <Pressable key={key} onPress={onPress} style={[st.storeChip, on && { backgroundColor: c.accent, borderColor: c.accent }]}>
      {icon ? <DeptIcon id={icon} size={14} /> : null}
      <Text style={[st.storeChipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
  const depts = ACTIVE_DEPARTMENTS.filter((d) => counts?.[d.id]);
  const header = (
    <View style={{ marginBottom: Spacing.two }}>
      <View style={st.titleRow}>
        <StoreLogo id={storeId} name={name} size={40} />
        <Text style={st.deptTitle}>{name}</Text>
      </View>
      {depts.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
          {chip('الكل', !dept, () => { setDeptId(undefined); setGroupId(undefined); }, 'all')}
          {depts.map((d) => chip(`${d.name} (${counts![d.id]})`, d.id === deptId, () => { setDeptId(d.id); setGroupId(undefined); }, d.id, d.id))}
        </ScrollView>
      )}
      {dept && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 6 }}>
          {chip(`كل ${dept.name}`, !group, () => setGroupId(undefined), 'gall')}
          {dept.groups.map((g) => chip(g.name, g.id === groupId, () => setGroupId(g.id), g.id))}
        </ScrollView>
      )}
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
  return <ProductGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه منتجات هني من هالسوق للحين.</Text>} />;
}

/** Daily essentials: one shelf per item, cheapest real price first. */
function BasicsView() {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<Record<string, BrowseRow[]>>({});
  const [done, setDone] = useState(0);
  const [updated, setUpdated] = useState<string | null>(null);
  useEffect(() => {
    siteStats().then((s) => setUpdated(s.updated)).catch(() => {});
    for (const e of ESSENTIALS)
      essentialRows(e.id, 12)
        .then((r) => setRows((s) => ({ ...s, [e.id]: r })))
        .catch(() => {})
        .finally(() => setDone((n) => n + 1));
  }, []);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: Spacing.five }}>
      <View style={st.titleRow}><DeptIcon id={BASICS} size={20} /><Text style={st.deptTitle}>السلع الأساسية</Text></View>
      <Text style={[st.hint, { marginBottom: Spacing.three }]}>أرخص سعر حقيقي لكل سلعة يومية من كل المحلات، يتحدث كل ٦ ساعات.{updated ? ` آخر تحديث: ${kuwaitTime(updated)}.` : ''}</Text>
      {done < ESSENTIALS.length && <ActivityIndicator style={{ marginVertical: Spacing.three }} />}
      {ESSENTIALS.map((e) => (
        <ProductShelf key={e.id} title={e.name} rows={rows[e.id] ?? []} />
      ))}
    </ScrollView>
  );
}

function HotDealsView({ width, other = false }: { width: number; other?: boolean }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    hotDeals(90, 15, other ? 'other' : 'food')
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [retry]);
  const header = (
    <View>
      <View style={st.titleRow}><DeptIcon id={HOT} size={20} /><Text style={st.deptTitle}>{other ? 'العروض النارية الأخرى' : 'العروض النارية'}</Text></View>
      <Text style={[st.hint, { textAlign: 'right', marginBottom: Spacing.two }]}>
        {other ? 'كل الخصومات غير الأكل: منظفات، عناية، حفاضات، أدوات وغيرها. ' : 'أكل ومشروبات بس. '}خصومات حقيقية ١٥٪ وأكثر من المواقع والنشرات وحسابات المحلات، آخر ٧ أيام. العروض الوهمية مخفية.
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

function CoopsView({ width, onPick }: { width: number; onPick: (id?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [stores, setStores] = useState<StoreCount[] | null>(null);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(false);
    coopStores().then((s) => alive && setStores(s)).catch(() => alive && setError(true));
    coopProducts().then((r) => alive && setRows(r)).catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [retry]);
  const header = (
    <View>
      <View style={st.titleRow}><DeptIcon id={COOPS} size={20} /><Text style={st.deptTitle}>الأسواق المركزية</Text></View>
      <Text style={[st.hint, { textAlign: 'right', marginBottom: Spacing.two }]}>الجمعيات التعاونية بأسعارها وعروضها. اضغط على أي جمعية تشوف كل منتجاتها وأقسامها. السعر المعروض سعر الرف العادي، مو سعر المساهمين.</Text>
      {stores && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 5, paddingBottom: Spacing.two }}>
          {stores.map((s) => (
            <Pressable key={s.id} onPress={() => s.count > 0 && onPick(s.id)} style={[st.storeTile, s.count === 0 && { opacity: 0.55 }]} accessibilityRole="button" accessibilityLabel={s.nameAr}>
              <StoreLogo id={s.id} name={s.nameAr} size={44} />
              <Text style={st.storeName} numberOfLines={1}>{s.nameAr}</Text>
              <Text style={st.storeCount}>{s.count > 0 ? `${s.count.toLocaleString('en')} منتج` : 'قريباً'}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
  if (error)
    return (
      <View style={st.center}>
        {header}
        <Text style={st.text}>ما قدرنا نجيب الجمعيات. تأكد من الإنترنت.</Text>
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
  return <ProductGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه منتجات للجمعيات بعد.</Text>} />;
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
  const [picks, setPicks] = useState<Picks>({ sort: 'deals' });
  useEffect(() => setPicks({ sort: 'deals' }), [q]);
  const shown = useMemo(() => (rows ? applyPicks(rows, picks) : []), [rows, picks]);
  if (error) return <Text style={[st.text, { marginTop: Spacing.five }]}>ما قدرنا نجيب النتائج. تأكد من الإنترنت.</Text>;
  if (rows === null) return <ActivityIndicator style={{ marginTop: Spacing.five }} />;
  return <ProductGrid rows={shown} width={width} header={rows.length > 1 ? <SearchFilters rows={rows} picks={picks} onChange={setPicks} shown={shown.length} /> : undefined} empty={<Text style={[st.hint, { textAlign: 'center', marginTop: Spacing.five }]}>ما لقينا شي. جرّب اسم ثاني أو باركود.</Text>} />;
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    worldBar: { backgroundColor: c.background, borderBottomWidth: 1, borderBottomColor: c.line, paddingVertical: 8, paddingHorizontal: 12 },
    worldInner: { flexDirection: 'row', gap: 8, width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' },
    worldTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, borderWidth: 1.5, borderColor: c.accent, paddingVertical: 10, minHeight: 44 },
    worldTabOn: { backgroundColor: c.accent },
    worldText: { color: c.accent, fontWeight: '800', fontSize: 15 },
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
    chipBar: { backgroundColor: c.background, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line },
    catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 999, backgroundColor: c.card },
    catChipOn: { backgroundColor: c.accent },
    catChipText: { color: c.text, fontSize: 13, fontWeight: '700' },
    bottomBar: { flexDirection: 'row', backgroundColor: c.background, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 6, paddingBottom: 10 },
    tab: { flex: 1, alignItems: 'center', gap: 2 },
    tabIcon: { width: 48, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    tabText: { color: c.textSecondary, fontSize: 11, fontWeight: '600' },
    welcome: { backgroundColor: c.deep, borderRadius: 20, padding: Spacing.three, marginHorizontal: 5, marginBottom: Spacing.three, gap: 8 },
    welcomeTitle: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'right' },
    welcomeSub: { color: '#ffffffd9', fontSize: 14, textAlign: 'right', lineHeight: 21 },
    statRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
    stat: { flex: 1, backgroundColor: '#ffffff1f', borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
    statNum: { color: c.sun, fontSize: 20, fontWeight: '900' },
    statLabel: { color: '#ffffffcc', fontSize: 11 },
    quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
    quick: { backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    quickText: { color: c.deep, fontSize: 13, fontWeight: '800' },
    storeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.background, borderColor: c.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
    storeChipText: { color: c.text, fontSize: 13, fontWeight: '700' },
  });
