// "Our home today": every piece as it stands now. x/z = centre in metres, r = which way it faces (0 = down on the sketch, 90 = right, 180 = up, 270 = left).
const I = (id, t, x, z, r = 0, o = {}) => ({ id, t, x, z, r, ...o });
const wall = '#efede8';
export const HOME = {
  items: [
    // living room
    I('sofa', 'sofa', 2.02, 4.88, 180), I('coffee', 'coffeeTable', 1.3, 4.3, 90), I('rug', 'rugLarge', 1.32, 4.05, 0, { p: { w: 1.9, d: 2.1 } }), I('decor', 'tableDecor', 1.32, 4.22, 90, { y: .42 }),
    I('tvbench', 'tvBench', 1.86, 2.42), I('tv', 'tv', 1.82, 2.42, 0, { y: .46 }), I('cattree', 'catTree', 3.42, 2.54), I('floorlamp', 'floorLamp', .66, 2.42), I('ac', 'acUnit', .3, 2.4, 90, { p: { w: .34, d: .33 } }),
    I('desk', 'desk', 5.44, 4.98, 270, { p: { w: 1.5 } }), I('pc', 'desktop', 5.5, 4.98, 270, { y: .74 }), I('gaming', 'gamingChair', 4.5, 5.12, 140), I('mat', 'chairMat', 4.5, 5.05, 90), I('shelf', 'metalShelf', 5.62, 3.42, 270, { p: { w: 1.0 } }), I('smoked', 'smokedVase', 5.6, 3.12, 0, { y: .82 }),
    I('print1', 'print', 1.12, 2.2, 0, { y: 1.62 }), I('print2', 'print', 2.02, 2.2, 0, { y: 1.66, p: { w: .61, h: .91, art: 1 } }), I('print3', 'print', 3.1, 2.2, 0, { y: 1.7, p: { w: .61, h: .91, art: 2 } }),
    I('curtL', 'curtainsLong', .05, 3.94, 90, { y: 0, p: { w: 2.72, h: 2.3 } }), I('radL', 'radiator', 0, 4.36, 90, { y: .12, p: { w: 1.25, h: .58 } }), I('eucal', 'eucalyptus', .06, 4.26, 0, { y: .802 }), I('lampL', 'ceilingSputnik', 2.75, 4.05, 20),
    // kitchen
    I('krun', 'kitchenRun', 1.64, .3), I('ksplash', 'backsplash', 1.64, 0, 0, { y: .9 }), I('kup1', 'upperCabs', 1.14, 0, 0, { y: 1.42, p: { fill: .14 } }), I('kup2', 'upperCabs', 2.74, 0, 0, { y: 1.42, p: { w: .4, fill: .14 } }), I('stove', 'stove', 2.24, .31), I('hood', 'hood', 2.24, 0, 0, { y: 1.6 }), I('fridge', 'fridge', 3.25, .315), I('ktall', 'tallCabinet', 3.86, .3),
    I('coffeem', 'coffeeMachine', 1.76, .24, 0, { y: .9 }), I('rack', 'dishRack', .56, .28, 0, { y: .902 }), I('bartable', 'barTable', 2.45, 1.75), I('stool1', 'barStool', 3.12, 1.74, 270), I('stool2', 'barStool', 1.78, 1.74, 90), I('plates', 'plates', 2.35, 1.72, 0, { y: .96 }),
    I('runner', 'runner', 1.9, .99, 90, { p: { w: .68, d: 2.5 } }), I('kshelf', 'wallShelf', 2.95, 2.1, 180, { y: 1.42, p: { w: .7 } }), I('kprint', 'print', 2.05, 2.1, 180, { y: 1.6, p: { w: .32, h: .44, art: 0 } }), I('klace', 'laceSet', .05, 1.2, 90, { y: 0, p: { w: 1.5 } }), I('krad', 'radiator', 0, 1.2, 90, { y: .14, p: { w: .84, h: .56, flat: 1 } }),
    I('star', 'paperStar', .07, .98, 90, { y: .822 }), I('kvine', 'vinePot', .07, 1.4, 0, { y: .822 }), I('bowls', 'catBowls', .42, 1.52, 90), I('apron', 'hookTowel', .1, .5, 0, { y: .62 }), I('lampK', 'flushLight', 2.0, 1.05),
    // bedroom
    I('bed', 'bed', 7.97, 4.85, 180), I('night', 'nightstand', 6.87, 5.69, 180), I('lily', 'peaceLily', 6.84, 5.68, 0, { y: .55 }), I('wardrobe', 'wardrobe', 6.23, 4.88, 90), I('dresser', 'dresser', 6.14, 3.44, 90), I('bouquet', 'bouquet', 6.08, 3.22, 0, { y: 1.23 }), I('tlamp', 'tableLamp', 6.06, 3.68, 0, { y: 1.23 }), I('jewel', 'jewelryBox', 6.24, 3.46, 90, { y: 1.23 }),
    I('bplant', 'plantStool', 8.97, 5.68), I('bstool', 'turnedStool', 8.86, 2.56), I('bbasket', 'basket', 8.86, 2.56, 0, { y: .43 }), I('brug', 'smallRug', 6.86, 4.3), I('blace', 'laceSet', 9.1, 3.575, 270, { y: 0, p: { w: 1.75, h: 2.18 } }), I('brad', 'radiator', 9.15, 3.575, 270, { y: .14, p: { w: 1.05, h: .56 } }), I('bstrap', 'sillOrchid', 9.08, 3.22, 90, { y: .852 }), I('candles', 'candelabra', 9.07, 3.72, 270, { y: .852 }), I('lampB', 'glassPendant', 7.5, 3.9),
    // bathroom
    I('vanity', 'vanity', 7.93, .25), I('mirrorcab', 'mirrorCabinet', 7.93, 0, 0, { y: 1.2 }), I('toilet', 'toilet', 8.74, .335), I('washer', 'washer', 8.65, 1.8, 180), I('shower', 'shower', 7.81, 1.74, 90), I('bathmat', 'bathMat', 8.36, 1.04, 90, { p: { w: .48, d: .95 } }), I('bathrad', 'radiator', 9.15, .93, 270, { y: .2, p: { w: .46, h: .5, flat: 1 } }), I('paper', 'paperHolder', 9.15, .52, 270, { y: .74 }), I('orchid', 'sillOrchid', 9.08, .9, 90, { y: 1.222, p: { big: 0 } }), I('bbskt', 'bathBasket', 8.66, 1.84, 180, { y: .85 }),
    // hall
    I('hmirror', 'hallMirror', 5.55, 0, 0, { y: .78 }), I('bench', 'shoeBench', 5.55, .175, 0, { p: { w: .76 } }), I('coats', 'coatRack', 7.1, 0, 0, { y: .85 }), I('lampH', 'hallPendant', 4.86, .66), I('doormat', 'doorMat', 6.4, .3),
    // the cats
    I('cat1', 'catLoaf', 3.58, 2.52, 200, { y: 1.3 }), I('cat2', 'catCurl', 8.25, 4.15, 220, { y: .655 }),
  ],
  surf: {
    north: { m: 'paint', c: wall }, south: { m: 'paint', c: wall }, west: { m: 'paint', c: wall }, east: { m: 'paint', c: wall }, ceiling: { m: 'paint', c: '#f7f6f3' },
    'living:floor': { m: 'parquet', c: '#9a7853', g: .5 }, 'kitchen:floor': { m: 'vinyl', c: '#474240', g: .56 }, 'bedroom:floor': { m: 'vinyl', c: '#433b38', g: .56 }, 'hall:floor': { m: 'limestone', c: '#bdb3a2', g: .55 }, 'bathroom:floor': { m: 'tileSmall', c: '#262628', c2: '#4b4a4a', g: .5 },
    ...Object.fromEntries(['north', 'south', 'west', 'east'].map(d => ['bathroom:' + d, { m: 'tileTall', c: '#f1f2f1', c2: '#aeb0ae', g: .84 }])),
    trim: { m: 'satin', c: '#f4f2ed', g: .5 }, door: { m: 'satin', c: '#f3f1ec', g: .5 }, frontdoor: { m: 'satin', c: '#efece5', g: .45 }, window: { m: 'satin', c: '#f6f5f2', g: .5 }, sill: { m: 'satin', c: '#efede8', g: .5 },
  },
  blinds: {}, time: 15.5, compass: 0, cats: true,
};
import { CAT } from './catalog/index.js';
// daylight: only the paper star is lit. Light > Evening turns the lamps on
for (const it of HOME.items) { it.y ??= 0; if (CAT[it.t].lamp && !['paperStar', 'hallPendant'].includes(it.t)) it.on = false; }
