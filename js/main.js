/* Catwalk: saves, the journey, the world map and every menu. */
(function () {
'use strict';
const $ = s => document.querySelector(s), { Art, Snd, Data, World, Play } = window, { NODES, LANDS, levelDef } = World, { SKILLS, TRICKS, CHARMS, BRANCHES } = Data;
const pick = a => a[Math.floor(Math.random() * a.length)], ic = Art.icon, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// Still the game's old name: renaming the key would wipe existing saves.
const KEY = 'foxfire-road-1', charm = id => CHARMS.find(c => c.id === id);

// ---- save: kept in this browser and, when signed in, in the page's own private store
const blank = () => ({ v: 1, rev: 0, embers: 0, skills: {}, tricks: ['pounce'], use: ['pounce'], lit: {}, seen: {}, night: 0, maxNight: 0, opt: { sound: true, music: true, lang: null }, stats: { runs: 0, wins: 0, best: 0, levels: 0 }, run: null });
let S = blank(), doc = null, cloudOk = false, wt = 0;
const good = d => d && d.v === 1 && typeof d.rev === 'number' && d.skills && d.lit;
try { const d = JSON.parse(localStorage.getItem(KEY)); if (good(d)) S = { ...blank(), ...d }; } catch (e) { /* no storage here */ }
function save() { S.rev++; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window */ } if (cloudOk) { clearTimeout(wt); wt = setTimeout(push, 1500); } }
let writing = false, again = false; async function push() { if (!doc || writing) { again = true; return; } writing = true; try { await doc.set({ json: JSON.stringify(S), rev: S.rev }); } catch (e) { /* offline: this browser still has it */ } writing = false; if (again) { again = false; push(); } }
(async () => {
  try {
    if (!window.claude || !window.claude.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
    doc = db.doc('data/users/' + id + '/save'); const s = await doc.get(); if (!s.exists && s.metadata && s.metadata.fromCache) return;
    const d = s.exists ? JSON.parse(s.data().json) : null; cloudOk = true;
    if (good(d) && d.rev > S.rev) { const take = () => { S = { ...blank(), ...d }; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* fine */ } applyOpt(); go('title'); }; if (screen === 'title' && !$('#modal.on')) take(); else ask('Found a newer save', 'You have played further on another device. Which journey do you want to keep?', [['Use the newer save', take], ['Keep this one', () => { S.rev = d.rev; save(); }]]); }
    else if (S.rev > (d ? d.rev : 0)) push();
  } catch (e) { /* keep playing from this browser */ }
})();
const applyOpt = () => { tr.use(S.opt.lang); Snd.set('sound', S.opt.sound); Snd.set('music', S.opt.music); };

// ---- modal
let onShut = null;
function modal(html, cls, shut) { const m = $('#modal'); m.className = 'on ' + (cls || ''); $('#card').innerHTML = html; $('#card').scrollTop = 0; onShut = shut || null; if (Play.view) Play.view.paused = !/over/.test(cls || ''); const b = $('#card .main'); if (b) b.focus({ preventScroll: true }); }
function shut() { $('#modal').className = ''; if (Play.view) Play.view.paused = false; }
function acts(list) { $('#card').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { Snd.fx('tap'); const f = list[b.dataset.a]; if (f) f(b); }); }
function ask(title, text, opts) { modal(`<h2>${tr(title)}</h2><p>${tr(text)}</p><div class="col">${opts.map((o, i) => `<button data-a="${i}" class="${i ? 'ghost' : 'main'}">${tr(o[0])}</button>`).join('')}</div>`, 'small'); acts(opts.map(o => () => { shut(); o[1] && o[1](); })); }
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal' && onShut) onShut(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#modal.on')) { if (onShut) onShut(); } else if (screen === 'level') pause(); } });
const closeBtn = () => '<button class="x" data-a="x" aria-label="' + tr('Close') + '">' + ic('close') + '</button>';

// ---- screens
let screen = 'title';
function go(n) {
  screen = n; document.body.dataset.screen = n; if (n !== 'level') Play.stop();
  if (n === 'title') { paintTitle(); Snd.music(S.run ? landOf() : 0); } if (n === 'map') { Snd.music(landOf()); drawMap(); setTimeout(pending, 350); }
}
const landOf = () => { const r = S.run; if (!r || r.node === null) return 0; const n = NODES[r.node]; return n.type === 'boss' ? Math.min(5, n.land + 1) : n.land; };
// The status bar takes its colour from here: theme-color in browsers, #edge in the installed iOS app.
let sky = ''; function edge(c) { if (c === sky) return; sky = c; document.documentElement.style.setProperty('--sky', c); $('meta[name=theme-color]').content = c; }
function scene(land, title) { edge(Art.PAL[land].sky[0]); const c = $('#bg'), d = Math.min(1.5, devicePixelRatio || 1); Art.scene(c, innerWidth, innerHeight, land, d, title ? { horizon: .5, sun: innerWidth > 800 ? .8 : .78, scale: Math.max(1, Math.min(1.5, innerWidth / 800)), clear: [innerWidth > 800 ? .72 : .5, innerWidth > 800 ? 230 : 150] } : { horizon: .3 }); }
function paintTitle() {
  scene(0, true); const lit = Object.keys(S.lit).length, r = S.run; $('#hero').innerHTML = Art.catFull('');
  $('#tmenu').innerHTML = (r ? `<button class="main big" data-a="go">${tr('Continue')}</button><p class="sub">${tr('{land}, {n} {n|heart|hearts} left', { land: tr(LANDS[landOf()].name), n: r.hearts })}</p>` : `<button class="main big" data-a="new">${S.stats.runs ? tr('New journey') : tr('Set out')}</button>`) + `<div class="row">${S.stats.runs || S.embers ? `<button class="alt" data-a="den">${ic('flame')}${tr('Skills')}</button>` : ''}<button class="alt" data-a="help">${ic('book')}${tr('Guide')}</button><button class="alt" data-a="opt">${ic('gear')}${tr('Settings')}</button></div>` + (lit ? `<div class="litbar"><i style="width:${lit / 1.5}%"></i><span>${tr('{n} of 150 lanterns lit', { n: lit })}</span></div>` : '');
  $('#tmenu').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { Snd.init(); Snd.fx('tap'); ({ go: () => go('map'), new: () => newRun(), den, help: () => guide(), opt: settings })[b.dataset.a](); });
}

