// Plays every level a few times and looks for boards that broke the rules:
// empty tiles that a gem could have fallen into, matches left standing, or no legal move.
// Usage: node tools/check.js [games per level]
require('./tune.js');
const games = +process.argv[2] || 4; let gaps = 0, bad = 0, groups = 0, stuck = 0;
const draw = b => { for (let r = 0; r < b.h; r++) console.log('  ' + Array.from({ length: b.w }, (_, c) => { const i = r * b.w + c, p = b.g[i]; return b.hole[i] ? '#' : !p ? '_' : p.t === 'gem' ? (p.sp || p.c) : p.t[0].toUpperCase(); }).join(' ')); };
for (let n = 1; n <= 150; n++) for (let k = 0; k < games; k++) playLevel(World.levelDef(n), { start: ['l', 'b', 'f'], fly: 1, wide: 1, cross: .3, streak: 1 }, 60, b => {
  let wrong = '';
  b.g.forEach((p, i) => {
    if (p || b.hole[i]) return; gaps++; const r = Math.floor(i / b.w), c = i % b.w; let open = b.supplied(i);
    for (const d of [-1, 1]) { const j = b.idx(r - 1, c + d); if (j >= 0 && b.g[j] && b.movable(b.g[j])) open = true; }
    if (open) { bad++; wrong = `unfilled tile at row ${r}, column ${c}`; }
  });
  if (b.findGroups().length) { groups++; wrong = 'match left standing'; } if (!b.legal().length) { stuck++; wrong = 'no legal move'; }
  if (wrong) { console.log(`Level ${n}, turn ${b.turn}: ${wrong}`); draw(b); }
});
console.log({ gaps, bad, groups, stuck });
if (bad + groups + stuck) process.exitCode = 1;
