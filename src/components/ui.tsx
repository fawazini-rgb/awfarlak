import createIconSet from '@expo/vector-icons/createIconSet';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';

import type { Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useLang } from '@/lib/i18n';
import type { BrowseRow } from '@/lib/data';
import { kwd } from '@/lib/pricing';

import glyphs from './awf-icons.json';

// Only the ~150 Material Community icons the site uses (Fawaz rule 4: speed): the full font was 1.3 MB on every
// phone visit, this one is 22 KB. A new icon name fails the type check: add it to awf-icons.json and rebuild
// assets/fonts/awf-icons.ttf with pyftsubset (see git log of this file).
const MaterialCommunityIcons = createIconSet(glyphs, 'awf-icons', require('../../assets/fonts/awf-icons.ttf'));
type IconName = keyof typeof glyphs;

/** Icon and tint for each department and special page. */
export const DEPT_ICON: Record<string, { icon: IconName; tint: string }> = {
  home: { icon: 'home-variant', tint: '#6b6b6b' },
  hot: { icon: 'fire', tint: '#e8352b' },
  hot2: { icon: 'fire', tint: '#f2994a' },
  basics: { icon: 'basket', tint: '#d98a00' },
  coops: { icon: 'store', tint: '#2e7d32' },
  compared: { icon: 'scale-balance', tint: '#1565c0' },
  fresh: { icon: 'food-apple', tint: '#3a9d23' },
  meat: { icon: 'food-drumstick', tint: '#c0392b' },
  seafood: { icon: 'fish', tint: '#0e7c86' },
  dairy: { icon: 'cup', tint: '#2f80ed' },
  bakery: { icon: 'bread-slice', tint: '#b9770e' },
  pantry: { icon: 'rice', tint: '#a0522d' },
  drinks: { icon: 'bottle-soda-classic', tint: '#0e9aa7' },
  snacks: { icon: 'candy', tint: '#d63384' },
  frozen: { icon: 'snowflake', tint: '#3d8bfd' },
  cleaning: { icon: 'spray-bottle', tint: '#7b61ff' },
  care: { icon: 'lotion', tint: '#e67e22' },
  baby: { icon: 'baby-bottle', tint: '#ef6fa0' },
  men: { icon: 'face-man', tint: '#1e3a8a' },
  women: { icon: 'face-woman', tint: '#c2185b' },
  kids: { icon: 'human-child', tint: '#f59e0b' },
  beauty: { icon: 'lipstick', tint: '#ad1457' },
  perfumes: { icon: 'spray', tint: '#6a1b9a' },
  health: { icon: 'pill', tint: '#2e7d32' },
  electronics: { icon: 'cellphone', tint: '#1565c0' },
  gaming: { icon: 'controller', tint: '#5e35b1' },
  appliances: { icon: 'washing-machine', tint: '#455a64' },
  household: { icon: 'sofa', tint: '#8d6e63' },
  fashion: { icon: 'tshirt-crew', tint: '#6a1b9a' },
  toys: { icon: 'teddy-bear', tint: '#f57c00' },
  sports: { icon: 'soccer', tint: '#00897b' },
  stationery: { icon: 'pencil', tint: '#5d4037' },
  auto: { icon: 'car', tint: '#37474f' },
  pets: { icon: 'paw', tint: '#795548' },
};

export function DeptIcon({ id, size = 22, boxed = true }: { id: string; size?: number; boxed?: boolean }) {
  const d = DEPT_ICON[id] ?? { icon: 'tag' as IconName, tint: '#6b6b6b' };
  if (!boxed) return <MaterialCommunityIcons name={d.icon} size={size} color={d.tint} />;
  const box = size * 1.9;
  return (
    <View style={{ width: box, height: box, borderRadius: box / 2, backgroundColor: d.tint + '1f', alignItems: 'center', justifyContent: 'center' }}>
      <MaterialCommunityIcons name={d.icon} size={size} color={d.tint} />
    </View>
  );
}

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