// ---- runs
function newRun() {
  const start = n => {
    S.night = n; S.stats.runs++; const max = 3 + (S.skills.heart || 0); S.run = { node: null, path: [], hearts: max, max, coins: 0, charms: [], wind: {}, embers: 0, levels: 0, pend: [], night: n };
    if (S.skills.bag === 1) addCharm(pick(CHARMS).id); if (S.skills.bag > 1) S.run.pend.push({ k: 'charm', why: 'Packed bag' }); save(); go('map');
  };
  if (!S.maxNight) return start(0);
  modal(`${closeBtn()}<h2>${tr('How dark is the road?')}</h2><p>${tr('Each shade of night takes one move from every level and adds 20% more embers.')}</p><div class="nights">${Array.from({ length: S.maxNight + 1 }, (_, i) => `<button data-a="${i}" class="${i === S.maxNight ? 'main' : 'alt'}">${i ? tr('Night {n}', { n: i }) : tr('Daylight')}</button>`).join('')}</div>`, '', shut);
  const a = { x: shut }; for (let i = 0; i <= S.maxNight; i++) a[i] = () => { shut(); start(i); }; acts(a);
}
const has = id => S.run && S.run.charms.includes(id);
function addCharm(id) { const r = S.run; r.charms.push(id); if (id === 'thermos') { r.max++; r.hearts++; } }
const heal = n => { S.run.hearts = Math.min(S.run.max, S.run.hearts + n); };
const pool = n => { const a = CHARMS.filter(c => !has(c.id)).map(c => c.id), o = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return o; };
const options = () => S.run.node === null ? NODES.slice(0, 3).map(n => n.id) : NODES[S.run.node].next;
function arrive(id) { S.run.node = id; S.run.path.push(id); }
function pending() { // rewards still to be claimed
  if (screen !== 'map' || !S.run || $('#modal.on')) return; const p = S.run.pend[0]; if (!p) { if (S.run.done) victory(); return; }
  const next = () => { S.run.pend.shift(); save(); shut(); drawHud(); setTimeout(pending, 200); };
  if (p.k === 'charm') { if (!p.of) { p.of = pool(S.skills.eye ? 4 : 3); save(); } if (!p.of.length) { S.embers += 40; return next(); } choose(p.why || 'Choose a charm', p.of, id => { addCharm(id); next(); }, next); }
  if (p.k === 'trick') { const t = TRICKS.find(x => x.id === p.id); Snd.fx('learn'); modal(`<div class="medal t">${ic(t.icon)}</div><h2>${tr('New trick: {name}', { name: tr(t.name) })}</h2><p>${tr(t.text)}</p><p class="keep">${tr('This trick is yours for good, on every journey.')}</p><button class="main" data-a="0">${tr('Wonderful')}</button>`, 'small shine'); acts([next]); }
}
function charmCard(id, a, extra) { const c = charm(id); return `<button class="charm" data-a="${a}"><span class="cic">${ic(c.icon)}</span><b>${tr(c.name)}</b><span>${tr(c.text)}</span>${extra || ''}</button>`; }
function choose(title, ids, f, skip) { Snd.fx('learn'); modal(`<h2>${tr(title)}</h2><p>${tr('Charms last until this journey ends.')}</p><div class="charms n${ids.length}">${ids.map((id, i) => charmCard(id, i)).join('')}</div><button class="ghost" data-a="s">${tr('Take none')}</button>`, 'wide'); const a = { s: skip }; ids.forEach((id, i) => a[i] = () => { Snd.fx('make'); f(id); }); acts(a); }

