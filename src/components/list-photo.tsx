// «صوّر ورقة المقاضي» (fixed feature 11): photo of a handwritten list → items → pick the matching products.
import { createElement, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Radius, type Palette } from '@/constants/theme';
import { addToBasket, setBasketCount, useBasket } from '@/lib/basket';
import { searchProducts, type SearchRow } from '@/lib/data';

type Found = { name: string; qty: number; options: SearchRow[]; added?: number };

/** Shrinks the photo in the browser before sending it: a phone photo is several MB, the reader needs far less. */
async function toJpeg(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}

export function ListPhoto({ c }: { c: Palette }) {
  const st = styles(c);
  const input = useRef<HTMLInputElement | null>(null);
  const basket = useBasket();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [found, setFound] = useState<Found[]>([]);
  if (Platform.OS !== 'web') return null;

  const read = async (file?: File) => {
    if (!file) return;
    setBusy(true); setMsg(null); setFound([]);
    try {
      const image = await toJpeg(file);
      const res = await fetch('/api/read-list', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image, type: 'image/jpeg' }) });
      const data = (await res.json()) as { items?: { name: string; qty: number }[]; error?: string };
      if (!res.ok || !data.items) throw new Error(data.error ?? 'failed');
      if (!data.items.length) { setMsg('ما قدرنا نقرأ أصناف من الصورة. صوّرها قريب وبإضاءة زينة.'); return; }
      const rows = await Promise.all(data.items.map(async (it) => ({ ...it, options: (await searchProducts(it.name).catch(() => [])).slice(0, 3) })));
      setFound(rows);
    } catch {
      setMsg('صار خطأ في قراءة الصورة. حاول مرة ثانية.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const put = (f: Found, r: SearchRow) => {
    if (!basket.some((b) => b.id === r.id)) addToBasket(r.id);
    if (f.qty > 1) setBasketCount(r.id, f.qty);
  };
  const pick = (i: number, r: SearchRow) => {
    put(found[i], r);
    setFound((cur) => cur.map((x, k) => (k === i ? { ...x, added: r.id } : x)));
  };
  const addAll = () => {
    const next = found.map((f) => {
      if (f.added || !f.options[0]) return f;
      put(f, f.options[0]);
      return { ...f, added: f.options[0].id };
    });
    setFound(next);
  };

  return (
    <View style={st.box}>
      {createElement('input', { ref: input, type: 'file', accept: 'image/*', capture: 'environment', style: { display: 'none' }, onChange: (e: any) => read(e.target.files?.[0]) })}
      <Pressable onPress={() => input.current?.click()} style={st.btn} accessibilityRole="button" disabled={busy}>
        <Icon name="camera-outline" size={20} color={c.onAccent} />
        <Text style={st.btnText}>صوّر ورقة المقاضي</Text>
      </Pressable>
      {busy && <View style={st.row}><ActivityIndicator /><Text style={st.sub}>نقرأ القائمة...</Text></View>}
      {msg && <Text style={st.sub}>{msg}</Text>}
      {found.length > 0 && (
        <>
          <View style={[st.row, { justifyContent: 'space-between' }]}>
            <Text style={st.h}>لقينا {found.length} صنف. اختر المنتج لكل واحد:</Text>
            <Pressable onPress={addAll}><Text style={st.link}>أضف الأول من كل صنف</Text></Pressable>
          </View>
          {found.map((f, i) => (
            <View key={i} style={st.item}>
              <Text style={st.itemName}>{f.name}{f.qty > 1 ? ` × ${f.qty}` : ''}</Text>
              {f.options.length === 0 ? <Text style={st.sub}>ما لقينا منتج بهالاسم للحين.</Text> : (
                <View style={st.opts}>
                  {f.options.map((o) => {
                    const on = f.added === o.id;
                    return (
                      <Pressable key={o.id} onPress={() => pick(i, o)} style={[st.opt, on && st.optOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                        <Text style={[st.optText, on && { color: c.onSel, fontWeight: '700' }]} numberOfLines={2}>{on ? '✓ ' : '+ '}{o.nameAr}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          ))}
        </>
      )}
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    box: { backgroundColor: c.background, borderRadius: Radius.card, borderWidth: 1, borderColor: c.line, padding: 16, gap: 10 },
    btn: { flexDirection: 'row', gap: 8, backgroundColor: c.accent, borderRadius: Radius.button, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    btnText: { color: c.onAccent, fontSize: 16, fontWeight: '600' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    h: { color: c.text, fontSize: 14, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
    sub: { color: c.textSecondary, fontSize: 13, textAlign: 'right' },
    link: { color: c.link, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
    item: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, gap: 6 },
    itemName: { color: c.text, fontSize: 15, fontWeight: '700', textAlign: 'right' },
    opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    opt: { borderWidth: 1, borderColor: c.line, borderRadius: Radius.chip, paddingHorizontal: 10, paddingVertical: 6, maxWidth: '100%' },
    optOn: { backgroundColor: c.sel, borderColor: c.sel },
    optText: { color: c.text, fontSize: 13 },
  });
