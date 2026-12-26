// Whether price-drop alerts reach this phone or computer, and the one step left when they don't yet (fixed rule 6).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, type Palette } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { enablePush, useAlerts } from '@/lib/alerts';

export function AlertStatus() {
  const c = usePalette();
  const st = styles(c);
  const { push } = useAlerts();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const enable = () => {
    setBusy(true); setFailed(false);
    enablePush().catch(() => setFailed(true)).finally(() => setBusy(false));
  };
  const text = {
    on: '✓ الإشعارات شغالة على هالجهاز. أول ما ينزل السعر يوصلك إشعار.',
    off: 'باقي خطوة: اسمح بالإشعارات عشان يوصلك التنبيه على هالجهاز.',
    denied: 'الإشعارات مقفولة لهالموقع. افتحها من إعدادات المتصفح أو الجوال، وبعدها ارجع هني.',
    install: 'الآيفون يوصّل الإشعارات من أيقونة الموقع فقط: اضغط زر المشاركة في سفاري، بعدين «إضافة إلى الشاشة الرئيسية»، وافتح أوفر لكم من الأيقونة وادخل «المفضلة» وشغّل الإشعارات.',
    unsupported: 'هالمتصفح ما يدعم الإشعارات. النزول يطلع لك في صفحة «المفضلة».',
  }[push];
  return (
    <View style={st.box}>
      <Text style={[st.text, push === 'on' && { color: c.ok }]}>{text}</Text>
      {push === 'off' && (
        <Pressable onPress={enable} disabled={busy} style={[st.btn, busy && { opacity: 0.6 }]} accessibilityRole="button">
          <Text style={st.btnText}>{busy ? 'لحظة...' : 'شغّل الإشعارات'}</Text>
        </Pressable>
      )}
      {failed && <Text style={[st.text, { color: c.warn }]}>ما قدرنا نشغّل الإشعارات. حاول بعد شوي.</Text>}
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  box: { backgroundColor: c.soft, borderRadius: Radius.button, padding: 12, gap: 10 },
  text: { color: c.text, fontSize: 13.5, lineHeight: 21, textAlign: 'right' },
  btn: { alignSelf: 'flex-start', backgroundColor: c.accent, borderRadius: Radius.button, minHeight: 44, paddingHorizontal: 18, justifyContent: 'center' },
  btnText: { color: c.onAccent, fontSize: 15, fontWeight: '500' },
});