// ---- world map
const LH = 11 * 112 + 190, TOP = 44, BASE = 200; let MW = 0, HT = 0, sel = null;
const npos = n => { const c = Math.min(165, MW * .27); return { x: MW / 2 + (n.col - 1 + n.dx) * c, y: 150 + n.row * 112 + n.dy * 60 + (n.type === 'boss' ? 22 : 0) }; }; // y counts up from the foot of the land
const ypix = n => HT - BASE - (n.land * LH + npos(n).y);
const NIC = { hard: 'claw', camp: 'tent', shop: 'shop', shrine: 'shrine', level: 'lantern' };
function drawMap() {
  const w = $('#world'), sc = $('#scroll'); MW = sc.clientWidth; HT = 6 * LH + 190 + BASE; w.style.height = HT + 'px'; sel = null; sheet();
  const P5 = Art.PAL[5]; w.style.background = `linear-gradient(${P5.sky[0]},${P5.hills[0]} 260px)`; let h = '';
  for (let l = 5; l >= 0; l--) h += `<canvas class="land" id="land${l}" style="top:${HT - BASE - (l + 1) * LH - TOP}px;height:${LH + TOP + (l ? 0 : BASE)}px;z-index:${6 - l}"></canvas><div class="sign" style="top:${HT - BASE - l * LH - 74}px"><b>${tr(LANDS[l].name)}</b><span>${tr('{n} of 25 lanterns', { n: litIn(l) })}</span></div>`;
  h += '<svg id="trail" aria-hidden="true"></svg>'; const opts = S.run ? options() : [], r = S.run;
  for (const n of NODES) {
    const p = npos(n), y = ypix(n), lit = n.level && S.lit[n.level], st = [n.type, lit ? 'lit' : '', r && r.path.includes(n.id) ? 'past' : '', r && r.node === n.id ? 'here' : '', opts.includes(n.id) ? 'open' : ''].join(' ');
    const label = n.level ? tr.level(levelDef(n.level)) : tr(TXT[n.type][0]);
    h += `<button class="node ${st}" id="n${n.id}" style="left:${p.x}px;top:${y}px" aria-label="${opts.includes(n.id) ? tr('{name}, open', { name: label }) : label}">${n.type === 'boss' ? Art.boss(n.land) : ic(NIC[n.type])}${lit ? `<em>${'<i></i>'.repeat(lit)}</em>` : ''}</button>`;
  }
  h += `<div id="token">${Art.catFull('')}</div>`; w.innerHTML = h; NODES.forEach(n => $('#n' + n.id).onclick = () => { Snd.init(); Snd.fx('tap'); sel = n.id; mark(); });
  $('#rail').innerHTML = LANDS.map((L, l) => `<button data-l="${l}" title="${tr(L.name)}" aria-label="${tr('Look at {land}', { land: tr(L.name) })}" style="background:${Art.PAL[l].hills[1]};border-color:${Art.PAL[l].hills[3]}"></button>`).reverse().join(''); $('#rail').querySelectorAll('button').forEach(b => b.onclick = () => { sc.scrollTo({ top: HT - BASE - (+b.dataset.l) * LH - sc.clientHeight + 30, behavior: 'smooth' }); });
  const at = r && r.node !== null ? NODES[r.node] : null; place(at); sc.scrollTop = (at ? ypix(at) : HT - BASE - 60) - sc.clientHeight * .62; painted.clear(); paintLands(); trail(); drawHud();
}
const litIn = l => NODES.filter(n => n.land === l && n.level && S.lit[n.level]).length;
function place(n) { const t = $('#token'); if (n) { const p = npos(n); t.style.left = p.x + 'px'; t.style.top = ypix(n) - 14 + 'px'; } else { t.style.left = MW / 2 + 'px'; t.style.top = HT - BASE - 88 + 'px'; } }
const painted = new Set();
function paintLands() {
  if (screen !== 'map') return; const sc = $('#scroll'); edge(Art.PAL[Math.max(0, Math.min(5, Math.floor((HT - BASE - sc.scrollTop) / LH)))].hills[1]);
  const a = sc.scrollTop - 250, b = a + sc.clientHeight + 500; for (let l = 0; l < 6; l++) {
    const t = HT - BASE - (l + 1) * LH - TOP, vis = t < b && t + LH + TOP > a, c = $('#land' + l); if (!c) return;
    if (vis && !painted.has(l)) { painted.add(l); const loc = n => ({ x: npos(n).x, y: LH - npos(n).y - (n.land - l) * LH }), mine = NODES.filter(n => n.land === l), ed = []; NODES.forEach(n => n.next.forEach(m => { if (n.land === l || NODES[m].land === l) ed.push([loc(n), loc(NODES[m])]); })); if (l === 0) mine.filter(n => n.row === 0).forEach(n => ed.push([{ x: MW / 2, y: LH - 40 }, loc(n)])); Art.mapLand(c, MW, LH + (l ? 0 : BASE), l, Math.min(MW > 1100 ? 1.25 : 1.6, devicePixelRatio || 1), mine.map(loc).concat([{ x: MW / 2, y: LH - 50 }]), ed, TOP); }
    if (!vis && painted.has(l)) { painted.delete(l); c.width = c.height = 0; }
  }
}
$('#scroll').addEventListener('scroll', () => requestAnimationFrame(paintLands), { passive: true });
function trail() {
  const s = $('#trail'); s.setAttribute('viewBox', `0 0 ${MW} ${HT}`); s.style.height = HT + 'px'; if (!S.run) return; let d = ''; const cur = (a, b) => { const m = (a.y + b.y) / 2; return `M${a.x} ${a.y}C${a.x} ${m} ${b.x} ${m} ${b.x} ${b.y}`; }, pt = n => n ? { x: npos(n).x, y: ypix(n) } : { x: MW / 2, y: HT - BASE - 80 };
  const p = [null, ...S.run.path.map(i => NODES[i])]; for (let i = 1; i < p.length; i++) d += `<path class="walked" d="${cur(pt(p[i - 1]), pt(p[i]))}"/>`; const h = S.run.node === null ? null : NODES[S.run.node]; options().forEach(i => d += `<path class="ahead" d="${cur(pt(h), pt(NODES[i]))}"/>`); s.innerHTML = d;
}
function drawHud() {
  const r = S.run; $('#hud').innerHTML = (r ? `<div class="hearts" aria-label="${tr('{n} of {max} hearts', { n: r.hearts, max: r.max })}">${innerWidth < 560 ? `${ic('heart')}<b>${r.hearts}/${r.max}</b>` : Array.from({ length: r.max }, (_, i) => `<span class="${i < r.hearts ? '' : 'off'}">${ic('heart')}</span>`).join('')}</div><div class="pill gold">${ic('coin')}<b>${r.coins}</b></div>` : '') + `<div class="pill ember">${ic('ember')}<b>${S.embers}</b></div><span class="gap"></span>` +
    (r ? `<button class="rb" data-a="bag" aria-label="${tr('Charms')}">${ic('bag')}<sub>${r.charms.length}</sub></button>` : '') + `<button class="rb ${canBuy() ? 'dot' : ''}" data-a="den" aria-label="${tr('Skills')}">${ic('flame')}</button><button class="rb" data-a="menu" aria-label="${tr('Menu')}">${ic('gear')}</button>`;
  $('#hud').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { Snd.init(); Snd.fx('tap'); ({ bag, den, menu: settings })[b.dataset.a](); });
}
function mark() { document.querySelectorAll('.node.sel').forEach(e => e.classList.remove('sel')); if (sel !== null) $('#n' + sel).classList.add('sel'); sheet(); if (sel !== null) { const sc = $('#scroll'), over = $('#n' + sel).getBoundingClientRect().bottom + 24 - (innerHeight - $('#sheet').offsetHeight - 14); if (over > 0) sc.scrollBy({ top: over, behavior: 'smooth' }); } }
const goalRow = d => `<div class="gl">${d.goals.map(g => { const [k, name] = Play.GOAL[g.t](g); const n = g.t === 'gem' && has('honey') ? Math.ceil(g.n * .88) : g.t === 'acorn' && has('feather') ? Math.max(1, g.n - 1) : g.n; return `<span>${k ? `<img alt="" src="${Art.img(k, 64)}">` : ''}${name}${n ? ` <b>${n}</b>` : ''}</span>`; }).join('')}</div>`;
const NEWS = { moss: ['moss1', 'Moss', 'Make matches on top of it to clear it. Flowering moss needs two.'], crates: ['crate1', 'Crates', 'Match next to a crate to break it. Iron bands take extra hits.'], ice: ['ice', 'Ice', 'Frozen gems can’t move. Include one in a match to free it.'], acorn: ['acorn', 'Acorns', 'Clear the gems below so the acorn drops to the arrows.'], vines: ['vine', 'Vines', 'Cut one next to a match every turn, or they spread.'], fuses: ['g0', 'Fuse gems', 'Match them before the number runs out, or lose 2 moves.'], boss: [null, 'Guardians', 'Every gem you clear hurts them. Their weak colour hurts double. Watch the strike counter.'], power: ['b2', 'Power gems', 'Line up 4 for a beam, make a square for a firefly, an L or T for a burst, and 5 for a prism.'] };
const news = d => ['moss', 'crates', 'ice', 'vines'].filter(k => Object.keys(d[k]).length).concat(d.goals.some(g => g.t === 'acorn') ? ['acorn'] : [], d.fuses || (d.boss && d.boss.kind === 5) ? ['fuses'] : [], d.boss ? ['boss'] : [], d.n > 1 && !d.boss ? ['power'] : []).filter(k => !S.seen[k]);
const TXT = { camp: ['Camp', 'Rest by the fire to heal, or tend it for embers.'], shop: ['Merchant', 'Spend coins on charms and hearts.'], shrine: ['Shrine', 'Something is waiting here. It could go either way.'] };
function sheet() {
  const e = $('#sheet'); if (sel === null) { const none = S.run && S.run.node === null; e.className = none ? 'on hint' : ''; e.innerHTML = none ? `<p>${tr('Pick a lantern to begin.')}</p>` : ''; return; }
  const n = NODES[sel], open = S.run && options().includes(sel), r = S.run; let h;
  if (n.level) { const d = levelDef(n.level), lit = S.lit[n.level], m = Math.max(5, d.moves - (r ? r.night || 0 : 0)) + (S.skills.paws || 0) + (has('hour') ? 2 : 0);
    h = `<div class="stop">${n.type === 'boss' ? `<div class="pic">${Art.boss(n.land)}</div>` : ''}<div><h3>${tr.level(d)}</h3><p class="meta">${n.type === 'boss' ? tr('Guardian of {land}', { land: tr(LANDS[n.land].name) }) : n.type === 'hard' ? tr('Level {n}, hard: beat it to win a charm', { n: n.level }) : tr('Level {n}', { n: n.level })}. ${lit ? tr('Lantern lit') : tr('New lantern: extra embers')}</p>${goalRow(d)}</div><div class="mv"><b>${m}</b>${tr('moves')}</div></div>`;
    const nw = open ? news(d)[0] : 0; if (nw) h += `<div class="news">${NEWS[nw][0] ? `<img alt="" src="${Art.img(NEWS[nw][0], 64)}">` : ''}<p><b>${tr('New: {name}.', { name: tr(NEWS[nw][1]) })}</b> ${tr(NEWS[nw][2])}</p></div>`;
  } else h = `<h3>${tr(TXT[n.type][0])}</h3><p class="meta">${tr(TXT[n.type][1])}</p>`;
  h += open ? `<button class="main" id="gob">${n.level ? tr('Play') : tr('Go in')}</button>` : `<p class="far">${!r ? tr('Start a journey to walk here.') : r.path.includes(sel) ? tr('You have passed this spot on this journey.') : tr('The road doesn’t reach here from where you stand.')}</p>`; e.className = 'on'; e.innerHTML = h; if (open) $('#gob').onclick = () => { Snd.init(); walk(n); };
}
$('#scroll').addEventListener('click', e => { if (!e.target.closest('.node')) { sel = null; mark(); } });
let walking = false; function walk(n) { if (walking) return; walking = true; $('#sheet').className = ''; place(n); $('#token').classList.add('walk'); for (let i = 0; i < 4; i++) setTimeout(() => Snd.fx('step'), i * 150); setTimeout(() => { walking = false; const t = $('#token'); if (t) t.classList.remove('walk'); if (n.level) playLevel(n); else ({ camp, shop, shrine })[n.type](n); }, 680); }
const leave = n => { arrive(n.id); save(); shut(); drawMap(); setTimeout(pending, 200); };

