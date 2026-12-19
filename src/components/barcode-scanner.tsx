import { CameraView, useCameraPermissions } from 'expo-camera';
import { Pressable, StyleSheet, Text, View } from 'react-native';

/** Native barcode scanner. On web the screen shows a text field only. */
export function BarcodeScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const [perm, request] = useCameraPermissions();

  if (!perm?.granted) {
    return (
      <View style={s.box}>
        <Text style={s.text}>نحتاج إذن الكاميرا عشان نقرأ الباركود.</Text>
        <Pressable onPress={request} style={s.btn}>
          <Text style={s.btnText}>اسمح بالكاميرا</Text>
        </Pressable>
        <Pressable onPress={onClose}>
          <Text style={s.text}>إلغاء</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={s.cam}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'] }}
        onBarcodeScanned={({ data }) => data && onCode(data)}
      />
      <Pressable onPress={onClose} style={[s.btn, s.close]}>
        <Text style={s.btnText}>إلغاء</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: { padding: 16, gap: 12, alignItems: 'center' },
  text: { textAlign: 'center', color: '#5b625f' },
  cam: { height: 280, borderRadius: 14, overflow: 'hidden', justifyContent: 'flex-end', alignItems: 'center' },
  btn: { backgroundColor: '#0b0d0c', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
  btnText: { color: '#fff', fontWeight: '600' },
  close: { margin: 12 },
});