const STORE_TINTS = ['#0B2545', '#239A8D', '#16406B', '#1A7A6F', '#5B6B7F', '#3E6E8E', '#2C5F7C', '#4A7C59'];
/** A steady colour per store, for its badge. */
export const storeTint = (id: string) => STORE_TINTS[[...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % STORE_TINTS.length];

/** Section title with an optional "see all" pill. */
export function SectionHead({ title, icon, onMore }: { title: string; icon?: string; onMore?: () => void }) {
  const c = usePalette();
  const { tr } = useLang();
  const st = useMemo(() => styles(c), [c]);
  return (
    <View style={st.head}>
      <View style={st.headTitle}>
        {icon && <DeptIcon id={icon} size={16} />}
        <Text style={st.headText}>{title}</Text>
      </View>
      {onMore && (
        <Pressable onPress={onMore} style={st.more} hitSlop={8}>
          <Text style={st.moreText}>{tr('عرض الكل', 'See all')}</Text>
          <Icon name="chevron-left" size={16} color={c.link} />
        </Pressable>
      )}
    </View>
  );
}

/** Sliding banner of the best real discounts, changes every 4 seconds. */
export function DealBanner({ rows }: { rows: BrowseRow[] }) {
  const c = usePalette();
  const { tr } = useLang();
  const st = useMemo(() => styles(c), [c]);
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const slides = rows.filter((r) => r.deal || r.discountPct).slice(0, 6);
  useEffect(() => {
    if (slides.length < 2 || !w) return;
    const t = setInterval(() => setI((n) => (n + 1) % slides.length), 4000);
    return () => clearInterval(t);
  }, [slides.length, w]);
  useEffect(() => {
    ref.current?.scrollTo({ x: i * w, animated: true });
  }, [i, w]);
  if (!slides.length) return null;
  const bgs = ['#0B2545', '#16406B', '#123A5E'];
  const small = w > 0 && w < 520;
  return (
    <View style={st.banner} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w))}>
        {slides.map((r, k) => {
          const pct = r.deal?.pct ?? r.discountPct!;
          const price = r.deal?.price ?? r.discountPrice!;
          const was = r.deal?.wasPrice ?? r.discountWas;
          return (
            <Pressable key={r.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(r.id) } })}
              style={[st.slide, small && st.slideSmall, { width: w || 320, backgroundColor: bgs[k % bgs.length] }]} accessibilityLabel={r.nameAr}>
              <View style={st.slideText}>
                <View style={st.slidePct}><Text style={st.slidePctText}>{tr(`خصم ${pct}٪`, `-${pct}%`)}</Text></View>
                <Text style={[st.slideName, small && { fontSize: 15, lineHeight: 22 }]} numberOfLines={small ? 3 : 2}>{r.nameAr}</Text>
                <View style={st.slidePrices}>
                  <Text style={[st.slidePrice, small && { fontSize: 20 }]}>{kwd(price)}</Text>
                  {was ? <Text style={st.slideWas}>{was.toFixed(3)}</Text> : null}
                </View>
                <View style={st.slideBtn}><Text style={st.slideBtnText}>{tr('شوف العرض', 'See deal')}</Text></View>
              </View>
              <View style={[st.slideImgBox, small && st.slideImgSmall]}>
                {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={st.slideImg} contentFit="contain" /> : <Icon name="tag-heart" size={64} color={c.accent} />}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={st.dots}>
        {slides.map((r, k) => <View key={r.id} style={[st.dot, k === i && st.dotOn]} />)}
      </View>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 5 },
    headTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headText: { color: c.text, fontSize: 20, fontWeight: '700', textAlign: 'auto' },
    more: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 6 },
    moreText: { color: c.link, fontSize: 14, fontWeight: '500' },
    banner: { borderRadius: 12, overflow: 'hidden', marginHorizontal: 5, marginBottom: 24 },
    slide: { height: 210, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, gap: 16 },
    slideSmall: { height: 200, paddingHorizontal: 16, gap: 10 },
    slideImgSmall: { width: 96, height: 96, borderRadius: 12 },
    slideText: { flex: 1, gap: 8, alignItems: 'flex-start' },
    slidePct: { backgroundColor: c.deal, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 4 },
    slidePctText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
    slideName: { color: '#ffffff', fontSize: 20, fontWeight: '800', textAlign: 'auto', lineHeight: 28 },
    slidePrices: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
    slidePrice: { color: '#ffffff', fontSize: 26, fontWeight: '900' },
    slideWas: { color: '#ffffffb0', fontSize: 15, textDecorationLine: 'line-through' },
    slideBtn: { backgroundColor: '#7DD3C8', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8, marginTop: 2 },
    slideBtnText: { color: '#0B2545', fontWeight: '700', fontSize: 14 },
    slideImgBox: { width: 160, height: 160, borderRadius: 14, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    slideImg: { width: '80%', height: '80%' },
    dots: { position: 'absolute', bottom: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
    dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#ffffff70' },
    dotOn: { width: 20, backgroundColor: '#ffffff' },
  });

/** Each store's own logo, from its official site; stores without one get a coloured initial. */
const STORE_LOGOS: Record<string, number> = {
  cityhyper: require('../../assets/stores/cityhyper.png'),
  maqadhe: require('../../assets/stores/maqadhe.png'),
  sheeel: require('../../assets/stores/sheeel.png'),
  makani: require('../../assets/stores/makani.png'),
  drops: require('../../assets/stores/drops.png'),
  ramez: require('../../assets/stores/ramez.png'),
  grand: require('../../assets/stores/grand.png'),
  oncost: require('../../assets/stores/oncost.png'),
  'nader': require('../../assets/stores/nader.png'),
  'gulfmart': require('../../assets/stores/gulfmart.png'),
  'coop-jahra': require('../../assets/stores/coop-jahra.png'),
  'coop-naseem': require('../../assets/stores/coop-naseem.png'),
  'aish': require('../../assets/stores/aish.png'),
  'coop-saad': require('../../assets/stores/coop-saad.png'),
  mumzworld: require('../../assets/stores/mumzworld.png'),
  lilbaby: require('../../assets/stores/lilbaby.png'),
  blink: require('../../assets/stores/blink.png'),
  abyat: require('../../assets/stores/abyat.png'),
  xcite: require('../../assets/stores/xcite.png'),
  best: require('../../assets/stores/best.png'),
  levelup: require('../../assets/stores/levelup.png'),
  lulu: require('../../assets/stores/lulu.png'),
  sultan: require('../../assets/stores/sultan.png'),
};
export const hasStoreLogo = (id: string) => id in STORE_LOGOS;

export function StoreLogo({ id, name, size = 46 }: { id: string; name: string; size?: number }) {
  const logo = STORE_LOGOS[id];
  const box = { width: size * 1.5, height: size, borderRadius: size * 0.28 };
  if (logo)
    return (
      <View style={[box, { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', padding: size * 0.12, borderWidth: 1, borderColor: '#E3EAEF' }]}>
        <Image source={logo} style={{ width: '100%', height: '100%' }} contentFit="contain" accessibilityLabel={name} />
      </View>
    );
  return (
    <View style={[box, { backgroundColor: storeTint(id), alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: '#fff', fontSize: size * 0.42, fontWeight: '700' }}>{name.replace(/^(سوق|أسواق|مركز|جمعية)\s+/, '').replace(/^ال/, '').slice(0, 1)}</Text>
    </View>
  );
}