// ---- stops
function camp(n) { const k = 1 + (S.skills.rest ? 1 : 0), em = 10 + n.land * 4; modal(`<div class="medal c">${ic('tent')}</div><h2>${tr('Camp')}</h2><p>${tr('The fire is low and the night is quiet.')}</p><div class="two"><button data-a="0" class="pickb">${ic('heart')}<b>${tr('Sleep')}</b><span>${tr('Heal {n} {n|heart|hearts}', { n: k })}</span></button><button data-a="1" class="pickb">${ic('ember')}<b>${tr('Tend the fire')}</b><span>${tr('Gain {em} embers', { em })}</span></button></div>`, 'small'); acts([() => { heal(k); Snd.fx('heal'); leave(n); }, () => { gain(em); Snd.fx('coin'); leave(n); }]); }
const gain = n => { S.embers += n; S.run.embers += n; };
function shop(n) {
  const r = S.run; if (!r.shop || r.shop.id !== n.id) { r.shop = { id: n.id, of: pool(3), again: 0 }; save(); } const off = S.skills.haggle ? .75 : 1, price = () => Math.round((55 + r.charms.length * 10) * off), hp = Math.round(40 * off), rp = Math.round((12 + r.shop.again * 10) * off);
  const draw = () => { modal(`<h2>${tr('The merchant')}</h2><p>${tr('“Honest prices, mostly.” You have <b>{n}</b> {n|coin|coins}.', { n: r.coins })}</p><div class="charms n3">${r.shop.of.map((id, i) => id ? charmCard(id, i, `<em class="${r.coins < price() ? 'no' : ''}">${tr('{n} coins', { n: price() })}</em>`) : `<div class="charm gone">${tr('Sold')}</div>`).join('')}</div><div class="row"><button class="alt" data-a="h" ${r.coins < hp || r.hearts >= r.max ? 'disabled' : ''}>${tr('Heal a heart, {n}', { n: hp })}</button><button class="alt" data-a="r" ${r.coins < rp ? 'disabled' : ''}>${tr('New stock, {n}', { n: rp })}</button></div><button class="main" data-a="x">${tr('Walk on')}</button>`, 'wide');
    const a = { x: () => { r.shop = null; leave(n); }, h: () => { r.coins -= hp; heal(1); Snd.fx('heal'); save(); draw(); }, r: () => { r.coins -= rp; r.shop.again++; r.shop.of = pool(3); save(); shop(n); } }; r.shop.of.forEach((id, i) => a[i] = () => { const c = price(); if (r.coins < c) return Snd.fx('bad'); r.coins -= c; addCharm(id); r.shop.of[i] = null; Snd.fx('coin'); save(); draw(); }); acts(a); }; draw();
}
function shrine(n) {
  const r = S.run, done = t => { save(); modal(`<h2>${tr(t[0])}</h2><p>${tr(t[1], { em, ...t[2] })}</p><button class="main" data-a="0">${tr('Walk on')}</button>`, 'small'); acts([() => leave(n)]); }, em = 12 + n.land * 4;
  const E = [
    ['The stone cat', 'A mossy statue holds out a paw. There is room in it for a gift.', r.coins >= 25 && ['Give 25 coins', () => { r.coins -= 25; r.max++; r.hearts++; Snd.fx('heal'); return ['It smiles', 'Something warm settles in your chest. You have one more heart on this journey.']; }], ['Bow and move on', () => { gain(em); return ['A nod', 'You could swear it nodded back. {em} embers.']; }]],
    ['The wishing well', 'Deep down, something glitters.', r.coins >= 15 && ['Toss in 15 coins', () => { r.coins -= 15; if (Math.random() < .65) { r.pend.push({ k: 'charm', why: 'A wish granted' }); Snd.fx('learn'); return ['Splash!', 'The water glows. Something floats up for you.']; } return ['Splash', 'Only ripples. Perhaps next time.']; }], ['Drink the water', () => { heal(1); Snd.fx('heal'); return ['Cold and sweet', 'You heal 1 heart.']; }]],
    ['The magpie', 'A magpie eyes your bag. “Swap you,” it says.', r.charms.length > 0 && ['Swap a random charm', () => { const o = pick(r.charms.filter(c => c !== 'thermos').concat(r.charms.length === 1 ? r.charms : [])) || r.charms[0]; r.charms.splice(r.charms.indexOf(o), 1); r.pend.push({ k: 'charm', why: 'The magpie’s trade' }); return ['Done!', 'It flies off with your {charm} and drops something shiny.', { charm: esc(tr(charm(o).name).toLowerCase()) }]; }], ['Chase it off', () => { r.coins += 20; Snd.fx('coin'); return ['Squawk!', 'It drops 20 coins as it goes.']; }]],
    ['The frozen lantern', 'A lantern here has gone out. You could relight it from your own.', r.hearts > 1 && ['Give it a heart', () => { r.hearts--; r.pend.push({ k: 'charm', why: 'The lantern’s thanks' }); Snd.fx('learn'); return ['It catches', 'The light spreads down the road. Someone left a gift behind the glass.']; }], ['Scrape up the ashes', () => { gain(em); return ['Still warm', 'You gather {em} embers.']; }]],
    ['A sleeping bear', 'A bear snores beside a pile of coins.', ['Tiptoe closer', () => { if (Math.random() < .7) { r.coins += 45; Snd.fx('coin'); return ['Not a sound', 'You slip away with 45 coins.']; } if (r.hearts > 1) r.hearts--; Snd.fx('hurt'); return ['Snap!', 'A twig. You run, and leave a heart’s worth of courage behind.']; }], ['Let it sleep', () => { gain(em); return ['Kindness', 'Embers drift from its campfire: {em} for you.']; }]]
  ], v = E[(n.id * 7 + S.stats.runs * 3) % E.length], o = [v[2], v[3]].filter(Boolean);
  modal(`<div class="medal s">${ic('shrine')}</div><h2>${tr(v[0])}</h2><p>${tr(v[1])}</p><div class="col">${o.map((x, i) => `<button class="${i ? 'alt' : 'main'}" data-a="${i}">${tr(x[0])}</button>`).join('')}</div>`, 'small'); acts(o.map(x => () => done(x[1]())));
}

