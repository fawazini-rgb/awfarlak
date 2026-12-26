import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { ProductGrid, ProductShelf, useStoreNames } from '@/components/product-grid';
import { AlertStatus } from '@/components/alert-status';
import { DeptIcon, Icon, SectionHead, StoreLogo } from '@/components/ui';
import { BrandLogo } from '@/components/brand';
import { useBasket } from '@/lib/basket';
import { alertsAvailable, setAlert, useAlerts } from '@/lib/alerts';
import { useFavorites } from '@/lib/favorites';
import { Radius, Spacing, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { FilteredGrid } from '@/components/search-filters';
import { biggestSavings, browseMore, browseProducts, productsByIds, coopProducts, coopStores, comparedProducts, ESSENTIALS, essentialRows, hotDeals, storeDepartmentCounts, storeProducts, storesWithProducts, type StoreCount, searchProducts, siteStats, topProducts, usingSampleData, type BrowseRow } from '@/lib/data';
import { ACTIVE_DEPARTMENTS, consumerOk, findDepartment, inDeviceWorld, WORLD_DEPARTMENTS, WORLDS, worldOf, type Department, type World } from '@/lib/taxonomy';
import { kwd } from '@/lib/pricing';
import { openDeptSnapshot } from '@/lib/snapshot';

const PAGE_MAX = 1320;
const BASICS = 'basics'; // "السلع الأساسية" page id (?dept=basics)
const HOT = 'hot'; // "العروض النارية" page id in the URL (?dept=hot): food and drinks
const COMPARED = 'compared'; // «الأكثر مقارنة» full page (Fawaz 2026-12-22)
const COOPS = 'coops'; // "الأسواق المركزية": every co-op with its products and offers (Fawaz 2026-12-21)
const HOT2 = 'hot2'; // "العروض النارية الأخرى": cleaning, care, diapers
const CATS = 'cats'; // phones: «الأقسام» tab, departments and their groups
const FAVS = 'favs'; // «المفضلة»: products saved on this device
const WIDE = 900; // design v5: side menu above 900 px, bottom tabs below
const _OLD_WIDE = 760; // from here the side menu shows names and groups; below it is an icon rail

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
  const compared = params.dept === COMPARED;
  const cats = params.dept === CATS;
  const favsPage = params.dept === FAVS;
  const favs = useFavorites();
  const basketN = useBasket().length;
  const dept = params.dept && !hot && !basics && !coops && !compared && !cats && !favsPage ? findDepartment(params.dept) : undefined;
  const groupId = params.group;
  // Two worlds (Fawaz 2026-12-21): everyday goods and food first, main devices second.
  const world: World = dept ? worldOf(dept.id) : params.world === 'devices' ? 'devices' : 'basics';
  const select = (d?: string, g?: string) => router.setParams({ dept: d ?? '', group: g ?? '', store: '', world: d && d !== COMPARED ? '' : world === 'devices' ? 'devices' : '' });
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
            <BrandLogo height={wide ? 36 : 30} />
          </Pressable>
          <View style={[st.searchWrap, !wide && st.searchPhone]}>
            <Icon name="magnify" size={22} color={c.textSecondary} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="ابحث وقارن: رز، دياي، حليب، آيفون، باركود"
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
            {!searching && (
              <Pressable onPress={() => router.push('/scan')} style={st.clear} accessibilityRole="button" accessibilityLabel="امسح باركود منتج">
                <Icon name="barcode-scan" size={22} color={c.textSecondary} />
              </Pressable>
            )}
          </View>
          {wide && (
            <View style={st.topLinks}>
              <Pressable onPress={() => { setQ(''); select(FAVS); }} style={st.topBtn} accessibilityRole="link">
                <Text style={st.topBtnText}>المفضلة</Text>
                {favs.length > 0 && <Text style={st.count}>{favs.length}</Text>}
              </Pressable>
              <Pressable onPress={() => router.push('/price-index')} style={st.topBtn} accessibilityRole="link">
                <Text style={st.topBtnText}>مؤشر الغلاء</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/basket')} style={st.topBtn} accessibilityRole="link">
                <Text style={st.topBtnText}>سلة المقاضي</Text>
                {basketN > 0 && <Text style={st.count}>{basketN}</Text>}
              </Pressable>
              <Link href="/settings" asChild>
                <Pressable style={st.topBtn} accessibilityRole="link"><Text style={st.topBtnText}>حسابي</Text></Pressable>
              </Link>
            </View>
          )}
        </View>
      </View>
      {!searching && !cats && !favsPage && <WorldTabs world={world} home={!dept && !hot && !basics && !coops && !compared && !storeId} onPick={pickWorld} />}
      {!wide && !searching && !cats && !favsPage && (
        <CategoryChips world={world} dept={dept} hot={compared ? COMPARED : coops ? COOPS : hot ? (hotOther ? HOT2 : HOT) : ''} basics={basics} storeSelected={!!storeId} onSelect={(d) => { setQ(''); select(d); }} />
      )}
      <View style={st.page}>
        {wide && <SideMenu world={world} wide={wide} width={railW} dept={dept} hot={compared ? COMPARED : coops ? COOPS : hot ? (hotOther ? HOT2 : HOT) : ''} basics={basics} storeSelected={!!storeId} groupId={groupId} onSelect={(d, g) => { setQ(''); select(d, g); }} />}
        <View style={st.main}>
          {!searching && !cats && !favsPage && <StoreStrip world={world} selected={storeId} onPick={pickStore} />}
          {searching ? (
            <SearchResults q={q} width={mainW} />
          ) : storeId ? (
            <StoreView key={`${storeId}/${world}`} storeId={storeId} world={world} width={mainW} />
          ) : cats ? (
            <CategoriesView onPick={(d, g) => select(d, g)} />
          ) : favsPage ? (
            <FavoritesView ids={favs} width={mainW} />
          ) : coops ? (
            <CoopsView width={mainW} onPick={pickStore} />
          ) : compared ? (
            <ComparedView key={world} world={world} width={mainW} />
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
      {!wide && <BottomBar home={!dept && !hot && !basics && !coops && !cats && !favsPage && !storeId && !searching} cats={cats || !!dept} hot={hot} favs={favsPage} favCount={favs.length} basketCount={basketN} onSelect={(d) => { setQ(''); select(d); }} />}
    </View>
  );
}

/** Phones: departments as a sliding row under the search bar. */
function CategoryChips({ world, dept, hot, basics, storeSelected, onSelect }: { world: World; dept?: Department; hot: string; basics: boolean; storeSelected: boolean; onSelect: (d?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  // «الأكثر مقارنة» first in both worlds (Fawaz 2026-12-22: he could not find it).
  const specials = [{ id: COMPARED, name: 'الأكثر مقارنة' }, ...(world === 'basics' ? [{ id: BASICS, name: 'السلع الأساسية' }, { id: COOPS, name: 'الأسواق المركزية' }] : [])];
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
              <Text style={[st.catChipText, on && { color: c.onSel }]} numberOfLines={1}>{it.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Phones: the main places, always one tap away (design v5: home, categories, deals, favourites, account). */
function BottomBar({ home, cats, hot, favs, favCount, basketCount, onSelect }: { home: boolean; cats: boolean; hot: boolean; favs: boolean; favCount: number; basketCount: number; onSelect: (d?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const tab = (on: boolean, icon: React.ComponentProps<typeof Icon>["name"], label: string, onPress: () => void, badge = 0) => (
    <Pressable key={label} onPress={onPress} style={st.tab} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}>
      <View style={st.tabIcon}>
        <Icon name={icon} size={24} color={on ? c.text : c.textSecondary} />
        {badge > 0 && <Text style={[st.count, st.tabCount]}>{badge}</Text>}
      </View>
      <Text style={[st.tabText, on && { color: c.text, fontWeight: '700' }]}>{label}</Text>
      {on && <View style={st.tabLine} />}
    </Pressable>
  );
  return (
    <View style={st.bottomBar}>
      {tab(home, 'home-variant-outline', 'الرئيسية', () => onSelect())}
      {tab(cats, 'view-grid-outline', 'الأقسام', () => onSelect(CATS))}
      {tab(favs, 'heart-outline', 'المفضلة', () => onSelect(FAVS), favCount)}
      {tab(false, 'cart-outline', 'السلة', () => router.push('/basket'), basketCount)}
      {tab(false, 'account-outline', 'حسابي', () => router.push('/settings'))}
    </View>
  );
}

/** «الأقسام» on phones: both worlds' departments on the right, the chosen one's groups as tiles on the left. */
function CategoriesView({ onPick }: { onPick: (dept: string, group?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const all = [...WORLD_DEPARTMENTS.basics, ...WORLD_DEPARTMENTS.devices];
  const [on, setOn] = useState(all[0]?.id);
  const d = all.find((x) => x.id === on) ?? all[0];
  return (
    <View style={st.catsBox}>
      <ScrollView style={st.catsList} showsVerticalScrollIndicator={false}>
        {WORLDS.map((w) => (
          <View key={w.id}>
            <Text style={st.catsWorld}>{w.name}</Text>
            {WORLD_DEPARTMENTS[w.id].map((x) => (
              <Pressable key={x.id} onPress={() => setOn(x.id)} style={[st.catsItem, x.id === d.id && st.catsItemOn]} accessibilityRole="tab" accessibilityState={{ selected: x.id === d.id }}>
                <Text style={[st.catsItemText, x.id === d.id && { fontWeight: '700' }]}>{x.name}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={st.catsTiles}>
        <View style={st.catsHead}>
          <Text style={st.catsTitle}>{d.name}</Text>
          <Pressable onPress={() => onPick(d.id)} hitSlop={8}><Text style={st.link}>عرض الكل</Text></Pressable>
        </View>
        {d.groups.map((g) => (
          <Pressable key={g.id} onPress={() => onPick(d.id, g.id)} style={st.catsTile} accessibilityRole="link">
            <View style={st.catsTileIcon}><DeptIcon id={d.id} size={22} /></View>
            <Text style={st.catsTileText} numberOfLines={2}>{g.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** «المفضلة»: products saved with the heart, kept on this device. */
function FavoritesView({ ids, width }: { ids: number[]; width: number }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const alerts = useAlerts();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const off = ids.filter((id) => !alerts.ids.includes(id));
  const followAll = async () => {
    setBusy(true); setFailed(false);
    try { for (const id of off) await setAlert(id, true); } catch { setFailed(true); }
    setBusy(false);
  };
  // Drops of the last week, newest first.
  const drops = (rows ?? []).map((r) => ({ r, d: alerts.drops[r.id] })).filter((x) => x.d && Date.now() - Date.parse(x.d.at) < 7 * 864e5)
    .sort((a, b) => Date.parse(b.d.at) - Date.parse(a.d.at));
  const key = ids.join(',');
  useEffect(() => {
    let alive = true;
    productsByIds(ids).then((r) => alive && setRows(r)).catch(() => alive && setRows([]));
    return () => { alive = false; };
  }, [key]);
  const header = (
    <View style={{ marginBottom: Spacing.two }}>
      <View style={st.titleRow}><Icon name="heart" size={20} color={c.deal} /><Text style={st.deptTitle}>المفضلة</Text></View>
      <Text style={[st.hint, { marginHorizontal: 5 }]}>المنتجات اللي حفظتها بالقلب، محفوظة على جهازك.</Text>
      {alertsAvailable && ids.length > 0 && (
        <View style={st.alerts}>
          <Text style={st.alertsText}>🔔 {alerts.ids.length === 0 ? 'ما شغّلت تنبيه نزول السعر على أي منتج.' : off.length === 0 ? 'التنبيه شغال على كل المفضلة.' : `التنبيه شغال على ${alerts.ids.length} من ${ids.length}.`}</Text>
          {off.length > 0 && (
            <Pressable onPress={followAll} disabled={busy} style={[st.alertsBtn, busy && { opacity: 0.6 }]} accessibilityRole="button">
              <Text style={st.alertsBtnText}>{busy ? 'لحظة...' : 'نبهني على كل المفضلة'}</Text>
            </Pressable>
          )}
          {failed && <Text style={[st.hint, { color: c.warn }]}>ما قدرنا نحفظ كل التنبيهات. حاول مرة ثانية.</Text>}
          {alerts.ids.length > 0 && <AlertStatus />}
        </View>
      )}
      {drops.length > 0 && (
        <View style={st.alerts}>
          <Text style={st.alertsTitle}>نزل سعرها هالأسبوع</Text>
          {drops.map(({ r, d }) => (
            <Pressable key={r.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(r.id) } })} style={st.dropRow} accessibilityRole="link">
              <View style={{ flex: 1 }}>
                <Text style={st.alertsText} numberOfLines={2}>{r.nameAr}</Text>
                <Text style={st.hint}>في {d.store} · {kuwaitTime(d.at)}</Text>
              </View>
              <View style={{ alignItems: 'flex-start' }}>
                <Text style={[st.alertsTitle, { color: c.deal }]}>{kwd(d.price)}</Text>
                <Text style={[st.hint, { textDecorationLine: 'line-through' }]}>{kwd(d.was)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
  if (rows === null) return <View>{header}<ActivityIndicator style={{ marginTop: Spacing.five }} /></View>;
  return <ProductGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center', marginTop: Spacing.four }]}>ما عندك منتجات محفوظة. اضغط القلب على أي منتج.</Text>} />;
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

/** The two worlds, always at the top: everyday goods and food, or the main devices. */
function WorldTabs({ world, home, onPick }: { world: World; home: boolean; onPick: (w: World) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const upd = worldUpdated(useStoreList(), world);
  return (
    <View style={st.worldBar}>
      <View style={st.worldInner}>
        {WORLDS.map((w) => {
          const on = w.id === world;
          return (
            <Pressable key={w.id} onPress={() => (on && home ? undefined : onPick(w.id))} style={[st.worldTab, on && st.worldTabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={w.name}>
              <Icon name={w.icon as React.ComponentProps<typeof Icon>['name']} size={20} color={c.text} />
              <Text style={[st.worldText, on && { fontWeight: '700' }]}>{w.name}</Text>
            </Pressable>
          );
        })}
      </View>
      {upd && <Text style={[st.updLine, st.worldUpd]}>آخر تحديث للأسعار في {WORLDS.find((w) => w.id === world)?.name}: {kuwaitTime(upd)} (بتوقيت الكويت)</Text>}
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
function HomeHero(_: { onSearch: (q: string) => void }) {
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
    </View>
  );
}

function SideMenu({ world, wide, width, dept, hot, basics, storeSelected, groupId, onSelect }: { world: World; wide: boolean; width: number; dept?: Department; hot: string; basics: boolean; storeSelected: boolean; groupId?: string; onSelect: (d?: string, g?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const specials = [{ id: COMPARED, icon: '⚖️', name: 'الأكثر مقارنة' }, ...(world === 'basics' ? [{ id: BASICS, icon: '🧺', name: 'السلع الأساسية' }, { id: COOPS, icon: '🏬', name: 'الأسواق المركزية' }] : [])];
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
  const [top, setTop] = useState<BrowseRow[] | null>(null);
  const [shelves, setShelves] = useState<Record<string, BrowseRow[]>>({});

  useEffect(() => {
    let alive = true;
    // Rule 4: the first shelf («الأكثر مقارنة») gets the database to itself, then the rest follow two at a time.
    // Fifteen calls at once queued on the database and every shelf took 2-3 s (measured 2026-12-23). Since reads
    // are cached near the visitor (api/rest.ts), three at a time finish the page sooner without that queue.
    const first = devices ? Promise.resolve() : topProducts(16).then((r) => { if (alive) setTop(r); }).catch(() => alive && setTop([]));
    if (devices) setTop([]);
    // Devices: one shelf per kind of device (phones, laptops, TVs…); everyday goods: one per department.
    const shelvesOf = devices ? DEPARTMENTS.flatMap((d) => d.groups.map((g) => ({ key: `${d.id}/${g.id}`, groups: [g] }))) : DEPARTMENTS.map((d) => ({ key: d.id, groups: d.groups }));
    (async () => {
      await Promise.race([first, new Promise((r) => setTimeout(r, 2500))]);
      if (!devices && alive) biggestSavings(16).then((r) => alive && setSavings(r)).catch(() => {});
      for (let i = 0; i < shelvesOf.length && alive; i += 3) {
        await Promise.allSettled(shelvesOf.slice(i, i + 3).map((sh) =>
          browseProducts(sh.groups, 14, undefined, devices).then((rows) => alive && setShelves((s) => ({ ...s, [sh.key]: rows })))));
      }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: Spacing.five }}>
      {devices ? <DevicesHero /> : <HomeHero onSearch={onSearch} />}
      {top === null && !savings.length && <ActivityIndicator style={{ marginVertical: Spacing.four }} />}
      <ProductShelf title="الأكثر مقارنة" icon="basics" rows={(top ?? []).filter((r) => (r.storeCount ?? 0) > 1)} onMore={() => onMore(COMPARED)} />
      <ProductShelf title="أكبر فرق سعر بين المحلات" icon="basics" rows={savings} />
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
  // The finer level inside a group (أرز ← بسمتي), like Lulu's menu (Fawaz 2026-12-23).
  const [subId, setSubId] = useState<string | undefined>();
  const group = groupId ? dept.groups.find((g) => g.id === groupId) : undefined;
  const sub = group?.subs?.find((x) => x.id === subId);
  useEffect(() => setSubId(undefined), [dept, groupId]);
  const [desc, setDesc] = useState(false); // dearest first is its own read: sorting the cheapest 120 the other way is not it
  useEffect(() => setDesc(false), [dept, groupId, subId]);
  const [from, setFrom] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    const groups = groupId ? dept.groups.filter((g) => g.id === groupId) : dept.groups;
    if (!groupId && !desc) openDeptSnapshot(dept.id);
    setFrom(undefined);
    const load = desc ? browseMore(groups, sub, true, []) : browseProducts(groups, groupId ? 150 : 120, sub, true).then((r) => ({ rows: r, from: r.length < 100 ? undefined : r[r.length - 1].minPrice }));
    load
      .then((r) => { if (alive) { setRows(r.rows); setFrom(r.from); } })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [dept, groupId, sub, retry, desc]);

  // The list opens on the cheapest 120; the rest of the department comes a page at a time (2026-12-26).
  const key = `${dept.id}/${groupId ?? ''}/${subId ?? ''}/${desc}`;
  const now = useRef(key);
  now.current = key;
  const more = () => {
    if (!rows || from == null || busy) return;
    setBusy(true);
    browseMore(groupId ? dept.groups.filter((g) => g.id === groupId) : dept.groups, sub, desc, rows, from)
      .then((r) => { if (now.current === key) { setRows([...rows, ...r.rows]); setFrom(r.from); } })
      .catch(() => {})
      .finally(() => setBusy(false));
  };

  const header = (
    <View>
      <View style={st.titleRow}><DeptIcon id={dept.id} size={20} /><Text style={st.deptTitle}>{dept.name}</Text></View>
      <View style={st.chips}>
        {[{ id: undefined as string | undefined, name: 'الكل' }, ...dept.groups].map((g) => {
          const on = groupId === g.id;
          return (
            <Pressable key={g.id ?? 'all'} onPress={() => onGroup(g.id)} style={[st.chip, on && st.chipOn]} accessibilityState={{ selected: on }}>
              <Text style={[st.chipText, on && { color: c.onSel, fontWeight: '700' }]}>{g.name}</Text>
            </Pressable>
          );
        })}
      </View>
      {group?.subs?.length ? (
        <View style={[st.chips, { marginTop: 6 }]}>
          {[{ id: undefined as string | undefined, name: `كل ${group.name}` }, ...group.subs].map((g) => {
            const on = subId === g.id;
            return (
              <Pressable key={g.id ?? 'all'} onPress={() => setSubId(g.id)} style={[st.subChip, on && st.chipOn]} accessibilityState={{ selected: on }}>
                <Text style={[st.subChipText, on && { color: c.onSel, fontWeight: '700' }]}>{g.name}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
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
  const footer = from == null ? undefined : (
    <Pressable onPress={more} style={[st.btn, { alignSelf: 'center', marginVertical: Spacing.three }]} accessibilityRole="button" disabled={busy}>
      <Text style={st.btnText}>{busy ? 'لحظة...' : 'عرض المزيد'}</Text>
    </Pressable>
  );
  return <FilteredGrid sort={desc ? 'dear' : 'cheap'} growing onSort={(s) => (s === 'dear' || s === 'cheap') && setDesc(s === 'dear')} footer={footer} rows={rows} width={width} header={header} resetKey={`${dept.id}/${groupId ?? ''}/${subId ?? ''}`} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه منتجات هني للحين.</Text>} />;
}

let storeCache: StoreCount[] | null = null;
function useStoreList(): StoreCount[] | null {
  const [stores, setStores] = useState(storeCache);
  useEffect(() => {
    if (storeCache) return;
    storesWithProducts().then((s) => setStores((storeCache = s))).catch(() => {});
  }, []);
  return stores;
}
const inWorldRow = (id: string, world: World) => BOTH_WORLDS_STORES.has(id) || NON_CONSUMER_STORES.has(id) === (world === 'devices');
/** Newest price time among one world's stores (Fawaz 2026-12-22: shown under the world tabs and beside «الأسواق»). */
function worldUpdated(stores: StoreCount[] | null, world: World): string | null {
  let best: string | null = null;
  for (const s of stores ?? []) if (s.updated && inWorldRow(s.id, world) && (!best || s.updated > best)) best = s.updated;
  return best;
}
/** Shops that sell devices, games, phones and accessories (Fawaz 2026-12-22: Level Up is not consumer goods). */
const NON_CONSUMER_STORES = new Set(['levelup', 'blink', 'mobile2000', 'telefonati', 'astore', 'phonelogo', 'xcite', 'best', 'eureka', 'jarir', 'abyat']);
/** Shops that sell both (Sheeel: about half food and care, half devices): shown in both rows, each world its own goods. */
const BOTH_WORLDS_STORES = new Set(['sheeel']);
/** Row of markets at the top of the site: each world shows its own shops, most products first. */
function StoreStrip({ world, selected, onPick }: { world: World; selected?: string; onPick: (id?: string) => void }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const stores = useStoreList();
  const list = (stores ?? []).filter((s) => inWorldRow(s.id, world));
  if (!list.length) return null;
  const upd = worldUpdated(stores, world);
  return (
    <View style={st.storeStrip}>
      <View style={st.storeStripHead}>
        <Text style={st.storeStripTitle}>الأسواق</Text>
        {upd && <Text style={st.updLine}>آخر تحديث للأسعار: {kuwaitTime(upd)}</Text>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 5 }}>
        {list.map((s) => {
          const on = selected === s.id;
          return (
            <Pressable key={s.id} onPress={() => onPick(on ? undefined : s.id)} style={[st.storeTile, on && st.storeTileOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={s.nameAr}>
              <StoreLogo id={s.id} name={s.nameAr} size={44} />
              <Text style={[st.storeName, on && { color: c.onSel }]} numberOfLines={1}>{s.nameAr}</Text>
              <Text style={[st.storeCount, on && { color: c.onSel }]}>{s.count.toLocaleString('en')} منتج</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function StoreView({ storeId, world, width }: { storeId: string; world: World; width: number }) {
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
  const loaded = rows !== null;
  useEffect(() => {
    // Counted once the first cards are on screen, so they are not queued behind a dozen counts.
    if (!loaded || counts) return;
    storeDepartmentCounts(storeId, WORLD_DEPARTMENTS[world]).then(setCounts).catch(() => setCounts({}));
  }, [storeId, world, loaded]);
  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(false);
    const groups = group ? [group] : dept?.groups;
    // A shop in both worlds (Sheeel) shows only this world's goods.
    const keep = (r: BrowseRow[]) => r.filter((x) => (world === 'devices' ? inDeviceWorld(x.gptPath) : consumerOk(x.gptPath, x.nameAr)));
    // First 300 cheapest on screen at once, then up to 2,300 in the background (all of Al-Nader; the whole of a
    // 14k-product store took 30-40 s of phone data in the background, 2026-12-24).
    storeProducts(storeId, 300, groups, world)
      .then(async (r) => {
        if (!alive) return;
        let all = keep(r);
        setRows(all);
        for (let off = 300; r.length >= 250 && off < 2300 && alive; off += 1000) {
          r = await storeProducts(storeId, 1000, groups, world, off);
          if (!r.length) break;
          const seen = new Set(all.map((x) => x.id));
          all = [...all, ...keep(r).filter((x) => !seen.has(x.id))];
          if (alive) setRows(all);
          if (r.length < 900) break;
        }
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [storeId, deptId, groupId, retry, world]);
  const chip = (label: string, on: boolean, onPress: () => void, key: string, icon?: string) => (
    <Pressable key={key} onPress={onPress} style={[st.storeChip, on && { backgroundColor: c.sel, borderColor: c.sel }]}>
      {icon ? <DeptIcon id={icon} size={14} /> : null}
      <Text style={[st.storeChipText, on && { color: c.onSel }]}>{label}</Text>
    </Pressable>
  );
  const depts = WORLD_DEPARTMENTS[world].filter((d) => counts?.[d.id]);
  // The page holds the cheapest 2,300 at most: say how many the store really has, and how to reach the rest.
  const total = !counts ? 0 : dept ? (group ? 0 : counts[dept.id] ?? 0) : depts.reduce((n, d) => n + (counts[d.id] ?? 0), 0);
  const more = rows && total > rows.length + 50 ? total : 0;
  const header = (
    <View style={{ marginBottom: Spacing.two }}>
      <View style={st.titleRow}>
        <StoreLogo id={storeId} name={name} size={40} />
        <Text style={st.deptTitle}>{name}</Text>
      </View>
      {depts.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
          {chip('الكل', !dept, () => { setDeptId(undefined); setGroupId(undefined); }, 'all')}
          {depts.map((d) => chip(d.name, d.id === deptId, () => { setDeptId(d.id); setGroupId(undefined); }, d.id, d.id))}
        </ScrollView>
      )}
      {dept && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 6 }}>
          {chip(`كل ${dept.name}`, !group, () => setGroupId(undefined), 'gall')}
          {dept.groups.map((g) => chip(g.name, g.id === groupId, () => setGroupId(g.id), g.id))}
        </ScrollView>
      )}
      {more > 0 && (
        <Text style={st.hint}>
          في هالسوق {more.toLocaleString('en')} منتج، وهني أرخص {rows!.length.toLocaleString('en')}. {dept ? 'اختر قسم فرعي' : 'اختر قسم'} أو ابحث عشان تشوف الباقي.
        </Text>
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
  return <FilteredGrid sort="cheap" rows={rows} width={width} header={header} resetKey={`${storeId}/${deptId ?? ''}/${groupId ?? ''}`} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه منتجات هني من هالسوق للحين.</Text>} />;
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
  return <FilteredGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه عروض نارية الحين.</Text>} />;
}

/** «الأكثر مقارنة»: every product two or more stores sell, with the sort and filter bar. */
function ComparedView({ world, width }: { world: World; width: number }) {
  const c = usePalette();
  const st = useMemo(() => styles(c), [c]);
  const [rows, setRows] = useState<BrowseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(false);
    openDeptSnapshot('compared'); // its first screen is saved by store-snapshots.yml
    comparedProducts(world, (r) => alive && setRows(r)).then((r) => alive && setRows(r)).catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [world, retry]);
  const header = (
    <View>
      <View style={st.titleRow}><DeptIcon id="basics" size={20} /><Text style={st.deptTitle}>الأكثر مقارنة</Text></View>
      <Text style={[st.hint, { textAlign: 'right', marginBottom: Spacing.two }]}>كل منتج ينباع في محلين أو أكثر، وجنبه أرخص سعر ووين.</Text>
    </View>
  );
  if (error)
    return (
      <View style={st.center}>
        {header}
        <Text style={st.text}>ما قدرنا نجيب المنتجات. تأكد من الإنترنت.</Text>
        <Pressable onPress={() => setRetry((n) => n + 1)} style={st.btn}><Text style={st.btnText}>حاول مرة ثانية</Text></Pressable>
      </View>
    );
  if (rows === null) return <View>{header}<ActivityIndicator style={{ marginTop: Spacing.five }} /></View>;
  return <FilteredGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه منتجات مقارنة بعد.</Text>} />;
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
      <Text style={[st.hint, { textAlign: 'right', marginBottom: Spacing.two }]}>الجمعيات التعاونية بأسعارها وعروضها. اضغط على أي جمعية تشوف كل منتجاتها وأقسامها.</Text>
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
  return <FilteredGrid rows={rows} width={width} header={header} empty={<Text style={[st.hint, { textAlign: 'center' }]}>ما فيه منتجات للجمعيات بعد.</Text>} />;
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
  return <FilteredGrid rows={rows} width={width} resetKey={q} empty={<Text style={[st.hint, { textAlign: 'center', marginTop: Spacing.five }]}>ما لقينا شي. جرّب اسم ثاني أو باركود.</Text>} />;
}

const styles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.card },
    worldBar: { backgroundColor: c.background, borderBottomWidth: 1, borderBottomColor: c.line, paddingVertical: 8, paddingHorizontal: 12 },
    worldInner: { flexDirection: 'row', gap: 8, width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' },
    worldTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: Radius.button, borderWidth: 1, borderColor: c.line, backgroundColor: c.background, paddingVertical: 10, minHeight: 44 },
    worldTabOn: { backgroundColor: c.sel, borderColor: c.sel },
    worldText: { color: c.text, fontWeight: '500', fontSize: 15 },
    page: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' },
    main: { flex: 1, paddingHorizontal: Spacing.two, paddingTop: Spacing.three },
    top: { backgroundColor: '#0B2545', paddingVertical: 12, paddingHorizontal: 16 },
    topInner: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    logo: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
    brandName: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'right', lineHeight: 26 },
    brandSub: { color: '#ffffffd0', fontSize: 12, textAlign: 'right' },
    topLinks: { flexDirection: 'row', gap: 4 },
    topBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 8, paddingHorizontal: 10, height: 40 },
    topBtnText: { color: '#CFEFEA', fontSize: 15 },
    count: { backgroundColor: '#F4615A', color: '#fff', borderRadius: 99, fontSize: 11, fontWeight: '700', paddingHorizontal: 6, overflow: 'hidden' },
    searchPhone: { flexBasis: '100%', order: 3 } as object,
    link: { color: c.link, fontSize: 14, fontWeight: '500' },
    catsBox: { flexDirection: 'row', backgroundColor: c.background, borderRadius: Radius.card, borderWidth: 1, borderColor: c.line, overflow: 'hidden', minHeight: 480, marginHorizontal: 5 },
    catsList: { width: 124, flexGrow: 0, backgroundColor: '#EEF3F5' },
    catsWorld: { color: c.textSecondary, fontSize: 12, fontWeight: '700', textAlign: 'center', paddingTop: 12, paddingBottom: 4 },
    catsItem: { paddingVertical: 14, paddingHorizontal: 8, borderRightWidth: 4, borderRightColor: 'transparent' },
    catsItemOn: { backgroundColor: c.background, borderRightColor: c.sel },
    catsItemText: { color: c.text, fontSize: 14, textAlign: 'center' },
    catsTiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 14, alignContent: 'flex-start' },
    catsHead: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    catsTitle: { color: c.text, fontSize: 17, fontWeight: '700' },
    catsTile: { width: 88, alignItems: 'center', gap: 6 },
    catsTileIcon: { width: 72, height: 72, borderRadius: 12, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' },
    catsTileText: { color: c.text, fontSize: 13, textAlign: 'center' },
    tabCount: { position: 'absolute', top: -2, left: 30 } as object,
    tabLine: { position: 'absolute', top: 0, width: 28, height: 3, borderRadius: 2, backgroundColor: c.sel },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 5 },
    cats: { gap: 10, paddingHorizontal: 5, paddingBottom: 20 },
    cat: { width: 92, alignItems: 'center', gap: 8, paddingVertical: 12, backgroundColor: c.background, borderRadius: 16 },
    catName: { color: c.text, fontSize: 12, fontWeight: '700', textAlign: 'center', lineHeight: 16 },
    headerLink: { color: c.text, fontSize: 15, paddingHorizontal: Spacing.two },
    rail: { flexGrow: 0, backgroundColor: c.background, borderLeftWidth: 1, borderLeftColor: c.line },
    railTitle: { color: c.textSecondary, fontSize: 12, fontWeight: '700', textAlign: 'right', paddingHorizontal: 16, paddingVertical: 8 },
    railItem: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, gap: 3, borderRightWidth: 3, borderRightColor: 'transparent' },
    railItemWide: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRightWidth: 3, borderRightColor: 'transparent' },
    railOn: { backgroundColor: c.soft, borderRightColor: c.sel },
    railIcon: { fontSize: 24 },
    railIconWide: { fontSize: 20, width: 26, textAlign: 'center' },
    railName: { color: c.text, fontSize: 11, textAlign: 'center', lineHeight: 15 },
    railNameWide: { color: c.text, fontSize: 14, textAlign: 'right', flex: 1 },
    railNameOn: { fontWeight: '700' },
    subList: { paddingRight: 50, paddingBottom: 6, backgroundColor: c.card },
    subItem: { paddingVertical: 7 },
    subName: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    subNameOn: { color: c.link, fontWeight: '700' },
    searchWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.background, borderRadius: Radius.button, paddingHorizontal: 14, height: 46 },
    input: { flex: 1, minWidth: 0, width: '100%', fontSize: 16, color: c.text, textAlign: 'right', height: 46, outlineStyle: 'none' } as object,
    clear: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    clearText: { color: c.textSecondary, fontSize: 16 },
    storeStrip: { marginBottom: Spacing.three },
    storeStripHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 6, marginHorizontal: 5, gap: 8 },
    storeStripTitle: { color: c.textSecondary, fontSize: 12, fontWeight: '700', textAlign: 'right' },
    updLine: { color: c.textSecondary, fontSize: 11, textAlign: 'right' },
    worldUpd: { width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center', marginTop: 6 },
    storeTile: { width: 120, alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 6, borderRadius: Radius.card, backgroundColor: c.background, borderWidth: 1, borderColor: c.line },
    storeTileOn: { backgroundColor: c.sel, borderColor: c.sel },
    storeBadge: { width: 46, height: 46, borderRadius: 23, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' },
    storeBadgeText: { color: '#fff', fontSize: 20, fontWeight: '900' },
    storeName: { color: c.text, fontSize: 13, fontWeight: '700', textAlign: 'center' },
    storeCount: { color: c.textSecondary, fontSize: 11, textAlign: 'center' },
    hero: { backgroundColor: c.accent, borderRadius: 14, padding: Spacing.three, marginHorizontal: 5, marginBottom: Spacing.four, gap: 4 },
    heroTitle: { color: c.onAccent, fontSize: 20, fontWeight: '800', textAlign: 'right' },
    heroSub: { color: c.onAccent, fontSize: 13, textAlign: 'right', lineHeight: 20 },
    deptTitle: { color: c.text, fontSize: 26, fontWeight: '700', textAlign: 'right' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: Spacing.three, paddingHorizontal: 5 },
    chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.background, borderRadius: Radius.chip, paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, justifyContent: 'center' },
    chipOn: { backgroundColor: c.sel, borderColor: c.sel },
    chipText: { color: c.text, fontSize: 14 },
    subChip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.background, borderRadius: Radius.chip, paddingHorizontal: 12, paddingVertical: 6, minHeight: 34, justifyContent: 'center' },
    subChipText: { color: c.text, fontSize: 13 },
    hint: { color: c.textSecondary, fontSize: 13, marginVertical: Spacing.two, textAlign: 'right' },
    center: { alignItems: 'center', gap: Spacing.three },
    text: { color: c.text, textAlign: 'center' },
    btn: { backgroundColor: c.accent, borderRadius: Radius.button, paddingHorizontal: 16, paddingVertical: 12 },
    btnText: { color: c.background, fontWeight: '600' },
    chipBar: { backgroundColor: c.background, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line },
    catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 40, borderRadius: Radius.chip, backgroundColor: c.background, borderWidth: 1, borderColor: c.line },
    catChipOn: { backgroundColor: c.sel, borderColor: c.sel },
    catChipText: { color: c.text, fontSize: 14, fontWeight: '500' },
    bottomBar: { flexDirection: 'row', backgroundColor: c.background, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, paddingBottom: 10 },
    alerts: { backgroundColor: c.background, borderWidth: 1, borderColor: c.line, borderRadius: Radius.card, padding: 12, gap: 10, marginTop: 10, marginHorizontal: 5 },
    alertsTitle: { color: c.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
    alertsText: { color: c.text, fontSize: 14, fontWeight: '500', textAlign: 'right' },
    alertsBtn: { alignSelf: 'flex-start', borderWidth: 2, borderColor: c.sel, borderRadius: Radius.button, minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
    alertsBtnText: { color: c.text, fontSize: 14.5, fontWeight: '500' },
    dropRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.line },
    tab: { flex: 1, alignItems: 'center', gap: 2 },
    tabIcon: { width: 48, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    tabText: { color: c.textSecondary, fontSize: 12 },
    welcome: { backgroundColor: '#0B2545', borderRadius: Radius.card, padding: Spacing.four, marginHorizontal: 5, marginBottom: Spacing.three, gap: 8 },
    welcomeTitle: { color: '#fff', fontSize: 28, fontWeight: '700', textAlign: 'right', lineHeight: 34 },
    welcomeSub: { color: '#CFEFEA', fontSize: 14, textAlign: 'right', lineHeight: 21 },
    statRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
    stat: { flex: 1, backgroundColor: '#ffffff14', borderRadius: Radius.button, paddingVertical: 10, alignItems: 'center' },
    statNum: { color: '#7DD3C8', fontSize: 20, fontWeight: '700' },
    statLabel: { color: '#ffffffcc', fontSize: 11 },
    quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
    quick: { backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    quickText: { color: c.deep, fontSize: 13, fontWeight: '800' },
    storeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.background, borderColor: c.line, borderWidth: 1, borderRadius: Radius.chip, paddingHorizontal: 12, paddingVertical: 7 },
    storeChipText: { color: c.text, fontSize: 13, fontWeight: '700' },
  });
