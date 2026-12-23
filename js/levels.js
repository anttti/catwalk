/* Catwalk: the world. 6 lands, 25 levels each, on a branching road.
   Layouts come from a fixed seed per level, so level 87 is always level 87.
   MOVES and BOSS_HP were tuned by a bot that played every level (see TUNED). */
(function (root) {
'use strict';
const LANDS = [
  { name: 'Lantern Meadow', guardian: 'Brambleback', a: ['Clover', 'Buttercup', 'Skylark', 'Honeybee', 'Dandelion', 'Millstream', 'Sorrel', 'Daisy'], b: ['Rise', 'Gate', 'Stile', 'Hollow', 'Bank', 'Corner', 'Field', 'Bridge'] },
  { name: 'Emberleaf Wood', guardian: 'The Elder Stag', a: ['Russet', 'Acorn', 'Toadstool', 'Old Oak', 'Copper', 'Owl', 'Chestnut', 'Hazel'], b: ['Grove', 'Clearing', 'Thicket', 'Stump', 'Path', 'Hut', 'Dell', 'Fork'] },
  { name: 'Saltglass Coast', guardian: 'Captain Pincer', a: ['Driftwood', 'Pearl', 'Gull', 'Coral', 'Tidepool', 'Anchor', 'Seafoam', 'Kelp'], b: ['Cove', 'Pier', 'Point', 'Sands', 'Lagoon', 'Steps', 'Reef', 'Landing'] },
  { name: 'Sunbaked Canyon', guardian: 'The Sun Scarab', a: ['Red Mesa', 'Lizard', 'Dust', 'Agave', 'Copperhead', 'Echo', 'Terracotta', 'Mirage'], b: ['Arch', 'Well', 'Ledge', 'Gulch', 'Camp', 'Ruins', 'Pass', 'Dunes'] },
  { name: 'Whitewhisker Peaks', guardian: 'Mother Frost Owl', a: ['Icicle', 'Snowdrop', 'Hush', 'Silver', 'Glacier', 'Aurora', 'Marten', 'Cairn'], b: ['Ridge', 'Shelter', 'Crossing', 'Ledge', 'Spire', 'Slope', 'Cave', 'Tarn'] },
  { name: 'The Starless Vale', guardian: 'The Starless Moth', a: ['Midnight', 'Comet', 'Velvet', 'Moonwell', 'Umbral', 'Wishing', 'Silent', 'Meteor'], b: ['Orchard', 'Stair', 'Pool', 'Gate', 'Garden', 'Crater', 'Bell', 'Lantern'] }
];
const mul = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- road: rows of 3; rows 3 and 7 are rest stops; row 10 is the guardian
const ROWS = ['L', 'L', 'L', 'S', 'L', 'L', 'L', 'S', 'L', 'L', 'B'];
const NODES = []; let num = 0;
for (let l = 0; l < 6; l++) {
  const R = mul(991 + l * 77);
  ROWS.forEach((k, r) => {
    const stops = ['camp', 'shop', 'shrine'].sort(() => R() - .5), hard = r === 2 ? (l ? 1 : -1) : r === 5 ? 0 : r === 8 ? 2 : -1, off = Math.floor(R() * 3);
    for (let c = 0; c < (k === 'B' ? 1 : 3); c++) {
      const n = { id: NODES.length, land: l, row: r, col: k === 'B' ? 1 : c, next: [] };
      n.type = k === 'S' ? stops[c] : k === 'B' ? 'boss' : hard >= 0 && c === (hard + off) % 3 ? 'hard' : 'level';
      if (k !== 'S') n.level = ++num;
      n.dx = k === 'B' ? 0 : (R() - .5) * .5; n.dy = k === 'B' ? 0 : (R() - .5) * .34; NODES.push(n);
    }
  });
}
const at = (l, r) => NODES.filter(n => n.land === l && n.row === r);
for (let l = 0; l < 6; l++) {
  const R = mul(3 + l * 13);
  for (let r = 0; r < 11; r++) {
    const a = at(l, r), b = r < 10 ? at(l, r + 1) : l < 5 ? at(l + 1, 0) : [];
    if (b.length === 1 || a.length === 1) { a.forEach(n => n.next = b.map(m => m.id)); continue; }
    const left = R() < .5; // each spot leads straight on, plus one or two side trails that never cross
    a.forEach((n, i) => n.next.push(b[i].id));
    (left ? [[1, 0], [2, 1]] : [[0, 1], [1, 2]]).forEach(([x, y]) => a[x].next.push(b[y].id));
    if (R() < .5) left ? a[0].next.push(b[1].id) && a[1].next.splice(a[1].next.indexOf(b[0].id), 1) : a[2].next.push(b[1].id) && a[1].next.splice(a[1].next.indexOf(b[2].id), 1);
  }
}

// ---- board shapes: return true where there is no tile
const SHAPES = {
  full: () => false,
  corners: (r, c, w, h) => (r === 0 || r === h - 1) && (c === 0 || c === w - 1),
  round: (r, c, w, h) => Math.min(r, h - 1 - r) + Math.min(c, w - 1 - c) < 2,
  notch: (r, c, w, h) => (c === 0 || c === w - 1) && Math.abs(r - (h - 1) / 2) < 1,
  heart: (r, c, w, h) => (r === 0 && (c === 0 || c === w - 1 || Math.abs(c - (w - 1) / 2) < 1)) || (h - 1 - r) + Math.min(c, w - 1 - c) < 3,
  dots: (r, c, w, h) => (r === 2 || r === h - 3) && (c === 2 || c === w - 3),
  eye: (r, c, w, h) => Math.abs(r - (h - 1) / 2) < 1 && Math.abs(c - (w - 1) / 2) < 1,
  waist: (r, c, w, h) => Math.min(c, w - 1 - c) < 1 && Math.abs(r - (h - 1) / 2) < 2,
  arch: (r, c, w, h) => r >= h - 2 && Math.abs(c - (w - 1) / 2) < 1,
  cup: (r, c, w, h) => r < 2 && Math.abs(c - (w - 1) / 2) < 1
};
const PATTERNS = {
  middle: (r, c, w, h) => -Math.hypot(r - (h - 1) / 2, c - (w - 1) / 2),
  bottom: (r, c, w, h) => r - Math.abs(c - (w - 1) / 2) * .1,
  check: (r, c, w, h) => ((r + c) % 2) * 10 - Math.abs(r - (h - 1) / 2),
  sides: (r, c, w, h) => Math.abs(c - (w - 1) / 2) * 2 + r * .1,
  bands: (r, c, w, h) => (r % 3 === 1) * 10 + r * .3 - Math.abs(c - (w - 1) / 2) * .1,
  cross: (r, c, w, h) => -Math.min(Math.abs(r - (h - 1) / 2), Math.abs(c - (w - 1) / 2)) * 4 - Math.hypot(r - h / 2, c - w / 2) * .1,
  ring: (r, c, w, h) => -Math.abs(Math.hypot(r - (h - 1) / 2, c - (w - 1) / 2) - 2.6)
};
const TYPES = [
  ['gem', 'moss', 'gem2'], ['crate', 'gem2', 'acorn', 'moss'], ['ice', 'acorn', 'moss2', 'gem2', 'crate'],
  ['crate2', 'gem2', 'acorn', 'moss2', 'ice'], ['vine', 'ice', 'moss2', 'acorn', 'crate2'], ['gem3', 'vine', 'crate2', 'moss2', 'ice', 'acorn']
];
/*TUNED*/const MOVES = [13,12,13,12,12,13,17,15,13,12,12,12,14,14,13,14,16,16,17,20,14,16,21,13,22,15,15,15,14,14,15,14,14,14,18,14,15,14,14,18,15,15,14,15,17,14,16,14,15,24,14,15,14,12,12,14,14,14,13,16,15,14,17,16,14,14,15,16,16,14,14,16,15,14,25,13,14,16,14,12,14,17,15,13,14,15,15,16,14,15,15,16,14,16,16,15,16,14,14,26,10,14,12,14,13,16,14,15,14,15,14,15,18,10,14,15,15,15,14,24,20,15,14,15,28,11,10,11,10,10,14,14,11,14,15,14,14,14,10,16,14,14,10,14,18,16,16,12,15,30], BOSS_HP = [645,515,535,725,780,995], SIZE = {"1":3,"2":2.5,"3":2.75,"4":2.5,"5":2.75,"6":3,"26":2.5,"27":3,"28":1.25,"29":2.25,"30":3,"31":2.5,"32":2.25,"33":2,"34":1.5,"36":2,"37":2.75,"39":2,"40":1.75,"41":1.5,"43":1.75,"46":1.5,"47":2,"48":1.25,"51":2.75,"52":1.75,"54":3.25,"55":3.25,"56":2,"58":2,"59":3.25,"60":3,"61":1.25,"62":1.75,"63":1.75,"64":2,"65":1.25,"66":1.75,"67":1.75,"68":2,"70":1.5,"71":2,"72":2,"73":1.5,"76":3.25,"77":2.25,"78":2.25,"79":3,"80":3.25,"81":2,"82":1.75,"83":2.75,"84":3.25,"85":1.5,"86":2.25,"87":1.25,"88":2,"89":1.5,"90":2.25,"91":1.25,"92":1.25,"93":2.5,"94":2,"97":1.25,"98":1.5,"99":1.75,"101":3.25,"102":2.75,"103":3.25,"104":2,"105":3.25,"106":2.75,"107":1.25,"108":2.25,"109":2.25,"110":2.25,"111":2.5,"112":2.25,"114":3.25,"115":3,"116":1.5,"117":1.75,"118":1.25,"119":1.75,"121":1.25,"122":1.75,"123":2.25,"124":1.75,"126":3.25,"127":3.25,"128":3.25,"129":3.25,"130":3.25,"131":2.25,"132":1.5,"133":3.25,"134":3,"135":2.75,"136":2,"137":2.25,"138":1.5,"139":3.25,"140":2.5,"141":2,"142":2.5,"143":3.25,"145":2,"146":1.25,"147":1.75,"148":3.25,"149":2};/*END*/

const cache = {};
function levelDef(n) {
  if (cache[n]) return cache[n];
  const node = NODES.find(x => x.level === n), l = node.land, R = mul(n * 7919 + 17), ri = k => Math.floor(R() * k), pick = a => a[ri(a.length)];
  const order = [0, 1, 2, 4, 5, 6, 8, 9].indexOf(node.row), p = node.type === 'boss' ? 1 : order / 7, hard = node.type === 'hard', boss = node.type === 'boss';
  const z = SIZE[n] || 1, small = l === 0 && order < 3, w = small ? 7 : 8, h = small ? 7 : 8;
  const cols = [0, 1, 2, 3, 4, 5].sort(() => R() - .5).slice(0, l === 0 && order < 2 ? 4 : l > 3 && !boss && R() < .25 ? 6 : 5);
  const d = { n, land: l, node: node.id, w, h, colors: cols, holes: [], moss: {}, crates: {}, vines: [], ice: [], goals: [], fuses: 0, hard, moves: MOVES ? MOVES[n - 1] : 24 };
  const names = LANDS[l], k = n - l * 25 - 1; if (!boss) d.place = [names.a[k % 8], names.b[(k * 3 + Math.floor(k / 8)) % 8]]; d.name = boss ? names.guardian : d.place.join(' ');
  const shape = boss ? 'corners' : l === 0 && order < 2 ? 'full' : pick(l < 1 ? ['full', 'corners', 'round'] : l < 3 ? ['full', 'corners', 'round', 'notch', 'cup', 'heart'] : Object.keys(SHAPES)); d.shape = shape;
  const ok = []; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) SHAPES[shape](r, c, w, h) ? d.holes.push(r * w + c) : ok.push([r, c]);
  const used = new Set();
  const lay = (count, pat, skipTop) => { // the best-scoring cells, always left-right symmetrical
    const f = PATTERNS[pat || pick(Object.keys(PATTERNS))], a = ok.filter(([r, c]) => !used.has(r * w + c) && r >= (skipTop || 0)).map(([r, c]) => [f(r, c, w, h) + (Math.min(c, w - 1 - c) * .001 + r * .0001), r * w + c]).sort((x, y) => y[0] - x[0]).slice(0, 2 * Math.round(count * z / 2) || 2).map(x => x[1]); return a;
  };
  const put = {
    gem: () => d.goals.push({ t: 'gem', c: cols[0], n: Math.round((14 + ri(4) + order * 2) * z) }),
    gem2: () => [0, 1].forEach(i => d.goals.push({ t: 'gem', c: cols[i], n: Math.round((11 + ri(4) + p * 7 + l) * z) })),
    gem3: () => [0, 1, 2].forEach(i => d.goals.push({ t: 'gem', c: cols[i], n: Math.round((13 + ri(4) + p * 5) * z) })),
    moss: () => { lay(10 + Math.round(p * 10) + l * 3).forEach(i => d.moss[i] = 1); d.goals.push({ t: 'moss' }); },
    moss2: () => { const a = lay(14 + Math.round(p * 8) + l); a.forEach((i, q) => d.moss[i] = q < a.length * (.3 + l * .07) ? 2 : 1); d.goals.push({ t: 'moss' }); },
    crate: g => { lay(6 + Math.round(p * 7) + l, null, 2).forEach(i => { d.crates[i] = 1; used.add(i); }); g !== 0 && d.goals.push({ t: 'crate' }); },
    crate2: g => { const a = lay(8 + Math.round(p * 5), null, 2); a.forEach((i, q) => { d.crates[i] = q < a.length / 2 ? (l > 4 && q < 2 ? 3 : 2) : 1; used.add(i); }); g !== 0 && d.goals.push({ t: 'crate' }); },
    ice: g => { lay(8 + Math.round(p * 8), null, 1).forEach(i => { d.ice.push(i); }); g !== 0 && d.goals.push({ t: 'ice' }); },
    acorn: () => { d.goals.push({ t: 'acorn', n: Math.max(1, Math.round((2 + p * 2) * z)) }); d.acornMax = p > .5 ? 3 : 2; },
    vine: () => { lay(4 + Math.round(p * 3), pick(['bottom', 'middle', 'sides']), 3).forEach(i => { d.vines.push(i); used.add(i); }); d.goals.push({ t: 'vine' }); }
  };
  if (boss) { d.goals.push({ t: 'boss' }); d.boss = { kind: l, every: [4, 4, 3, 3, 3, 3][l], hp: BOSS_HP ? BOSS_HP[l] : 9999 }; d.moves = [22, 24, 25, 26, 28, 30][l]; }
  else {
    const T = TYPES[l], t = T[(order * 3 + node.col + (order >> 1)) % T.length];
    put[t](); d.kind = t;
    if (hard) { const o = T.filter(x => x.slice(0, 3) !== t.slice(0, 3)); const u = pick(o); put[u](); }
    // later lands sprinkle an obstacle that is not itself a goal
    const has = x => d.goals.some(g => g.t === x);
    if (l > 1 && p > .3 && R() < .5 && !has('crate') && !has('vine')) { const a = lay(4, pick(['bottom', 'sides', 'middle']), 3); a.forEach(i => { d.crates[i] = l > 2 ? 2 : 1; used.add(i); }); }
    if (l > 2 && R() < .4 && !has('ice') && t !== 'acorn') lay(6, null, 1).forEach(i => { if (!used.has(i)) d.ice.push(i); });
    if (l === 5 && R() < .55) d.fuses = 1 + (p > .5 ? 1 : 0);
    d.ice = d.ice.filter(i => !d.crates[i] && !d.vines.includes(i));
  }
  return cache[n] = d;
}
root.World = { SIZE, clear: n => delete cache[n], LANDS, NODES, ROWS, levelDef, rng: mul };
})(typeof window !== 'undefined' ? window : globalThis);
