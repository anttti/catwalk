/* Catwalk: the board on screen. Takes phases from the engine and animates them. */
(function (root) {
'use strict';
const $ = s => document.querySelector(s), TAU = Math.PI * 2, { Art, Snd, Data } = root;
const GC = Art.GEMS.map(g => g.c), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const E = { out: t => 1 - (1 - t) ** 3, in: t => t * t, io: t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: t => t };
let cv, g, dpr = 1, W = 0, H = 0, V = null, raf = 0, prev = 0;

class View {
  constructor(o) {
    Object.assign(this, o); this.b = new root.Board(o.def, o.mods); this.S = new Map(); this.tw = []; this.q = []; this.parts = []; this.fl = []; this.t = 0; this.speed = 1; this.busy = true; this.idle = 0; this.shake = 0; this.sel = -1; this.cur = -1; this.moss = [...this.b.moss]; this.texts = [];
    this.goalV = this.b.goals.map(x => x.left); this.charge = this.tricks.map(() => Math.min(1, o.ready || 0)); this.luckV = 0; this.aim = null; this.windUsed = o.windUsed; this.amb = [];
    this.b.g.forEach((p, i) => { if (p) { const s = this.add(p, i); s.y -= 9 + (i % this.b.w) * .3; } });
  }
  rc(i) { return [Math.floor(i / this.b.w), i % this.b.w]; }
  add(p, i) { const [r, c] = this.rc(i), s = { id: p.id, p: { ...p }, x: c, y: r, sc: 1, al: 1, rot: 0, sq: 0 }; this.S.set(p.id, s); return s; }
  tween(o, to, dur, ease, done, wait) { const k = {}; for (const n in to) k[n] = [0, to[n]]; this.tw.push({ o, k, t0: this.t + (wait || 0), dur, ease: ease || E.out, done, fresh: true }); }
  at(ms, f) { this.q.push([this.t + ms, f]); }
  wait(ms) { return new Promise(r => this.at(ms, r)); }
  layout() {
    const r = $('#slot').getBoundingClientRect(), b = this.b, pad = 14; this.cs = Math.floor(Math.min((r.width - pad * 2) / b.w, (r.height - pad * 2) / b.h, 92) * 2) / 2; this.ox = r.left + (r.width - this.cs * b.w) / 2; this.oy = r.top + (r.height - this.cs * b.h) / 2; this.board = null; this.pos = null;
  }
  px(x, y) { return [this.ox + (x + .5) * this.cs, this.oy + (y + .5) * this.cs]; }
  hit(e) { const c = Math.floor((e.clientX - this.ox) / this.cs), r = Math.floor((e.clientY - this.oy) / this.cs); const i = this.b.idx(r, c); return i >= 0 && !this.b.hole[i] ? i : -1; }
  // ---- effects
  puff(i, col, n, pw) { if (calm) n = Math.ceil(n / 3); const [r, c] = typeof i === 'number' ? this.rc(i) : i, [x, y] = this.px(c, r); for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = (.6 + Math.random()) * (pw || 1) * this.cs * 3.4; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - this.cs * 1.6, g: this.cs * 15, life: .45 + Math.random() * .35, t: 0, r: this.cs * (.05 + Math.random() * .085), c: Math.random() < .3 ? '#fff' : col, rot: Math.random() * 6, vr: (Math.random() - .5) * 14 }); } if (this.parts.length > 420) this.parts.splice(0, this.parts.length - 420); }
  glow(i, col, size, life) { const [r, c] = this.rc(i), [x, y] = this.px(c, r); this.parts.push({ x, y, vx: 0, vy: 0, g: 0, life: life || .3, t: 0, r: this.cs * size, c: col, glow: 1 }); }
  text(s, x, y, size, col) { this.texts.push({ s, x, y, t: 0, size, col: col || '#fff' }); }
  jolt(n) { if (!calm) this.shake = Math.max(this.shake, n); }
  target(sel) { if (!this.pos) this.pos = {}; if (!this.pos[sel]) { const e = $(sel); if (!e) return null; const r = e.getBoundingClientRect(); this.pos[sel] = [r.left + r.width / 2, r.top + r.height / 2]; } return this.pos[sel]; }
  send(key, i, sel, done) { const to = this.target(sel); if (!to) return done && done(); const [r, c] = this.rc(i), [x, y] = this.px(c, r); this.fl.push({ key, x, y, x0: x, y0: y, x1: to[0], y1: to[1], bx: (Math.random() - .5) * this.cs * 5, t: 0, d: .5 + Math.random() * .14, done, size: this.cs * .62 }); }
  bumpGoal(k) { if (this.goalV[k] > 0) { this.goalV[k]--; const e = $('#g' + k + ' b'); if (e) { e.textContent = this.goalV[k] || ''; e.parentNode.classList.toggle('done', !this.goalV[k]); bump(e.parentNode); } } }
  // counters tick down as pieces fly in; showGoals() squares them with the board afterwards
  showGoals(only) { this.b.goals.forEach((x, k) => { if ((only && x.t !== only) || x.t === 'boss' || this.goalV[k] === x.left) return; this.goalV[k] = x.left; const e = $('#g' + k + ' b'); if (e) { e.textContent = x.left || ''; e.parentNode.classList.toggle('done', !x.left); } }); }
  setMoves(n) { const e = $('#moves b'); if (+e.textContent !== n) { e.textContent = n; bump($('#moves')); } $('#moves').classList.toggle('low', n <= 3); }

  async play(phases, counts) {
    for (const ph of phases) {
      const f = this['_' + ph.k]; if (f) await f.call(this, ph, counts); if (this.dead) return new Promise(() => {});
      if (!this.finale && ph.moves !== undefined) this.setMoves(ph.moves); // an invalid swap carries no count
    }
    if (!this.finale) { this.showGoals('vine'); this.at(680, () => { if (!this.busy) this.showGoals(); }); }
  }
  async _swap(ph) { const a = this.S.get(ph.a), b = this.S.get(ph.b), [r1, c1] = this.rc(ph.i), [r2, c2] = this.rc(ph.j); a.top = 1; this.tween(a, { x: c2, y: r2 }, 150, E.io); this.tween(b, { x: c1, y: r1 }, 150, E.io); Snd.fx('swap'); await this.wait(155); a.top = 0; }
  async _bad(ph) {
    const a = this.b.g[ph.i] && this.S.get(this.b.g[ph.i].id), b = this.b.g[ph.j] && this.S.get(this.b.g[ph.j].id), [r1, c1] = this.rc(ph.i), [r2, c2] = this.rc(ph.j); if (!a) return; Snd.fx('bad'); const free = b && this.b.canSwap(ph.i) && this.b.canSwap(ph.j), k = free ? .5 : .16;
    this.tween(a, { x: c1 + (c2 - c1) * k, y: r1 + (r2 - r1) * k }, 95, E.out); if (free) this.tween(b, { x: c2 + (c1 - c2) * k, y: r2 + (r1 - r2) * k }, 95, E.out); await this.wait(100); this.tween(a, { x: c1, y: r1 }, 130, E.back); if (free) this.tween(b, { x: c2, y: r2 }, 130, E.back); await this.wait(135);
  }
  async _wave(ph, counts) {
    let end = 0; const made = new Map(); ph.made.forEach(m => m.from.forEach(i => made.set(i, m))); const n = this.combo = ph.chain;
    if (ph.clear.length && !this.finale) Snd.fx('match', Math.min(11, n - 1 + (ph.made.length ? 1 : 0)));
    if (ph.lucky) this.lucky(ph);
    else if (n > 1 && !this.finale && ph.clear.length) { const c = ph.clear[ph.clear.length >> 1], [r, q] = this.rc(c.i), [x, y] = this.px(q, r); this.text((n > 5 ? tr('Blazing!') : n > 3 ? tr('Glowing!') : tr('Chain')) + ' ×' + n, Math.max(90, Math.min(W - 90, x)), y, this.cs * (.42 + Math.min(n, 7) * .05), '#ffe9a0'); if (n > 3) cat('joy'); }
    for (const f of ph.fx) { const T = f.k === 'fly' ? 480 : f.k === 'prism' ? 200 + f.to.length * 28 : 240; end = Math.max(end, f.d + T); this.at(f.d, () => this.effect(f)); }
    for (const c of ph.clear) {
      end = Math.max(end, c.d + 170); const s = this.S.get(c.id); if (!s) continue; const m = made.get(c.i);
      this.at(c.d, () => {
        const col = c.c >= 0 ? GC[c.c] : '#ffffff'; if (m && c.d === 0) { const [r, q] = this.rc(m.i); this.tween(s, { x: q, y: r, sc: .7 }, 130, E.in, () => this.S.delete(s.id)); } else { s.pop = 1; this.tween(s, { sc: 1.22 }, 60, E.out, () => this.tween(s, { sc: 0, rot: (Math.random() - .5) }, 120, E.in, () => this.S.delete(s.id))); this.puff(c.i, col, 5); this.glow(c.i, col, 1.5, .26); }
        if (this.finale) { if (Math.random() < .3) Snd.fx('match', Math.floor(Math.random() * 10)); return; }
        const k = this.b.goals.findIndex(x => x.t === 'gem' && x.c === c.c); if (k >= 0 && this.goalV[k] > 0) this.send('g' + c.c, c.i, '#g' + k + ' i', () => this.bumpGoal(k));
        if (this.b.boss) this.send('glow:' + (c.c >= 0 ? col : '#ffffff'), c.i, '#bossface');
        if (counts) this.feed();
      });
    }
    const goalFly = (t, key, i) => { const k = this.b.goals.findIndex(x => x.t === t); if (k >= 0 && !this.finale) this.send(key, i, '#g' + k + ' i', () => this.bumpGoal(k)); };
    for (const m of ph.moss) this.at(m.d + 60, () => { const d = this.moss[m.i] - m.left; this.moss[m.i] = m.left; this.puff(m.i, '#7ccb52', 6, .8); for (let q = 0; q < d; q++) goalFly('moss', 'moss' + (m.left ? 2 : 1), m.i); });
    for (const b of ph.block) { end = Math.max(end, b.d + 140); this.at(b.d + 40, () => { const s = this.S.get(b.id); if (!s) return; Snd.fx(b.t === 'vine' ? 'vine' : 'crate'); this.puff(b.i, b.t === 'vine' ? '#4f8f35' : b.hp > 1 ? '#9aa4b5' : '#b9743a', 9, 1.1); if (b.hp <= 0) { this.S.delete(b.id); if (b.t === 'crate') goalFly('crate', 'crate1', b.i); } else { s.p.hp = b.hp; s.rot = .12; this.tween(s, { rot: 0 }, 260, E.back); } }); }
    for (const c of ph.ice) { end = Math.max(end, c.d + 120); this.at(c.d + 30, () => { const s = this.S.get(c.id); if (s) s.p.ice = 0; Snd.fx('ice'); this.puff(c.i, '#d4f1ff', 9, 1); goalFly('ice', 'ice', c.i); }); }
    for (const m of ph.made) this.at(140, () => { const s = this.add(m.p, m.i); s.sc = .3; this.tween(s, { sc: 1 }, 260, E.back); this.glow(m.i, '#fff6d0', 2.6, .4); Snd.fx('make'); });
    if (ph.made.length) end = Math.max(end, 300);
    if (ph.dmg && this.b.boss) { const hp = ph.boss.hp, d = Math.min(end, 700) + 260; this.at(d, () => { this.bossHp(hp); Snd.fx('hurt'); anim('#bossface', 'hurt'); const p = this.target('#bossface'); if (p) this.text('−' + ph.dmg, p[0] + (Math.random() - .5) * 40, p[1] + 10, 30, '#fff'); }); if (hp <= 0) end = Math.max(end, d + 300); }
    await this.wait(end + 25);
  }
  lucky(ph) { // a chain that came after the goals were met: coins fly to the counter
    const L = ph.lucky, e = $('#luck'), c = ph.clear.length ? ph.clear[ph.clear.length >> 1].i : this.b.n >> 1, [r, q] = this.rc(c), [x, y] = this.px(q, r);
    if (!e.classList.contains('on')) { e.classList.add('on'); this.pos = null; } this.text(tr('Lucky!') + ' +' + L.pay, Math.max(90, Math.min(W - 90, x)), y, this.cs * (.46 + Math.min(L.n, 10) * .025), '#ffd84a'); Snd.fx('match', Math.min(14, L.n - 1)); cat('joy');
    for (let k = 0; k < L.pay; k++) this.at(k * 70, () => this.send('coin', c, '#luck .ic', () => { this.luckV++; e.querySelector('b').textContent = '+' + this.luckV; bump(e); Snd.fx('coin'); }));
  }
  effect(f) {
    const [r, c] = this.rc(f.i), [x, y] = this.px(c, r);
    if (f.k === 'line') { Snd.fx('line'); this.jolt(5); this.fl.push({ beam: f.dir, x, y, t: 0, d: .34 }); }
    if (f.k === 'burst') { Snd.fx('burst'); this.jolt(9); this.fl.push({ ring: (f.rad + .6) * this.cs, x, y, t: 0, d: .38 }); this.puff(f.i, '#ffd873', 14, 1.6); }
    if (f.k === 'fly') { Snd.fx('fly'); const [r2, c2] = this.rc(f.j), [x1, y1] = this.px(c2, r2); this.fl.push({ bug: 1, x, y, x0: x, y0: y, x1, y1, bx: (Math.random() - .5) * this.cs * 6, by: -this.cs * 2, t: 0, d: .47, size: this.cs * .9, done: () => this.puff(f.j, '#fff0a0', 8, 1.1) }); }
    if (f.k === 'prism') { Snd.fx('prism'); this.jolt(6); f.to.forEach((j, k) => this.at(k * 28 + 60, () => { const [a, b] = this.rc(j), [x1, y1] = this.px(b, a); this.fl.push({ arc: 1, x, y, x1, y1, t: 0, d: .3, h: k }); this.glow(j, '#ffffff', 1.6, .3); if (f.turn && this.b) { const s = [...this.S.values()].find(q => Math.round(q.x) === b && Math.round(q.y) === a); if (s) s.p.sp = f.turn[k]; } })); }
    if (f.k === 'nova') { Snd.fx('burst'); Snd.fx('prism'); this.jolt(16); this.fl.push({ ring: this.cs * 11, x, y, t: 0, d: .8 }); }
    if (f.k === 'spark') this.glow(f.i, '#eafaff', 1.7, .35);
  }
  async _fall(ph) {
    let mx = 0; for (const m of ph.drops) {
      let s = this.S.get(m.id); const pts = m.path.map(i => this.rc(i)); if (!s) { s = this.add(m.p, m.path[0]); s.y = pts[0][0] - m.drop; pts.unshift([s.y, pts[0][1]]); }
      let len = 0; const seg = [0]; for (let k = 1; k < pts.length; k++) seg.push(len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const T = Math.sqrt(len / 34) * 1000 + 55; s.path = { pts, seg, len, t0: this.t, T }; mx = Math.max(mx, T);
    }
    await this.wait(mx + 5); if (mx > 200) Snd.fx('land'); await this.wait(45);
  }
  async _acorn(ph) { for (const a of ph.got) { const s = this.S.get(a.id); if (s) this.S.delete(a.id); this.glow(a.i, '#ffd27a', 2.4, .4); const k = this.b.goals.findIndex(x => x.t === 'acorn'); this.send('acorn', a.i, '#g' + k + ' i', () => this.bumpGoal(k)); } Snd.fx('acorn'); await this.wait(220); }
  async _convert(ph) { ph.to.forEach((t, k) => this.at(k * (this.finale ? 70 : 90), () => { const s = this.S.get(t.id); if (!s) return; s.p.sp = t.sp; s.sc = .4; this.tween(s, { sc: 1 }, 260, E.back); this.glow(t.i, '#fff6d0', 2.6, .4); Snd.fx('star', k % 5); if (this.finale) this.setMoves(Math.max(0, +$('#moves b').textContent - 1)); })); await this.wait(ph.to.length * 80 + 260); }
  async _bonus(ph) { const [x, y] = this.px((this.b.w - 1) / 2, this.b.h / 2 - .5); this.text(tr(ph.why) + ' +' + ph.n, x, y, this.cs * .5, '#c9f5a8'); Snd.fx('ready'); await this.wait(260); }
  async _vine(ph) { const o = this.S.get(ph.old); if (o) this.tween(o, { sc: 0 }, 160, E.in, () => this.S.delete(o.id)); this.at(120, () => { const s = this.add(ph.p, ph.j); s.sc = 0; this.tween(s, { sc: 1 }, 280, E.back); Snd.fx('vine'); this.puff(ph.j, '#4f8f35', 7); }); await this.wait(330); }
  async _fuse(ph) { ph.tick.forEach(t => { const s = this.S.get(t.id); if (s) { s.p.fuse = t.n; if (t.n < 4) { s.sq = .3; this.tween(s, { sq: 0 }, 200); } } }); if (ph.boom.length) { ph.boom.forEach(b => { const s = this.S.get(b.id); if (s) s.p.fuse = 0; this.puff(b.i, '#ff7a2b', 16, 1.5); const [r, c] = this.rc(b.i), [x, y] = this.px(c, r); this.text(tr('−2 moves'), x, y, this.cs * .5, '#ffb0a0'); }); Snd.fx('burst'); this.jolt(10); cat('sad'); await this.wait(500); } }
  async _boss(ph) {
    $('#bosswait').textContent = ph.boss.timer; const soon = ph.boss.timer === 1; $('#goals').classList.toggle('soon', soon);
    if (!ph.act && ph.act !== 0) { if (soon && ph.moves > 0) { call(Art.icon('claw') + tr('Strikes next turn!'), 'warn'); Snd.fx('fuse'); } return; }
    anim('#bossface', 'lunge'); Snd.fx('roar'); this.jolt(7); await this.wait(320); const p = this.target('#bossface');
    ph.put.forEach((q, k) => { const [r, c] = this.rc(q.i), [x1, y1] = this.px(c, r); this.at(k * 70, () => this.fl.push({ key: q.p ? (q.p.t === 'vine' ? 'vine' : 'crate' + q.p.hp) : q.ice ? 'ice' : 'glow:#ff7a2b', x: p[0], y: p[1], x0: p[0], y0: p[1], x1, y1, bx: (k % 2 ? 1 : -1) * 60, t: 0, d: .42, size: this.cs * .9, done: () => { if (q.p) { this.S.delete(q.old); const s = this.add(q.p, q.i); s.sq = .4; this.tween(s, { sq: 0 }, 260, E.back); Snd.fx('crate'); } else { const s = this.S.get(q.id); if (s) { if (q.ice) s.p.ice = 1; if (q.fuse) s.p.fuse = q.fuse; } Snd.fx(q.ice ? 'ice' : 'fuse'); } this.puff(q.i, q.ice ? '#d4f1ff' : '#e0b080', 6); } })); });
    await this.wait(ph.put.length * 70 + 480); const gem = Art.img('g' + ph.boss.weak, 96); $('#bossweak').src = gem; anim('.weak', 'fresh');
    if (ph.moves > 0) { call(`<img alt="" src="${gem}">${tr('New weak colour!')}`); Snd.fx('ready'); await this.wait(500); }
  }
  async _shuffle(ph) { const [x, y] = this.px((this.b.w - 1) / 2, this.b.h / 2 - .5); this.text(tr('Shuffle!'), x, y, this.cs * .7); Snd.fx('swap'); const cx = (this.b.w - 1) / 2, cy = (this.b.h - 1) / 2; ph.at.forEach(a => { const s = this.S.get(a.id), [r, c] = this.rc(a.i); if (!s) return; s.p.c = s.p.sp === 'p' ? -1 : a.c; this.tween(s, { x: cx + (s.x - cx) * .2, y: cy + (s.y - cy) * .2, rot: 3 }, 260, E.in, () => this.tween(s, { x: c, y: r, rot: 0 }, 340, E.back)); }); await this.wait(640); }
  bossHp(hp) { this.bhp = hp; $('#bosshp i').style.width = hp / this.b.def.boss.hp * 100 + '%'; $('#bossnum').textContent = hp; }
  feed() { this.tricks.forEach((t, k) => { const was = this.charge[k]; this.charge[k] = Math.min(1, was + this.rate / t.need); if (was < 1 && this.charge[k] >= 1) { Snd.fx('ready'); anim('#t' + k, 'pop'); } }); this.paintTricks(); }
  paintTricks() { this.tricks.forEach((t, k) => { const e = $('#t' + k); if (!e) return; e.style.setProperty('--c', this.charge[k]); e.classList.toggle('ready', this.charge[k] >= 1); e.classList.toggle('aim', this.aim === k); e.setAttribute('aria-label', this.charge[k] >= 1 ? tr('{name}, ready', { name: tr(t.name) }) : tr('{name}, {n}% charged', { name: tr(t.name), n: Math.round(this.charge[k] * 100) })); }); $('#slot').classList.toggle('aiming', this.aim !== null); }

  // ---- turns
  async begin() { await this.wait(calm ? 50 : 200); this.S.forEach(s => { const y = Math.round(s.y + 9 + (Math.round(s.x)) * .3); s.path = { pts: [[s.y, s.x], [y, s.x]], seg: [0, y - s.y], len: y - s.y, t0: this.t, T: 620 }; }); await this.wait(680); Snd.fx('land'); this.busy = false; this.idle = 0; if (this.onReady) this.onReady(); }
  async act(f, free) {
    if (this.busy || this.over) { if (this.busy && !this.over) this.next = f; return; } this.busy = true; this.sel = -1; this.idle = 0; this.hintM = null; const t0 = this.b.moves, ph = f(); if (ph && ph.length) await this.play(ph, !free);
    if (ph && ph.length && ph[0].k !== 'bad' && this.onTurn) this.onTurn(); cat('');
    if (this.b.won()) return this.finish(true);
    if (this.b.moves <= 0) { if (this.wind && !this.windUsed) { this.windUsed = true; this.onWind(); this.b.moves += this.wind; await this.play([this.b.snap({ k: 'bonus', n: this.wind, why: 'Second wind' })]); await this.wait(500); } else return this.finish(false); }
    this.busy = false; this.idle = 0; if (this.next) { const n = this.next; this.next = null; this.act(n); }
  }
  swap(i, j) { this.act(() => this.b.swap(i, j)); }
  async finish(win) {
    this.over = true; this.aim = null; this.paintTricks(); await this.wait(550); this.showGoals(); const left = this.b.moves;
    if (win) { cat('joy'); Snd.fx('win'); if (this.b.boss) { anim('#bossface', 'down'); for (let k = 0; k < 5; k++) this.at(k * 90, () => { const p = this.target('#bossface'); this.fl.push({ ring: 70 + k * 16, x: p[0] + (Math.random() - .5) * 60, y: p[1] + (Math.random() - .5) * 40, t: 0, d: .4 }); this.jolt(8); }); }
      banner(this.def.boss ? tr('Guardian beaten!') : tr('Lantern lit!')); await this.wait(1150); this.finale = true; const ph = this.b.finale(); this.skip = () => { this.speed = 7; }; if (ph.length) await this.play(ph); this.speed = 1; const L = this.b.luck; if (L.coins) { await this.wait(750); $('#luck b').textContent = '+' + L.coins; await this.wait(350); } else await this.wait(300); }
    else { cat('sad'); Snd.fx('lose'); banner(tr('Out of moves')); await this.wait(1300); }
    this.onEnd(win, left, this.b.luck);
  }
  useTrick(k) {
    if (this.over || this.busy) return; const t = this.tricks[k]; if (this.charge[k] < 1) { Snd.fx('bad'); anim('#t' + k, 'no'); tip(`${tr(t.name)}: ${tr(t.text)} ${tr('Clear gems to charge it.')}`, 2600); return; }
    if (t.aim) { this.aim = this.aim === k ? null : k; Snd.fx('tap'); this.paintTricks(); tip(this.aim === null ? '' : tr('{name}: pick a tile.', { name: tr(t.name) })); return; }
    this.cast(k, 0);
  }
  cast(k, i) { const t = this.tricks[k]; if (t.id === 'tide' && this.b.col(i) < 0) { Snd.fx('bad'); return; } this.aim = null; this.charge[k] = 0; this.paintTricks(); tip(''); cat('joy'); this.act(() => this.b.trick(t.id, i), true); }

  // ---- frame
  frame(dt) {
    dt = Math.min(.05, dt) * this.speed; this.t += dt * 1000; const t = this.t;
    for (let k = 0; k < this.q.length; k++) if (this.q[k][0] <= t) { const f = this.q.splice(k--, 1)[0][1]; f(); }
    for (let k = 0; k < this.tw.length; k++) { const a = this.tw[k]; if (t < a.t0) continue; if (a.fresh) { a.fresh = false; for (const n in a.k) a.k[n][0] = a.o[n]; } const p = Math.min(1, (t - a.t0) / a.dur), e = a.ease(p); for (const n in a.k) a.o[n] = a.k[n][0] + (a.k[n][1] - a.k[n][0]) * e; if (p >= 1) { this.tw.splice(k--, 1); if (a.done) a.done(); } }
    this.S.forEach(s => { const p = s.path; if (!p) return; const q = Math.min(1, (t - p.t0) / p.T), d = p.len * q * q * (1.0); let k = 1; while (k < p.seg.length - 1 && p.seg[k] < d) k++; const u = p.seg[k] === p.seg[k - 1] ? 1 : (d - p.seg[k - 1]) / (p.seg[k] - p.seg[k - 1]); s.y = p.pts[k - 1][0] + (p.pts[k][0] - p.pts[k - 1][0]) * u; s.x = p.pts[k - 1][1] + (p.pts[k][1] - p.pts[k - 1][1]) * u; if (q >= 1) { s.path = null; [s.y, s.x] = p.pts[p.pts.length - 1]; if (p.len > .5) { s.sq = Math.min(.2, .08 + p.len * .02); this.tween(s, { sq: 0 }, 190, E.back); } } });
    if (!this.busy && !this.over) { this.idle += dt; if (this.idle > (this.eager ? 1.2 : 6) && !this.hintM) this.hintM = this.b.hint(); }
    this.draw(dt);
  }
  base() {
    const b = this.b, s = this.cs, P = Art.PAL[this.def.land], m = 22, c = document.createElement('canvas'); c.width = (b.w * s + m * 2) * dpr; c.height = (b.h * s + m * 2 + 10) * dpr; const q = c.getContext('2d'); q.scale(dpr, dpr); q.translate(m, m);
    const lay = (e, col, dy) => { q.fillStyle = q.strokeStyle = col; q.lineJoin = 'round'; q.lineWidth = e * 2 + s * .12; const n = s * .06; q.beginPath(); for (let i = 0; i < b.n; i++) if (!b.hole[i]) { const [r, k] = this.rc(i), y = r * s + (dy || 0), j = (a, z) => { const t = b.idx(a, z); return t >= 0 && !b.hole[t]; }; const L = j(r, k - 1) ? 0 : n, R = j(r, k + 1) ? 0 : n, T = j(r - 1, k) ? 0 : n, B = j(r + 1, k) ? 0 : n; q.rect(k * s + L, y + T, s - L - R, s - T - B); } q.stroke(); q.fill(); };
    lay(11, 'rgba(15,8,25,.28)', 9); lay(11, '#c98a45', 4); lay(11, '#fff0d2'); lay(5, '#e6b877'); lay(3.5, P.trim);
    for (let i = 0; i < b.n; i++) if (!b.hole[i]) { const [r, k] = this.rc(i); q.fillStyle = P.cell[(r + k) % 2]; q.beginPath(); q.roundRect(k * s + 1, r * s + 1, s - 2, s - 2, s * .13); q.fill(); if (b.goals.some(g => g.t === 'acorn') && b.isExit(i)) { q.fillStyle = 'rgba(255,210,122,.75)'; q.beginPath(); q.moveTo(k * s + s * .32, r * s + s * .8); q.lineTo(k * s + s * .68, r * s + s * .8); q.lineTo(k * s + s * .5, r * s + s * .95); q.fill(); } }
    this.board = c; this.bm = m;
  }
  spr(key, x, y, size, rot, sx, sy, al) { const S = size * dpr, c = Art.sprite(key, S), w = c.width / dpr; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx !== 1 || sy !== 1) g.scale(sx, sy); if (al < 1) g.globalAlpha = Math.max(0, al); g.drawImage(c, -w / 2, -w / 2, w, w); g.restore(); }
  draw(dt) {
    const s = this.cs, t = this.t / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); if (!this.board) this.base();
    this.shake *= Math.pow(.002, dt); if (this.shake > .3) g.translate((Math.random() - .5) * this.shake, (Math.random() - .5) * this.shake);
    this.ambient(dt); g.drawImage(this.board, this.ox - this.bm, this.oy - this.bm, this.board.width / dpr, this.board.height / dpr);
    g.save(); g.beginPath(); g.rect(this.ox - 3, this.oy - 3, s * this.b.w + 6, s * this.b.h + 6); g.clip();
    for (let i = 0; i < this.b.n; i++) if (this.moss[i]) { const [r, c] = this.rc(i), [x, y] = this.px(c, r); this.spr('moss' + this.moss[i], x, y, s, 0, 1, 1, 1); }
    if (this.sel >= 0 || this.cur >= 0) for (const [i, col] of [[this.cur, 'rgba(255,255,255,.35)'], [this.sel, '#fff3b8']]) if (i >= 0) { const [r, c] = this.rc(i); g.strokeStyle = col; g.lineWidth = 3.5; g.beginPath(); g.roundRect(this.ox + c * s + 2, this.oy + r * s + 2, s - 4, s - 4, s * .16); g.stroke(); }
    if (this.aim !== null) { g.fillStyle = `rgba(255,243,184,${.16 + .08 * Math.sin(t * 6)})`; for (let i = 0; i < this.b.n; i++) if (!this.b.hole[i]) { const [r, c] = this.rc(i); g.fillRect(this.ox + c * s, this.oy + r * s, s, s); } }
    const hot = this.hintM ? new Set(this.hintM.map(i => this.b.g[i] && this.b.g[i].id)) : null, selId = this.sel >= 0 && this.b.g[this.sel] ? this.b.g[this.sel].id : -1; const late = [];
    const one = z => {
      const p = z.p, [x0, y0] = this.px(z.x, z.y); let x = x0, y = y0, sc = z.sc, rot = z.rot, sx = 1 + z.sq, sy = 1 - z.sq; if (hot && hot.has(z.id)) { sc *= 1 + .08 * Math.sin(t * 7); rot += .07 * Math.sin(t * 9); } if (z.id === selId) { sc *= 1.07 + .03 * Math.sin(t * 8); }
      if (p.sp && !z.path) { const gl = p.sp === 'p' ? '#ffffff' : GC[p.c]; g.globalAlpha = .55 + .25 * Math.sin(t * 4 + z.id); const c = Art.sprite('glow:' + gl, 96); g.drawImage(c, x - s * .72, y - s * .72, s * 1.44, s * 1.44); g.globalAlpha = 1; } if (p.sp === 'p') rot += t * .8; if (p.sp === 'f') y += Math.sin(t * 5 + z.id) * s * .03;
      y += z.sq * s * .3; this.spr(Art.pieceKey(p), x, y, s * .98, rot, sc * sx, sc * sy, z.al); if (p.ice) this.spr('ice', x, y, s * .98, 0, sc, sc, 1);
      if (p.fuse) { const lo = p.fuse < 4, R = s * .23 * (lo ? 1 + .1 * Math.sin(t * 12) : 1), a = x + s * .22, b = y + s * .22; g.fillStyle = lo ? '#d8231f' : '#2b1b2f'; g.strokeStyle = '#fff3d9'; g.lineWidth = 2.5; g.beginPath(); g.arc(a, b, R, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${s * .27}px Grandstander,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.fuse, a, b + 1); if (Math.random() < .3) this.parts.push({ x: x - s * .2, y: y - s * .34, vx: (Math.random() - .5) * 40, vy: -60 * Math.random(), g: 90, life: .3, t: 0, r: 2.5, c: '#ffb52e', rot: 0, vr: 0 }); }
    };
    this.S.forEach(z => z.top || z.pop ? late.push(z) : one(z)); late.forEach(one);
    // a slow glint that rolls over the gems now and then
    if (!calm) { const k = (t * .32) % 2.6; if (k < 1.3) this.S.forEach(z => { if (z.p.t !== 'gem' || z.path || z.sc < .9) return; const d = Math.abs((z.x + z.y) / (this.b.w + this.b.h) - k + .1); if (d < .045) { const [x, y] = this.px(z.x, z.y), a = 1 - d / .045, L = s * .16 * a; g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x - s * .17 - L, y - s * .2); g.lineTo(x - s * .17 + L, y - s * .2); g.moveTo(x - s * .17, y - s * .2 - L); g.lineTo(x - s * .17, y - s * .2 + L); g.stroke(); } }); }
    g.restore();
    for (let k = 0; k < this.fl.length; k++) {
      const f = this.fl[k]; f.t += dt; const p = Math.min(1, f.t / f.d);
      if (f.beam) { const a = 1 - p, L = s * 9 * E.out(p), w = s * .5 * a; g.save(); g.translate(f.x, f.y); if (f.beam === 'v') g.rotate(Math.PI / 2); g.globalCompositeOperation = 'lighter'; for (const [m, c] of [[1.7, 'rgba(255,196,90,.45)'], [1, 'rgba(255,240,190,.8)'], [.45, '#fff']]) { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, L, w * m, 0, 0, TAU); g.fill(); } g.restore(); }
      else if (f.ring) { const a = 1 - p; g.strokeStyle = `rgba(255,238,180,${a})`; g.lineWidth = s * .28 * a + 1; g.beginPath(); g.arc(f.x, f.y, f.ring * E.out(p), 0, TAU); g.stroke(); g.fillStyle = `rgba(255,250,225,${a * .4})`; g.fill(); }
      else if (f.arc) { const a = 1 - p; g.globalCompositeOperation = 'lighter'; for (const [w, c] of [[7, GC[f.h % 6]], [2.5, '#ffffff']]) { g.strokeStyle = Art.rgba(c, a); g.lineWidth = w; g.beginPath(); g.moveTo(f.x, f.y); for (let q = 1; q < 6; q++) { const u = q / 6; g.lineTo(f.x + (f.x1 - f.x) * u + (Math.random() - .5) * 16, f.y + (f.y1 - f.y) * u + (Math.random() - .5) * 16); } g.lineTo(f.x1, f.y1); g.stroke(); } g.globalCompositeOperation = 'source-over'; }
      else { const u = E.io(p), m = 4 * u * (1 - u); f.x = f.x0 + (f.x1 - f.x0) * u + f.bx * m * .5; f.y = f.y0 + (f.y1 - f.y0) * u + (f.by || 0) * m; if (f.bug) { g.globalCompositeOperation = 'lighter'; this.spr('glow:#ffe27a', f.x, f.y, s * 1.3, 0, 1, 1, .9); g.globalCompositeOperation = 'source-over'; this.spr('f1', f.x, f.y, f.size, Math.sin(f.t * 30) * .15, 1, 1, 1); if (Math.random() < .7) this.parts.push({ x: f.x, y: f.y, vx: 0, vy: 0, g: 60, life: .4, t: 0, r: 3, c: '#ffe27a', rot: 0, vr: 0 }); } else this.spr(f.key, f.x, f.y, f.size, 0, 1 - p * .3, 1 - p * .3, 1); }
      if (p >= 1) { this.fl.splice(k--, 1); if (f.done) f.done(); }
    }
    for (let k = 0; k < this.parts.length; k++) { const p = this.parts[k]; p.t += dt; const a = 1 - p.t / p.life; if (a <= 0) { this.parts.splice(k--, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.glow) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * .8; const c = Art.sprite('glow:' + p.c, 96), R = p.r * (1.3 - a * .5); g.drawImage(c, p.x - R, p.y - R, R * 2, R * 2); g.globalCompositeOperation = 'source-over'; } else { p.rot += p.vr * dt; g.globalAlpha = Math.min(1, a * 2); g.fillStyle = p.c; const c = Math.cos(p.rot) * p.r, n = Math.sin(p.rot) * p.r; g.beginPath(); g.moveTo(p.x + c, p.y + n); g.lineTo(p.x - n * .7, p.y + c * .7); g.lineTo(p.x - c, p.y - n); g.lineTo(p.x + n * .7, p.y - c * .7); g.fill(); } g.globalAlpha = 1; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (let k = 0; k < this.texts.length; k++) { const q = this.texts[k]; q.t += dt; const p = q.t / 1.05; if (p >= 1) { this.texts.splice(k--, 1); continue; } const sc = p < .16 ? E.back(p / .16) : 1; g.save(); g.translate(q.x, q.y - p * 44); g.scale(sc, sc); g.globalAlpha = p > .7 ? (1 - p) / .3 : 1; g.font = `900 ${q.size}px Grandstander,sans-serif`; g.strokeStyle = '#3a1830'; g.lineWidth = q.size * .24; g.strokeText(q.s, 0, 0); g.fillStyle = q.col; g.fillText(q.s, 0, 0); g.restore(); }
  }
  ambient(dt) { // drifting leaves, snow or lights, by land
    if (calm) return; const l = this.def.land; if (this.amb.length < 22) this.amb.push({ x: Math.random() * W, y: Math.random() * H, v: .5 + Math.random(), p: Math.random() * 6 }); const c = ['#fff3a0', '#e8622d', '#ffffff', '#ffe0a0', '#ffffff', '#ffe7a3'][l], fall = l === 1 || l === 4;
    for (const a of this.amb) { a.p += dt; a.y += (fall ? 34 : -11) * a.v * dt; a.x += Math.sin(a.p * a.v) * 24 * dt; if (a.y > H + 9) a.y = -8; if (a.y < -9) a.y = H + 8; g.globalAlpha = fall ? .85 : .35 + .35 * Math.sin(a.p * 2); if (l === 1) { g.fillStyle = c; g.beginPath(); g.ellipse(a.x, a.y, 6 * a.v, 3 * a.v, a.p, 0, TAU); g.fill(); } else if (l === 4) { g.fillStyle = c; g.beginPath(); g.arc(a.x, a.y, 2.8 * a.v, 0, TAU); g.fill(); } else { const s = Art.sprite('glow:' + c, 48); g.globalAlpha = Math.max(0, g.globalAlpha); g.drawImage(s, a.x - 11 * a.v, a.y - 11 * a.v, 22 * a.v, 22 * a.v); } } g.globalAlpha = 1;
  }
}
function anim(sel, c) { const e = $(sel); if (!e) return; e.classList.remove(c); void e.offsetWidth; e.classList.add(c); if (c !== 'down') setTimeout(() => e.classList.remove(c), 650); }
const bump = e => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
let mood = null; function cat(m) { if (m === mood) return; mood = m; const e = $('#catface'); if (e) { e.innerHTML = Art.cat(m); if (m === 'joy') anim('#catface', 'hop'); } }
let tipT; function tip(s, ms) { const e = $('#tip'); clearTimeout(tipT); e.textContent = s || ''; e.classList.toggle('on', !!s); if (s && ms) tipT = setTimeout(() => e.classList.remove('on'), ms); }
function call(html, cls) { const e = $('#call'); e.className = cls || ''; e.innerHTML = html; void e.offsetWidth; e.classList.add('go'); }
function banner(s) { const e = $('#banner'); e.textContent = s; anim('#banner', 'go'); setTimeout(() => e.classList.remove('go'), 1500); }

