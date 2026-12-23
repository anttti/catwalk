// Checks every translation against the code: text with no translation, translations
// whose English text no longer exists, and placeholders that differ.
// Text that reaches tr() through a variable is only covered if it sits in Data, World or Play.GOAL style tables.
// Usage: node tools/i18n.js
const fs = require('fs'), path = require('path'), js = path.join(__dirname, '../js/');
['i18n', 'engine', 'levels', 'data'].forEach(f => require(js + f + '.js'));
const src = fs.readdirSync(js).filter(f => f !== 'i18n.js').map(f => fs.readFileSync(js + f, 'utf8')).join('\n') + fs.readFileSync(path.join(js, '../index.html'), 'utf8');
const need = new Set(), add = s => s && need.add(s);
for (const m of src.matchAll(/\btr\('([^']+)'|data-tr(?:-label)?="([^"]+)"/g)) add(m[1] || m[2]);
const { BRANCHES, SKILLS, TRICKS, CHARMS } = Data;
[...BRANCHES, ...SKILLS, ...TRICKS, ...CHARMS].forEach(x => { add(x.name); if (typeof x.text === 'string') add(x.text); add(x.up); });
World.LANDS.forEach(l => { add(l.name); add(l.guardian); });
const slots = s => [...new Set([...s.matchAll(/\{(\w+)/g)].map(m => m[1]))].sort().join();
let bad = 0; const say = (...a) => { bad++; console.log(...a); };
for (const [id, L] of Object.entries(tr.langs)) {
  if (!L.text) continue;
  need.forEach(s => { if (!L.text[s]) say(id, 'missing:', s); });
  Object.entries(L.text).forEach(([k, v]) => { if (!src.includes(k)) say(id, 'unused:', k); if (slots(k) !== slots(v)) say(id, 'placeholders differ:', k); });
  World.LANDS.forEach(l => [...l.a, ...l.b].forEach(w => { if (!L.places[w]) say(id, 'missing place:', w); }));
}
const eq = (a, b) => { if (a !== b) say('expected', b, 'got', a); };
const hearts = '{land}, {n} {n|heart|hearts} left', clover = World.levelDef(1);
tr.use('fi'); eq(tr(hearts, { land: 'X', n: 1 }), 'X, 1 sydän jäljellä'); eq(tr(hearts, { land: 'X', n: 2 }), 'X, 2 sydäntä jäljellä'); eq(tr.level(clover), 'Apilan nousu');
tr.use('en'); eq(tr(hearts, { land: 'X', n: 1 }), 'X, 1 heart left'); eq(tr.level(clover), 'Clover Rise');
console.log(bad ? bad + ' translation problems' : 'translations ok'); process.exitCode = bad ? 1 : 0;
