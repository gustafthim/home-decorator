// What a piece costs today. Prices carry the day they were read; a sale that has ended counts at the ordinary price.
const DAY = 864e5, day = s => { const t = Date.parse(s + ' UTC'); if (Number.isNaN(t)) throw Error('not a date: ' + s); return t; };
// "14 Jan" has no year: it is the first 14 January on or after the day the price was read
export function saleEnds({ until, read }) { const y = +read.slice(-4), t = day(`${until} ${y}`); return (t < day(read) ? day(`${until} ${y + 1}`) : t) + DAY; }
export function priceNow(shop, now = Date.now()) {
  if (!shop.full) return { price: shop.price, sale: false, ended: false };
  const ended = now >= saleEnds(shop); return { price: ended ? shop.full : shop.price, sale: !ended, ended };
}
export const kr = n => n.toLocaleString('sv-SE') + ' kr';
// the small print next to a price
export function priceNote(shop, now) { const p = priceNow(shop, now); return (p.sale ? `Sale until ${shop.until}, normally ${kr(shop.full)}. ` : p.ended ? `The sale ended ${shop.until}. ` : '') + `Price read ${shop.read}`; }
export function priceText(shop, now) {
  const p = priceNow(shop, now), more = p.sale ? ` until ${shop.until}, normally ${kr(shop.full)}` : p.ended ? `, the sale ended ${shop.until}` : '';
  return `${kr(p.price)}${more} (read ${shop.read})`;
}