const GOAL = { gem: g => ['g' + g.c, tr('Collect {gem} gems', { gem: tr(Art.GEMS[g.c].name) })], moss: () => ['moss1', tr('Clear all moss')], crate: () => ['crate1', tr('Break all crates')], ice: () => ['ice', tr('Free the frozen gems')], acorn: () => ['acorn', tr('Bring acorns to the bottom')], vine: () => ['vine', tr('Cut every vine')], boss: () => ['', tr('Beat the guardian')] };
function size() { if (!cv) return; dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; if (V) { V.layout(); } }
const Play = {
  GOAL, tip,
  start(o) {
    cv = $('#fx'); g = cv.getContext('2d'); if (V) V.dead = true; V = new View(o); const b = V.b, d = o.def;
    $('#moves b').textContent = b.moves; $('#moves').classList.remove('low'); mood = null; cat(''); tip(''); $('#luck').className = ''; $('#luck').innerHTML = `${Art.icon('coin')}<span>${tr('Lucky finish')}</span><b>+0</b>`;
    $('#goals').innerHTML = d.boss ? `<div id="bossface" class="bossface">${Art.boss(d.boss.kind)}</div><div class="bossbox"><strong>${tr.level(d)}</strong><div id="bosshp"><i style="width:100%"></i><span id="bossnum">${b.boss.hp}</span></div><div class="bossinfo"><span class="weak">${tr('Weak <u>to</u>')} <img id="bossweak" alt="" src="${Art.img('g' + b.boss.weak, 96)}"></span><span class="strike">${Art.icon('claw')}<em>${tr('Strikes in')}</em> <b id="bosswait">${b.boss.timer}</b></span></div></div>` : b.goals.map((x, k) => { const [key, name] = GOAL[x.t](x); return `<div class="goal" id="g${k}" title="${name}"><i style="background-image:url(${Art.img(key, 96)})"></i><b>${x.left}</b></div>`; }).join('');
    $('#goals').className = d.boss ? 'isboss' : ''; $('#call').className = ''; $('#lname').textContent = d.boss ? tr('Guardian') : tr.level(d);
    $('#tricks').innerHTML = V.tricks.map((t, k) => `<button id="t${k}" class="trick" title="${tr(t.name)}: ${tr(t.text)}">${Art.icon(t.icon)}<span>${tr(t.name)}</span></button>`).join(''); V.tricks.forEach((t, k) => $('#t' + k).onclick = () => V.useTrick(k)); V.paintTricks();
    size(); requestAnimationFrame(size); cancelAnimationFrame(raf); prev = performance.now(); const v = V; const loop = n => { if (v.dead) return; raf = requestAnimationFrame(loop); if (!v.paused) v.frame((n - prev) / 1000); prev = n; }; raf = requestAnimationFrame(loop); V.begin(); return V;
  },
  stop() { if (V) V.dead = true; V = null; cancelAnimationFrame(raf); if (g) g.clearRect(0, 0, 1e5, 1e5); }, get view() { return V; }, size
};
// ---- input
let down = null;
addEventListener('pointerdown', e => {
  if (!V || V.paused || !e.target.closest('#slot')) return; if (V.finale) { V.skip && V.skip(); return; } const i = V.hit(e); V.cur = -1; if (i < 0) { V.sel = -1; if (V.aim !== null) { V.aim = null; V.paintTricks(); tip(''); } return; }
  if (V.aim !== null) { if (!V.busy) V.cast(V.aim, i); return; } V.idle = 0; V.hintM = null; down = { i, x: e.clientX, y: e.clientY, was: V.sel };
  const [r, c] = V.rc(i); if (V.sel >= 0 && V.near2(V.sel, i)) { const a = V.sel; down = null; V.sel = -1; V.swap(a, i); return; } V.sel = V.b.canSwap(i) ? i : -1; Snd.fx('tap');
});
View.prototype.near2 = function (a, b) { const [r, c] = this.rc(a), [q, k] = this.rc(b); return Math.abs(r - q) + Math.abs(c - k) === 1; };
addEventListener('pointermove', e => { if (!V || !down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y, m = V.cs * .38; if (Math.max(Math.abs(dx), Math.abs(dy)) < m) return; const [r, c] = V.rc(down.i), j = Math.abs(dx) > Math.abs(dy) ? V.b.idx(r, c + Math.sign(dx)) : V.b.idx(r + Math.sign(dy), c), i = down.i; down = null; V.sel = -1; if (j >= 0 && !V.b.hole[j]) V.swap(i, j); });
let tapT = 0, tapI = -1; addEventListener('pointerup', () => { if (!V || !down) return; const n = performance.now(), i = down.i, p = V.b.g[i]; if (i === tapI && n - tapT < 420 && p && p.sp && !p.ice) { V.sel = -1; V.act(() => V.b.fire(i)); tapI = -1; } else { if (down.was === i) V.sel = -1; tapI = i; tapT = n; } down = null; });
addEventListener('pointercancel', () => down = null);
addEventListener('keydown', e => { if (!V || V.paused || document.querySelector('#modal.on')) return; const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (d) { e.preventDefault(); if (V.cur < 0) { V.cur = V.b.idx(V.b.h >> 1, V.b.w >> 1); return; } const [r, c] = V.rc(V.cur), j = V.b.idx(r + d[0], c + d[1]); if (j < 0) return; if (V.sel === V.cur && !V.b.hole[j]) { const a = V.sel; V.sel = -1; V.swap(a, j); } V.cur = j; } else if ((e.key === 'Enter' || e.key === ' ') && V.cur >= 0 && !e.target.closest('button')) { e.preventDefault(); if (V.aim !== null) return V.cast(V.aim, V.cur); const p = V.b.g[V.cur]; if (V.sel === V.cur && p && p.sp) { V.sel = -1; V.act(() => V.b.fire(V.cur)); } else V.sel = V.sel === V.cur ? -1 : V.b.canSwap(V.cur) ? V.cur : -1; } else if (/^[1-3]$/.test(e.key) && V.tricks[e.key - 1]) V.useTrick(e.key - 1); });
addEventListener('resize', size);
root.Play = Play;
})(window);
