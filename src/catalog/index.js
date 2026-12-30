// All furniture that can be placed. A new piece = one entry here (see README).
import living from './living.js';
import { kitchen, bathroom } from './kitchen.js';
import { bedroom, hall } from './bedroom.js';
import ikea from './ikea.js';
import nordic from './styles/nordic.js';
import earth from './styles/earth.js';
import dark from './styles/dark.js';
const fur = { fur: ['Fur', { m: 'velvet', c: '#17161a', g: .12 }] }, cat = (name, glb, w, d, h) => ({ name, cat: 'Cats', w, d, h, mount: 'surface', glb: 'cat-' + glb, isCat: 1, slots: { ...fur, eye: ['Eyes', { m: 'gloss', c: '#c9b23c', g: .95 }] }, fixedSlots: { pupil: 'black', nose: 'black' } });
const extra = {
  catSit: cat('Cat, sitting', 'sit', .28, .4, .42), catLoaf: cat('Cat, resting', 'loaf', .27, .42, .26), catCurl: cat('Cat, asleep', 'curl', .32, .34, .16),
  sizeBlock: { name: 'Try a size', cat: 'Try a size', w: 1.2, d: .6, h: .75, size: ['w', 'd', 'h'], max: 4, slots: { body: ['Block', { m: 'paint', c: '#7fb0a2' }], edge: ['Edges', { m: 'satin', c: '#f7f4ec' }] }, build(k, p) { const { w, d, h } = p, t = .012; k.box('body', w - .006, h - .006, d - .006, 0, .003, 0, { r: .004 }); for (const s of [-1, 1]) for (const q of [-1, 1]) { k.box('edge', w, t, t, 0, q > 0 ? h - t : 0, s * (d / 2 - t / 2), { r: 0 }); k.box('edge', t, t, d, s * (w / 2 - t / 2), q > 0 ? h - t : 0, 0, { r: 0 }); k.box('edge', t, h, t, s * (w / 2 - t / 2), 0, q * (d / 2 - t / 2), { r: 0 }); } } },
};
export const CAT = { ...living, ...kitchen, ...bathroom, ...bedroom, ...hall, ...ikea, ...nordic, ...earth, ...dark, ...extra };
export const inText = e => e.brand ? e.name : e.name.toLowerCase(); // a name inside a sentence
export const CATS = ['Try a size', 'Sofas', 'Chairs', 'Tables', 'Beds', 'Storage', 'Lamps', 'Rugs', 'Curtains', 'Plants', 'Decor', 'Electronics', 'Cats', 'Kitchen', 'Bathroom', 'Fixtures'];
// pieces that can stand in for each other: the arrows on a chosen piece flip through its own kind
export const KINDS = {
  'kitchen tables': ['barTable', 'ikLisaboBord', 'ikNorden', 'ikNorberg', 'ikHauga', 'ikVihalsFold', 'ikSandsbergS', 'ikSandsbergL', 'ikPinntorp', 'ikTonstad', 'ikStensele', 'ikNordviken', 'ikVihals', 'ikDanderyd', 'ikRonninge', 'ikTonstadB'],
  'kitchen chairs': ['barStool', 'ikLisaboStol', 'ikFrosvi', 'ikKyrre', 'ikTonstadStol'], 'office chairs': ['gamingChair', 'ikAlefjall'], 'coffee tables': ['coffeeTable', 'ikListerby', 'ikBorgeby'], desks: ['desk', 'ikMittzon', 'ikTonstadDesk', 'ikAlex', 'ikMittzonB'], 'bedside tables': ['nightstand', 'ikKnarrevik', 'ikRadmansoNight'],
  'TV benches': ['tvBench', 'ikRadmansoTv', 'ikStockholmTv', 'ikFryksas', 'ikBesta'], 'chests of drawers': ['dresser', 'ikStorklinta', 'ikStorklinta3', 'ikStorklinta4', 'ikStorklinta5', 'ikStorklintaW', 'ikRadmanso3', 'ikRadmanso5', 'ikHemnes'], wardrobes: ['wardrobe', 'ikPax'], 'shoe cabinets': ['ikTrones', 'ikBredasen'], mirrors: ['hallMirror', 'ikNissedal'], shelves: ['metalShelf', 'ikBilly', 'ikBillyLow'],
  sofas: ['sofa', 'ikApplaryd', 'ikEktorp', 'ikEkholma'], curtains: ['curtainsLong', 'ikMajgull'], beds: ['bed', 'ikIdanas'], rugs: ['rugLarge', 'ikStoenseS', 'ikStoenseM', 'ikStoenseL', 'ikStoenseR', 'ikArende', 'ikLohals'], 'small rugs': ['runner', 'smallRug', 'bathMat', 'doorMat', 'ikMorum'],
  'floor lamps': ['floorLamp', 'ikStockholm'], 'ceiling lamps': ['ceilingSputnik', 'flushLight', 'glassPendant', 'hallPendant', 'ikSinnerlig'], 'floor plants': ['plantStool', 'ikStrelitzia', 'ikHowea', 'ikMonstera', 'ikDypsis', 'ikChamaedorea'], 'small plants': ['eucalyptus', 'vinePot', 'sillOrchid', 'bouquet', 'peaceLily', 'ikPachira'],
};
// a piece can also name its kind itself
for (const [id, e] of Object.entries(CAT)) if (e.kind) { (KINDS[e.kind] ??= []).push(id); delete e.kind; }
for (const [kind, l] of Object.entries(KINDS)) for (const id of l) { if (!CAT[id] || CAT[id].kind) throw Error('wrong or double in KINDS: ' + id); CAT[id].kind = kind; }
for (const [id, e] of Object.entries(CAT)) { e.id = id; e.mount ??= 'floor'; e.slots ??= {}; e.fixedSlots ??= {}; if (!CATS.includes(e.cat)) throw Error('unknown category: ' + e.cat); }
export const dims = it => { const e = CAT[it.t], p = it.p || {}; return { w: p.w ?? e.w, d: p.d ?? e.d, h: p.h ?? e.h }; };
const cm = v => +(v * 100).toFixed(1);
export const sizeText = q => ['w', 'd', 'h'].map(k => q.states?.[0][1][k] ? cm(q.states[0][1][k]) + '–' + cm(q.states.at(-1)[1][k]) : cm(q[k])).join(' × ') + ' cm'; // a folding table shows folded–open
export const params = it => ({ ...CAT[it.t].params, ...it.p, ...dims(it) });
export const slotSpec = (it, slot) => it.s?.[slot] || CAT[it.t].slots[slot]?.[1];
