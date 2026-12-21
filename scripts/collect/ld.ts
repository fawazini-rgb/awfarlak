// Reads schema.org Product data (JSON-LD) from a product page.
import { decodeEntities, makeItem, mapCategory, normalizeGtin, type Item } from './lib.ts';

/** schema.org Product on a page: name, price, stock, image, sku. */
export function productFromLd(html: string, url: string): Item | null {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: any;
    try { data = JSON.parse(m[1]); } catch { continue; }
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
      const image = [].concat(x.image ?? [])[0] as any;
      return makeItem({
        name,
        url,
        price,
        old_price: null,
        category: mapCategory(`${url} ${x.category ?? ""} ${name}`),
        image: typeof image === 'string' ? image : image?.url ?? null,
        in_stock: !/OutOfStock|SoldOut|Discontinued/i.test(String(offer?.availability ?? '')),
        external_id: x.sku ? String(x.sku) : null,
        // Some stores give the barcode as gtin13/gtin; others (Drops) use it as the sku.
        gtin: normalizeGtin(x.gtin13 ?? x.gtin ?? x.gtin12 ?? x.gtin14 ?? x.gtin8 ?? offer?.gtin13 ?? offer?.gtin) ?? (/^\d{8,14}$/.test(String(x.sku ?? "")) ? normalizeGtin(x.sku) : null),
      });
    }
  }
  return null;
}
