// "فيريرو روشيه 30 قطعة - 375 جم" saved as 30 boxes of 375 g: today's reader says it is one box. Returns the corrected
// size, or null when there is nothing safe to change: the weight and unit must already agree with the name, and the
// saved count must be written in the name (a count the store gave on its own stays, e.g. a twin pack of tahini).
import { parseSize, westernDigits } from '../collect/lib.ts';

type Size = { qty: number; pack: number; unit: string };

export function boxedCount(name: string, saved: Size, price?: number): Size | null {
  if (saved.pack < 4 || saved.unit !== 'kg') return null; // "value pack 2 50 ml" is two bottles
  const s = parseSize(name, price);
  if (s.pack !== 1 || s.unit !== saved.unit || Math.abs(s.qty - saved.qty) > 0.0006) return null;
  const inName = (westernDigits(name).match(/\d+(?:\.\d+)?/g) ?? []).map(Number).includes(saved.pack);
  return inName ? { qty: saved.qty, pack: 1, unit: saved.unit } : null;
}
