// Reads schema.org Product data (JSON-LD) from a product page.
import { decodeEntities, makeItem, mapCategory, normalizeGtin, parseSize, westernDigits, type Item } from './lib.ts';

/** schema.org Product on a page: name, price, stock, image, sku. */
/**
 * JSON-LD that a Next.js page (Ana Ninja) only sends inside its streamed data (self.__next_f), not as a
 * <script> tag: the chunks are JS strings, and the LD sits in them as an escaped "__html" string.
 */
export function nextFlightLd(html: string): string[] {
  let flight = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    try { flight += JSON.parse(m[1]); } catch { /* a chunk that is not a plain string */ }
  }
  const out: string[] = [];
  for (const m of flight.matchAll(/"__html":("\{\\"@context(?:[^"\\]|\\.)*")/g)) {
    try { out.push(JSON.parse(m[1])); } catch { /* skip */ }
  }
  return out;
}

export function productFromLd(html: string, url: string): Item | null {
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  if (html.includes('self.__next_f')) blocks.push(...nextFlightLd(html));
  for (const block of blocks) {
    let data: any;
    try { data = JSON.parse(block); } catch { continue; }
    const stack = [data];
    while (stack.length) {
      const x = stack.pop();
      if (!x || typeof x !== 'object') continue;
      if (Array.isArray(x)) { stack.push(...x); continue; }
      if (![].concat(x['@type'] ?? []).some((t: string) => /^Product$/i.test(t))) {
        // The Product can sit inside @graph, mainEntity or any other wrapper.
        stack.push(...Object.values(x));
        continue;
      }
      const offer = [].concat(x.offers ?? []).flatMap((o: any) => (o?.offers ? [].concat(o.offers) : [o]))[0] as any;
      const price = Number(offer?.price ?? offer?.lowPrice);
      // Some stores put a slogan in the Product name ("اشتر بأفضل الأسعار من ...") and the real name in the offer.
      let name = decodeEntities(String(x.name ?? ''));
      if (/^(اشتر|اشتري|buy)\b|بأفضل الأسعار|best price/i.test(name) && offer?.name) name = decodeEntities(String(offer.name));
      // Mumzworld: "اشتر بأفضل الأسعار من ممزورلد | <real name>".
      name = name.replace(/^\s*اشتر[يِ]? بأفضل الأسعار من [^|]*\|\s*/, '');
      if (!name || !(price > 0) || (offer?.priceCurrency && offer.priceCurrency !== 'KWD')) return null;
      const carton = /_carton$/i.test(url);
      // Drops multi-packs (".../KW004661_Pack", picture "..._PACK6_1.png") were stored as one piece: a 6-pack of
      // Al Safi ayran at 0.900 next to one bottle at 0.150 elsewhere (found 2026-12-23). Like cartons, a pack is its
      // own item with its count in the name.
      const multi = /_(promo)?pack$/i.test(url);
      // City Hyper sometimes leaves the count out of the name but not the page address: "m&m's ... 45 جم" at
      // ".../m-m-s-peanut-chocolate-36x45g/" is a box of 36. Used only when one number is the size in the name.
      const slug = url.match(/(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)(?:g|gm|ml|kg|l|ltr)\/?$/i);
      if (slug && parseSize(name).pack === 1) {
        const [a, b] = [slug[1], slug[2]];
        const sizeIn = (v: string) => new RegExp(`(^|[^\\d.])${v.replace('.', '\\.')}\\s*(جم|غم|غرام|مل|كجم|لتر|g|ml)`, 'i').test(westernDigits(name));
        const count = sizeIn(b) && !sizeIn(a) ? Number(a) : sizeIn(a) && !sizeIn(b) ? Number(b) : 0;
        if (Number.isInteger(count) && count > 1 && count <= 100) name = `${name} (${count} حبة)`;
      }
      // Drops names carry no size; the description ends with it ("... للطبخ والصلصات - 1 لتر"). The size is added
      // to the name, so it shows on the site and the item is compared pack for pack.
      const bare = (n: string) => { const z = parseSize(n); return z.unit === 'pc' && z.pack === 1; };
      const tail = decodeEntities(String(x.description ?? '')).split(/\s[-–]\s/).pop()?.trim() ?? '';
      if (bare(name) && tail.length <= 25 && /\d/.test(tail) && !bare(tail)) name = `${name} - ${tail}`;
      // Drops cartons (".../KW050675_Carton") under the same name as the single item: the count is in the
      // description ("- 24 حبة") or the picture's file name ("..._CARTON18_1.png"); without one it is still
      // marked a carton, so it is never compared as one piece.
      if (carton && bare(name)) {
        const n = JSON.stringify(x.image ?? '').match(/CARTON(\d{1,3})/i)?.[1];
        name = n && Number(n) > 1 ? `${name} - كرتون ${n} حبة` : `${name} - كرتون`;
      }
      if (multi && parseSize(name).pack === 1) {
        const n = JSON.stringify(x.image ?? '').match(/PACK(\d{1,3})/i)?.[1];
        name = n && Number(n) > 1 ? `${name} - ${n} حبة` : `${name} - عبوة متعددة`;
      }
      const image = [].concat(x.image ?? [])[0] as any;
      return makeItem({
        name,
        url,
        price,
        old_price: null,
        category: mapCategory(`${url} ${x.category ?? ""} ${name}`),
        image: typeof image === 'string' ? image : image?.url ?? null,
        in_stock: !/OutOfStock|SoldOut|Discontinued/i.test(String(offer?.availability ?? '')),
        // A carton is its own item: its own id, and no barcode join to the single piece (Drops gives cartons the
        // single's barcode or a carton one).
        external_id: x.sku ? String(x.sku) + (carton ? ':carton' : multi ? ':pack' : '') : null,
        // Some stores give the barcode as gtin13/gtin; others (Drops) use it as the sku.
        gtin: carton || multi ? null : normalizeGtin(x.gtin13 ?? x.gtin ?? x.gtin12 ?? x.gtin14 ?? x.gtin8 ?? offer?.gtin13 ?? offer?.gtin) ?? (/^\d{8,14}$/.test(String(x.sku ?? "")) ? normalizeGtin(x.sku) : null),
      });
    }
  }
  return null;
}