// ---- a level
function playLevel(n) {
  const r = S.run, base = levelDef(n.level), def = { ...base, moves: Math.max(5, base.moves - (r.night || 0)) }, wind = S.skills.wind || 0, fresh = news(base); fresh.slice(0, 1).forEach(k => S.seen[k] = 1);
  const bg = () => scene(n.land); go('level'); bg(); shut(); Snd.music(n.land); const use = S.use.slice(0, Data.slots(S.skills)); const first = S.stats.levels < 4 && !S.seen['tip' + S.stats.levels];
  const v = Play.start({ def, mods: Data.mods(S.skills, r.charms, def), tricks: use.map(id => { const t = TRICKS.find(x => x.id === id); return S.skills.master && t.up ? { ...t, text: t.up } : t; }), ready: (S.skills.ready || 0) * .35, rate: Data.chargeRate(S.skills, r.charms), wind: wind ? wind * 2 + 1 : 0, windUsed: !!r.wind[n.land], onWind: () => { r.wind[n.land] = 1; save(); }, onEnd: (w, left, luck) => w ? won(n, def, left, v.b.startMoves, luck) : lost(n) });
  if (first) { const k = S.stats.levels, T = ['Swap two neighbours to line up 3 gems of one colour.', 'Line up 4 or make a square to create a power gem. Swap it to set it off.', 'Tap your trick when its ring is full. It costs no move.', 'Swap two power gems together for something bigger.'][k]; v.eager = k === 0; v.onReady = () => Play.tip(tr(T)); let c = 0; v.onTurn = () => { if (++c === 3) { Play.tip(''); v.eager = false; S.seen['tip' + k] = 1; save(); } }; }
}
function won(n, def, left, total, luck) {
  const r = S.run, first = !S.lit[n.level], w = Data.reward(def, left, total, first, S.skills, r.charms, r.night); S.lit[n.level] = Math.max(S.lit[n.level] || 0, w.stars); r.coins += w.coins + luck.coins; gain(w.embers); r.levels++; S.stats.levels++; S.stats.best = Math.max(S.stats.best, n.land * 9 + Math.ceil((n.row + 1) * 9 / 11)); arrive(n.id);
  if (def.boss) { if (S.skills.home) r.hearts = r.max; const t = TRICKS.find(t => t.from === n.land); if (t && !S.tricks.includes(t.id)) { S.tricks.push(t.id); if (S.use.length < Data.slots(S.skills)) S.use.push(t.id); r.pend.push({ k: 'trick', id: t.id }); } if (n.land === 5) r.done = true; }
  if ((def.boss && !r.done) || def.hard) r.pend.push({ k: 'charm', why: def.boss ? 'The guardian’s gift' : 'A charm for your courage' }); save();
  modal(`<div class="stars">${[0, 1, 2].map(i => `<span class="${i < w.stars ? 'on' : ''}" style="--d:${i * .16}s">${ic('star')}</span>`).join('')}</div><h2>${def.boss ? tr('{name} bows to you', { name: tr.level(def) }) : tr('{name} is lit', { name: tr.level(def) })}</h2><div class="loot"><span class="gold">${ic('coin')}<b>+${w.coins}</b>${tr('coins')}</span><span class="ember">${ic('ember')}<b>+${w.embers}</b>${tr('embers')}</span></div>${luck.coins ? `<p class="lucky">${ic('coin')}<span><b>${tr('Lucky finish: +{n} {n|coin|coins}', { n: luck.coins })}</b>${tr('{n} {n|chain|chains} after the lantern was lit', { n: luck.chains })}</span></p>` : ''}${first ? `<p class="keep">${tr('First time lit: bonus embers included.')}</p>` : ''}<button class="main" data-a="0">${tr('Onward')}</button>`, 'small over shine');
  for (let i = 0; i < w.stars; i++) setTimeout(() => Snd.fx('star', i), 200 + i * 160); acts([() => { shut(); go('map'); }]);
}
function lost(n) {
  const r = S.run; r.hearts--; if (r.hearts <= 0 && has('phoenix')) { r.charms.splice(r.charms.indexOf('phoenix'), 1); r.hearts = 1; save(); modal(`<div class="medal t">${ic('flame')}</div><h2>${tr('The phoenix plume burns')}</h2><p>${tr('Your last heart relights. The plume is gone.')}</p><button class="main" data-a="0">${tr('Back to the road')}</button>`, 'small over'); Snd.fx('learn'); return acts([() => { shut(); go('map'); }]); }
  save(); if (r.hearts <= 0) return endRun(false);
  modal(`<div class="big-cat">${Art.cat('sad')}</div><h2>${tr('So close')}</h2><p>${tr('You lost a heart. <b>{n}</b> left on this journey.', { n: r.hearts })}</p><div class="col"><button class="main" data-a="0">${tr('Try again')}</button><button class="ghost" data-a="1">${tr('Back to the map')}</button></div>`, 'small over'); acts([() => { shut(); playLevel(n); }, () => { shut(); go('map'); }]);
}
function endRun() {
  const r = S.run, at = r.node === null ? tr(LANDS[0].name) : tr(LANDS[landOf()].name); S.run = null; save(); const c = r.charms.length;
  modal(`<div class="big-cat">${Art.cat('sad')}</div><h2>${tr('The lantern goes out')}</h2><p>${c ? tr('Your journey ended in {land} after {n} {n|level|levels} with {c} {c|charm|charms}. But you kept the embers.', { land: at, n: r.levels, c }) : tr('Your journey ended in {land} after {n} {n|level|levels}. But you kept the embers.', { land: at, n: r.levels })}</p><div class="loot"><span class="ember">${ic('ember')}<b>${r.embers}</b>${tr('gathered')}</span><span class="ember">${ic('flame')}<b>${S.embers}</b>${tr('to spend')}</span></div><p class="keep">${tr('Skills stay with you for every journey to come.')}</p><div class="col"><button class="main" data-a="0">${tr('Learn a skill')}</button><button class="ghost" data-a="1">${tr('Home')}</button></div>`, 'small over'); acts([() => { shut(); go('title'); den(); }, () => { shut(); go('title'); }]);
}
function victory() {
  const r = S.run, n = r.night || 0; S.stats.wins++; const up = n >= S.maxNight && n < 5; if (up) S.maxNight = n + 1; const bonus = 150 + n * 50; S.embers += bonus; S.run = null; save(); Snd.fx('win');
  modal(`<div class="big-cat full">${Art.catFull('joy')}</div><h2>${tr('The road is alight')}</h2><p>${tr('All six guardians have bowed, and the stars are back over the vale. You finished with {n} {n|heart|hearts} and {c} {c|charm|charms}.', { n: r.hearts, c: r.charms.length })}</p><div class="loot"><span class="ember">${ic('ember')}<b>+${bonus}</b>${tr('embers')}</span></div><p class="keep">${up ? tr('Night {n} is open: a harder road with more embers.', { n: n + 1 }) : ''} ${tr('{n} of 150 lanterns are lit.', { n: Object.keys(S.lit).length })}</p><button class="main" data-a="0">${tr('Home')}</button>`, 'shine'); acts([() => { shut(); go('title'); }]);
}
function pause() { const v = Play.view; if (!v || v.over) return; const r = S.run; modal(`${closeBtn()}<h2>${tr('Paused')}</h2>${goalRow(v.def)}${r.charms.length ? `<div class="minis">${r.charms.map(id => `<span title="${esc(tr(charm(id).text))}">${ic(charm(id).icon)}${tr(charm(id).name)}</span>`).join('')}</div>` : ''}${toggles()}<div class="col"><button class="main" data-a="x">${tr('Keep playing')}</button><button class="alt" data-a="h">${tr('Guide')}</button><button class="ghost" data-a="q">${tr('Give up this level (lose a heart)')}</button></div>`, 'small', shut); bindToggles(); acts({ x: shut, h: () => guide(pause), q: () => { shut(); Play.view.over = true; lost(NODES[v.def.node]); } }); }
$('#pauseb').onclick = pause;

