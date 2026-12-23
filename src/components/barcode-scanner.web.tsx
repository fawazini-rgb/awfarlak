// Web barcode scanner (fixed feature 12): the phone's back camera in the browser.
// Uses the browser's own BarcodeDetector where it exists (Chrome on Android), otherwise ZXing, loaded only when the scanner opens.
import { createElement, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function BarcodeScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const done = useRef(false);

  useEffect(() => {
    let stop = () => {};
    const hit = (code: string) => {
      if (done.current || !code) return;
      done.current = true;
      stop();
      onCode(code);
    };
    (async () => {
      try {
        const BD = (globalThis as any).BarcodeDetector;
        if (BD) {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          const v = video.current!;
          v.srcObject = stream;
          await v.play();
          const det = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
          let alive = true;
          stop = () => { alive = false; stream.getTracks().forEach((t) => t.stop()); };
          const tick = async () => {
            if (!alive) return;
            try { const r = await det.detect(v); if (r[0]?.rawValue) return hit(r[0].rawValue); } catch { /* frame not ready */ }
            setTimeout(tick, 200);
          };
          tick();
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          const reader = new BrowserMultiFormatReader();
          const controls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (res) => { if (res) hit(res.getText()); });
          stop = () => controls.stop();
        }
      } catch {
        setErr('ما قدرنا نفتح الكاميرا. اسمح للموقع يستخدم الكاميرا من إعدادات المتصفح، أو اكتب الرقم اللي تحت الباركود.');
      }
    })();
    return () => stop();
  }, [onCode]);

  return (
    <View style={s.cam}>
      {err ? <Text style={s.err}>{err}</Text> : createElement('video', { ref: video, muted: true, playsInline: true, style: { width: '100%', height: '100%', objectFit: 'cover' } })}
      {!err && <View pointerEvents="none" style={s.frame} />}
      <Pressable onPress={onClose} style={[s.btn, s.close]}>
        <Text style={s.btnText}>إلغاء</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  cam: { height: 320, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  frame: { position: 'absolute', width: '70%', height: 110, borderWidth: 3, borderColor: '#7DD3C8', borderRadius: 12 },
  err: { color: '#fff', textAlign: 'center', padding: 20, lineHeight: 22 },
  btn: { backgroundColor: '#0B2545', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
  btnText: { color: '#fff', fontWeight: '600' },
  close: { position: 'absolute', bottom: 12 },
});
