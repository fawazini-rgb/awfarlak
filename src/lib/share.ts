// WhatsApp share (fixed rule 8): the product, its cheapest price and store, and its page on our site.
import { Linking, Platform } from 'react-native';

export function shareText(p: { id: number; name: string; price?: number | null; store?: string | null }): string {
  const price = p.price != null ? `أرخص سعر: ${p.price.toFixed(3)} د.ك${p.store ? ` في ${p.store}` : ''}` : '';
  return [p.name, price, `https://www.awfrlkom.com/product/${p.id}`].filter(Boolean).join('\n');
}

export function shareOnWhatsApp(p: Parameters<typeof shareText>[0]) {
  const url = `https://wa.me/?text=${encodeURIComponent(shareText(p))}`;
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url).catch(() => {});
}