// ---- charms, skills, guide, settings
function bag() { const r = S.run; modal(`${closeBtn()}<h2>${tr('Your charms')}</h2>${r.charms.length ? `<div class="list">${r.charms.map(id => `<div><span class="cic">${ic(charm(id).icon)}</span><p><b>${tr(charm(id).name)}</b>${tr(charm(id).text)}</p></div>`).join('')}</div>` : `<p>${tr('None yet. Beat a hard level or a guardian, or visit a merchant.')}</p>`}`, '', shut); acts({ x: shut }); }
const rank = s => S.skills[s.id] || 0, open = s => !s.need || S.skills[s.need], canBuy = () => SKILLS.some(s => open(s) && rank(s) < s.cost.length && S.embers >= s.cost[rank(s)]);
let picked = 'heart';
function den() {
  const s = SKILLS.find(x => x.id === picked), k = rank(s), max = k >= s.cost.length, slots = Data.slots(S.skills), shutDen = () => { shut(); if (screen === 'map') { drawHud(); sheet(); } else paintTitle(); };
  modal(`${closeBtn()}<header><h2>${tr('Skills')}</h2><div class="pill ember">${ic('ember')}<b>${S.embers}</b></div></header><p class="lead">${tr('Learned once, kept for every journey.')}</p><div class="tree">${BRANCHES.map(b => `<div style="--b:${b.color}"><h4>${tr(b.name)}</h4>${SKILLS.filter(x => x.b === b.id).map(x => { const r = rank(x), can = open(x) && r < x.cost.length && S.embers >= x.cost[r]; return `<button data-a="s:${x.id}" class="sk ${r ? 'got' : ''} ${r >= x.cost.length ? 'full' : ''} ${open(x) ? '' : 'shut'} ${can ? 'can' : ''} ${x.id === picked ? 'sel' : ''}" aria-label="${tr('{name}, rank {n} of {max}', { name: tr(x.name), n: r, max: x.cost.length })}">${ic(open(x) ? x.icon : 'lock')}<em>${x.cost.map((_, i) => `<i class="${i < r ? 'f' : ''}"></i>`).join('')}</em></button>`; }).join('')}</div>`).join('')}</div>
  <div class="detail"><div><h3>${tr(s.name)}</h3><p>${k ? s.text(k) : s.text(1)}${k && !max ? `<br><span>${tr('Next: {text}', { text: s.text(k + 1) })}</span>` : ''}</p></div>${max ? `<b class="ok">${tr('Mastered')}</b>` : open(s) ? `<button class="main" data-a="buy" ${S.embers < s.cost[k] ? 'disabled' : ''}>${ic('ember')}${s.cost[k]}</button>` : `<b class="ok">${tr('Needs {name}', { name: tr(SKILLS.find(x => x.id === s.need).name) })}</b>`}</div>
  <h3>${tr('Tricks')} <small>${slots > 1 ? tr('carry {n}', { n: slots }) : tr('carry one')}</small></h3><div class="tl">${TRICKS.map(t => { const own = S.tricks.includes(t.id); return `<button data-a="t:${t.id}" class="${own ? '' : 'shut'} ${S.use.slice(0, slots).includes(t.id) ? 'on' : ''}" ${own ? '' : 'disabled'}>${ic(own ? t.icon : 'lock')}<p><b>${own ? tr(t.name) : tr('Unknown trick')}</b>${own ? tr((S.skills.master && t.up) || t.text) : tr('Taught by {name}.', { name: tr(LANDS[t.from].guardian).replace(/^The /, 'the ') })}</p></button>`; }).join('')}</div>`, 'wide den', shutDen);
  const a = { x: shutDen, buy: () => { if (S.embers < s.cost[k]) return; S.embers -= s.cost[k]; S.skills[s.id] = k + 1; if (s.id === 'heart' && S.run) { S.run.max++; S.run.hearts++; } const free = S.tricks.find(t => !S.use.includes(t)); if (/^tail/.test(s.id) && free && S.use.length < Data.slots(S.skills)) S.use.push(free); save(); Snd.fx('learn'); redo(); } };
  const redo = () => { const y = $('#card').scrollTop; den(); $('#card').scrollTop = y; }; SKILLS.forEach(x => a['s:' + x.id] = () => { picked = x.id; redo(); });
  TRICKS.forEach(t => a['t:' + t.id] = () => { S.use = S.use.slice(0, slots); if (S.use.includes(t.id)) { if (S.use.length > 1) S.use = S.use.filter(x => x !== t.id); } else { if (S.use.length >= slots) S.use.shift(); S.use.push(t.id); } save(); redo(); }); acts(a);
}
function guide(back) {
  const f = back || shut, row = (k, n, t) => `<div><img alt="" src="${Art.img(k, 88)}"><p><b>${tr(n)}</b>${tr(t)}</p></div>`;
  modal(`${closeBtn()}<h2>${tr('Guide')}</h2><p>${tr('Swap neighbouring gems to line up 3 or more. Meet every goal before you run out of moves. A failed level costs a heart, and losing your last heart ends the journey. Embers, skills, and tricks are always yours to keep.')}</p>
  <h3>${tr('Power gems')}</h3><div class="list">${row('h0', 'Beam', 'Line up 4. Clears a row or a column.')}${row('f1', 'Firefly', 'Make a 2 by 2 square. Flies to whatever you need most.')}${row('b2', 'Burst', 'Match an L or a T. Blasts everything around it.')}${row('p', 'Prism', 'Line up 5. Swap it with a gem to clear that whole colour.')}</div><p>${tr('Swap a power gem with anything to set it off, or double-tap it. Swap two together to combine them.')}</p><p>${tr('Chains that keep going after you meet the goals are a lucky finish. Each one pays coins, and long streaks pay more.')}</p>
  <h3>${tr('On the road')}</h3><div class="list">${['moss', 'crates', 'ice', 'acorn', 'vines', 'fuses'].map(k => row(k === 'fuses' ? 'g0' : NEWS[k][0], NEWS[k][1], NEWS[k][2])).join('')}</div>
  <h3>${tr('On the map')}</h3><div class="list ics">${[['lantern', 'Lantern', 'A level. The first time you light one, you earn extra embers.'], ['claw', 'Hard level', 'Two goals at once. Win to choose a charm.'], ['tent', 'Camp', 'Heal, or gather embers.'], ['shop', 'Merchant', 'Buy charms and hearts with coins.'], ['shrine', 'Shrine', 'A small story with a choice.']].map(([i, n, t]) => `<div><span class="cic">${ic(i)}</span><p><b>${tr(n)}</b>${tr(t)}</p></div>`).join('')}</div><p class="keys">${tr('Keyboard: arrows move, Enter selects, then an arrow swaps. 1 to 3 use tricks. Esc pauses.')}</p><button class="main" data-a="x">${tr('Got it')}</button>`, 'wide', f); acts({ x: f });
}
const optName = k => k === 'sound' ? (S.opt.sound ? tr('Sound on') : tr('Sound off')) : (S.opt.music ? tr('Music on') : tr('Music off'));
const toggles = () => `<div class="row tg"><button class="alt ${S.opt.sound ? 'on' : ''}" id="osound" aria-pressed="${S.opt.sound}">${optName('sound')}</button><button class="alt ${S.opt.music ? 'on' : ''}" id="omusic" aria-pressed="${S.opt.music}">${optName('music')}</button></div>`;
function bindToggles() { ['sound', 'music'].forEach(k => { const b = $('#o' + k); b.onclick = () => { Snd.init(); S.opt[k] = !S.opt[k]; save(); applyOpt(); b.textContent = optName(k); b.classList.toggle('on', S.opt[k]); b.setAttribute('aria-pressed', S.opt[k]); Snd.fx('tap'); }; }); }
function settings() {
  const m = screen === 'map', st = S.stats; modal(`${closeBtn()}<h2>${tr('Settings')}</h2>${toggles()}<div class="row tg" role="group" aria-label="${tr('Language')}">${Object.entries(tr.langs).map(([l, L]) => `<button class="alt ${l === tr.lang ? 'on' : ''}" data-a="l:${l}" lang="${l}" aria-pressed="${l === tr.lang}">${L.name}</button>`).join('')}</div><dl><div><dt>${tr('Journeys')}</dt><dd>${st.runs}</dd></div><div><dt>${tr('Roads finished')}</dt><dd>${st.wins}</dd></div><div><dt>${tr('Lanterns lit')}</dt><dd>${tr('{n} of 150', { n: Object.keys(S.lit).length })}</dd></div><div><dt>${tr('Three-star levels')}</dt><dd>${Object.values(S.lit).filter(x => x === 3).length}</dd></div></dl><div class="col">${m ? `<button class="main" data-a="t">${tr('Title screen')}</button><button class="alt" data-a="g">${tr('Guide')}</button>` : ''}${S.run ? `<button class="ghost" data-a="e">${tr('End this journey')}</button>` : ''}<button class="ghost" data-a="r">${tr('Erase everything')}</button></div>`, 'small', shut); bindToggles();
  const a = {}; Object.keys(tr.langs).forEach(l => a['l:' + l] = () => { S.opt.lang = l; save(); applyOpt(); if (m) drawMap(); else paintTitle(); settings(); });
  acts({ ...a, x: shut, t: () => { shut(); go('title'); }, g: () => guide(settings), e: () => ask('End this journey?', 'You keep your embers, skills, and tricks. Charms and coins are lost.', [['Keep going', null], ['End it', endRun]]), r: () => ask('Erase everything?', 'Every skill, trick, and lantern will be gone. This can’t be undone.', [['Keep my save', null], ['Erase it all', () => { const v = S.rev, l = S.opt.lang; S = blank(); S.rev = v; S.opt.lang = l; save(); applyOpt(); go('title'); }]]) });
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (screen === 'title') paintTitle(); if (screen === 'map') { const m = $('#modal.on'); if ($('#scroll').clientWidth !== MW) drawMap(); if (!m) pending(); } if (screen === 'level' && Play.view) scene(Play.view.def.land); }, 180); });
addEventListener('pointerdown', () => Snd.init(), { capture: true }); document.addEventListener('visibilitychange', () => { document.hidden ? Snd.hush() : Snd.wake(); if (document.hidden && cloudOk) push(); });
window.Game = { get S() { return S; }, go, save, playLevel, won, NODES };
applyOpt(); go('title');
// Not on localhost, where cached files would hide edits. Use http://127.0.0.1 to test offline play.
if (navigator.serviceWorker && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if (document.fonts && document.fonts.load) document.fonts.load('900 30px Grandstander').catch(() => {});
})();
