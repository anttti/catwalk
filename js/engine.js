/* Catwalk: match-3 rules. No drawing here. Every action returns a list of
   phases (swap, wave, fall, ...) that the view plays back in order.
   Piece: {id, t:'gem'|'acorn'|'crate'|'vine', c, sp, ice, fuse, hp}
   sp: 'h' row beam, 'v' column beam, 'b' burst, 'p' prism, 'f' firefly */
(function (root) {
'use strict';
let UID = 1;

class Board {
  constructor(def, mods, rng) {
    this.def = def; this.m = mods || {}; this.rng = rng || Math.random;
    this.w = def.w; this.h = def.h; this.n = def.w * def.h;
    this.hole = new Uint8Array(this.n); def.holes.forEach(i => this.hole[i] = 1);
    this.moss = new Int8Array(this.n); for (const i in def.moss) this.moss[i] = def.moss[i];
    this.g = new Array(this.n).fill(null);
    this.colors = def.colors;
    this.turn = 0; this.vineHit = false;
    this.moves = def.moves + (this.m.moves || 0);
    this.startMoves = this.moves;
    this.chainMoves = 0;
    this.gems = 0;
    this.luck = { chains: 0, coins: 0 }; // cascades that run on after the goals are met pay coins
    this.boss = def.boss ? { hp: def.boss.hp, max: def.boss.hp, kind: def.boss.kind, every: def.boss.every, timer: def.boss.every, weak: def.colors[0] } : null;
    this.goals = def.goals.map(g => ({ t: g.t, c: g.c, left: g.n || 0 }));
    for (const g of this.goals) {
      if (g.t === 'gem' && this.m.collectCut) g.left = Math.ceil(g.left * (1 - this.m.collectCut));
      if (g.t === 'acorn' && this.m.acornLess) g.left = Math.max(1, g.left - this.m.acornLess);
    }
    const ac = this.goals.find(g => g.t === 'acorn');
    this.acornOwed = ac ? ac.left : 0; this.acornMax = def.acornMax || 2;
    this.setup();
  }
  // ---- helpers
  ri(n) { return Math.floor(this.rng() * n); }
  pick(a) { return a[this.ri(a.length)]; }
  idx(r, c) { return r >= 0 && c >= 0 && r < this.h && c < this.w ? r * this.w + c : -1; }
  gem(c) { return { id: UID++, t: 'gem', c: c === undefined ? this.pick(this.colors) : c, sp: '', ice: 0, fuse: 0 }; }
  isGem(i) { const p = this.g[i]; return !!p && p.t === 'gem'; }
  col(i) { const p = i < 0 ? null : this.g[i]; return p && p.t === 'gem' && p.sp !== 'p' ? p.c : -1; }
  movable(p) { return p.t === 'gem' || p.t === 'acorn'; }
  canSwap(i) { const p = this.g[i]; return !!p && this.movable(p) && !p.ice; }
  near(i) { const r = Math.floor(i / this.w), c = i % this.w; return [this.idx(r - 1, c), this.idx(r + 1, c), this.idx(r, c - 1), this.idx(r, c + 1)].filter(j => j >= 0 && !this.hole[j]); }
  up(i) { i -= this.w; while (i >= 0 && this.hole[i]) i -= this.w; return i < 0 ? -1 : i; }
  isExit(i) { i += this.w; while (i < this.n) { if (!this.hole[i]) return false; i += this.w; } return true; }
  count(f) { let k = 0; for (const p of this.g) if (p && f(p)) k++; return k; }

  setup() {
    const d = this.def;
    for (const i in d.crates) this.g[i] = { id: UID++, t: 'crate', hp: d.crates[i], c: -1 };
    for (const i of d.vines) this.g[i] = { id: UID++, t: 'vine', hp: 1, c: -1 };
    if (this.acornOwed) {
      const tops = []; for (let c = 0; c < this.w; c++) { let i = c; while (i < this.n && this.hole[i]) i += this.w; if (i < this.n && !this.g[i] && !this.isExit(i)) tops.push(i); }
      for (let k = 0; k < Math.min(this.acornMax, this.acornOwed) && tops.length; k++) {
        const i = tops.splice(this.ri(tops.length), 1)[0];
        this.g[i] = { id: UID++, t: 'acorn', c: -1 };
      }
      this.acornOwed -= this.count(p => p.t === 'acorn');
    }
    const free = []; for (let i = 0; i < this.n; i++) if (!this.hole[i] && !this.g[i]) free.push(i);
    for (let tries = 0; tries < 80; tries++) {
      for (const i of free) this.g[i] = null;
      for (const i of free) {
        let p, k = 0; do { p = this.gem(); this.g[i] = p; } while (this.matchAt(i) && ++k < 20);
      }
      if (!this.findGroups().length && this.legal().length > 1) break;
    }
    for (const i of d.ice) if (this.isGem(i)) this.g[i].ice = 1;
    const fz = d.fuses || 0; const gs = free.filter(i => this.isGem(i) && !this.g[i].ice);
    for (let k = 0; k < fz && gs.length; k++) this.g[gs.splice(this.ri(gs.length), 1)[0]].fuse = this.fuseLen();
    for (const s of this.m.start || []) {
      const c = gs.filter(i => !this.g[i].sp && !this.g[i].fuse); if (!c.length) break;
      const i = this.pick(c); this.g[i].sp = s === 'l' ? this.pick(['h', 'v']) : s; if (s === 'p') this.g[i].c = -1;
    }
    if (!this.legal().length) this.shuffle();
    for (const g of this.goals) if (g.t === 'moss') g.left = this.moss.reduce((a, b) => a + b, 0);
      else if (g.t === 'crate') g.left = this.count(p => p.t === 'crate');
      else if (g.t === 'vine') g.left = this.count(p => p.t === 'vine');
      else if (g.t === 'ice') g.left = this.count(p => p.ice);
      else if (g.t === 'boss') g.left = this.boss.hp;
  }
  fuseLen() { return 9 + this.ri(4) + (this.m.fuse || 0); }

  // ---- matching
  matchAt(i) {
    const c = this.col(i); if (c < 0) return false;
    const w = this.w, r = Math.floor(i / w), x = i % w, at = (a, b) => { const j = this.idx(a, b); return j >= 0 && this.col(j) === c; };
    let k = 1, q = x - 1; while (at(r, q)) { k++; q--; } q = x + 1; while (at(r, q)) { k++; q++; } if (k > 2) return true;
    k = 1; q = r - 1; while (at(q, x)) { k++; q--; } q = r + 1; while (at(q, x)) { k++; q++; } if (k > 2) return true;
    for (const a of [-1, 1]) for (const b of [-1, 1]) if (at(r + a, x) && at(r, x + b) && at(r + a, x + b)) return true;
    return false;
  }
  findGroups(prefer) {
    const { w, h } = this, runs = [];
    const scan = (len, lines, id, dir) => {
      for (let l = 0; l < lines; l++) for (let k = 0; k < len;) {
        const c = this.col(id(l, k)); let e = k + 1; while (e < len && c >= 0 && this.col(id(l, e)) === c) e++;
        if (c >= 0 && e - k > 2) { const cells = []; for (let q = k; q < e; q++) cells.push(id(l, q)); runs.push({ cells, dir }); }
        k = e;
      }
    };
    scan(w, h, (l, k) => l * w + k, 'h'); scan(h, w, (l, k) => k * w + l, 'v');
    for (let r = 0; r < h - 1; r++) for (let c = 0; c < w - 1; c++) {
      const i = r * w + c, q = this.col(i);
      if (q >= 0 && this.col(i + 1) === q && this.col(i + w) === q && this.col(i + w + 1) === q) runs.push({ cells: [i, i + 1, i + w, i + w + 1], dir: 's' });
    }
    const owner = new Map(), groups = [];
    for (const run of runs) {
      let g = { runs: [run], cells: new Set(run.cells) };
      for (const o of new Set(run.cells.map(i => owner.get(i)).filter(Boolean))) { o.runs.forEach(x => g.runs.push(x)); o.cells.forEach(i => g.cells.add(i)); groups.splice(groups.indexOf(o), 1); }
      g.cells.forEach(i => owner.set(i, g)); groups.push(g);
    }
    for (const g of groups) {
      const H = g.runs.filter(r => r.dir === 'h'), V = g.runs.filter(r => r.dir === 'v'), S = g.runs.filter(r => r.dir === 's');
      const mx = a => a.reduce((m, r) => Math.max(m, r.cells.length), 0), mh = mx(H), mv = mx(V);
      g.c = this.col(g.runs[0].cells[0]);
      g.make = mh > 4 || mv > 4 ? 'p' : H.length && V.length ? 'b' : mh === 4 ? 'v' : mv === 4 ? 'h' : S.length ? 'f' : '';
      if (g.make) {
        const ok = i => !this.g[i].ice; let at = (prefer || []).find(i => g.cells.has(i) && ok(i));
        if (at === undefined && g.make === 'b') at = H[0].cells.find(i => V.some(v => v.cells.includes(i)) && ok(i));
        if (at === undefined) { const cs = (H.concat(V).sort((a, b) => b.cells.length - a.cells.length)[0] || S[0]).cells.filter(ok); at = cs[cs.length >> 1]; }
        if (at === undefined) g.make = ''; else g.at = at;
      }
    }
    return groups;
  }
  legal() {
    const out = [];
    for (let i = 0; i < this.n; i++) for (const j of [i % this.w < this.w - 1 ? i + 1 : -1, i + this.w < this.n ? i + this.w : -1]) {
      if (j < 0 || !this.canSwap(i) || !this.canSwap(j)) continue;
      if (this.valid(i, j)) out.push([i, j]);
    }
    return out;
  }
  valid(i, j) {
    const a = this.g[i], b = this.g[j];
    if ((a.sp || b.sp)) { if ((a.sp === 'p' && b.t === 'acorn') || (b.sp === 'p' && a.t === 'acorn')) return false; return true; }
    this.g[i] = b; this.g[j] = a; const ok = this.matchAt(i) || this.matchAt(j); this.g[i] = a; this.g[j] = b; return ok;
  }
  // rough worth of a swap, for the hint and for the balance bot
  worth(i, j) {
    const a = this.g[i], b = this.g[j]; let s = 0;
    const cell = (k, mul) => {
      const p = this.g[k]; if (!p) return; s += mul;
      for (const g of this.goals) {
        if (!g.left) continue;
        if (g.t === 'gem' && p.c === g.c) s += 4 * mul;
        if (g.t === 'moss' && this.moss[k]) s += 5 * mul;
        if (g.t === 'ice' && p.ice) s += 7 * mul;
        if (g.t === 'boss') s += (p.c === this.boss.weak ? 3 : 1.5) * mul;
        if (g.t === 'crate' && p.t === 'crate') s += 8 * mul;
        if (g.t === 'vine' && p.t === 'vine') s += 10 * mul;
      }
      if (p.fuse && p.fuse < 5) s += 6;
    };
    if (a.sp && b.sp) return 60 + (a.sp === 'p') * 30 + (b.sp === 'p') * 30;
    if (a.sp === 'p' || b.sp === 'p') { const c = a.sp === 'p' ? b.c : a.c; this.g.forEach((p, k) => { if (p && p.t === 'gem' && p.c === c) cell(k, 1); }); return s + 6; }
    this.g[i] = b; this.g[j] = a;
    for (const g of this.findGroups([i, j])) {
      g.cells.forEach(k => { cell(k, 1); for (const q of this.near(k)) if (this.g[q] && this.g[q].t !== 'gem') { const t = this.g[q].t; if (t === 'crate') s += this.goals.some(x => x.t === 'crate' && x.left) ? 6 : 1.5; if (t === 'vine') s += 7; } });
      s += { p: 34, b: 17, h: 13, v: 13, f: 11, '': 0 }[g.make];
    }
    for (const [k, p] of [[i, b], [j, a]]) {
      if (p.sp === 'h') for (let q = k - k % this.w; q < k - k % this.w + this.w; q++) cell(q, .7);
      if (p.sp === 'v') for (let q = k % this.w; q < this.n; q += this.w) cell(q, .7);
      if (p.sp === 'b') for (let r = -1; r < 2; r++) for (let c = -1; c < 2; c++) { const q = this.idx(Math.floor(k / this.w) + r, k % this.w + c); if (q >= 0) cell(q, .8); }
      if (p.sp === 'f') s += 7;
    }
    if (this.goals.some(g => g.t === 'acorn' && g.left)) this.g.forEach((p, k) => {
      if (p && p.t === 'acorn') { const x = k % this.w; for (let q = k + this.w; q < this.n; q += this.w) { const r = this.col(q); if (r >= 0 && this.matchAt(q)) s += 8; } if ((k === i || k === j) && this.isExit(k)) s += 40; }
    });
    this.g[i] = a; this.g[j] = b;
    return s + Math.floor(j / this.w) * .25;
  }
  hint() { let best = null, bs = -1; for (const m of this.legal()) { const s = this.worth(m[0], m[1]); if (s > bs) { bs = s; best = m; } } return best; }

  // ---- damage inside one wave
  begin(chain) { this.ctx = { k: 'wave', chain, clear: [], fx: [], made: [], moss: [], block: [], ice: [], dmg: 0, done: new Set(), aim: new Set() }; return this.ctx; }
  snap(ph) { ph.goals = this.goals.map(g => g.left); ph.moves = this.moves; if (this.boss) ph.boss = { hp: this.boss.hp, timer: this.boss.timer, weak: this.boss.weak }; return ph; }
  goal(t, c, n) { for (const g of this.goals) if (g.t === t && (t !== 'gem' || g.c === c)) g.left = Math.max(0, g.left - n); }
  hitMoss(i, d) {
    if (!this.moss[i]) return; const n = Math.min(this.moss[i], this.m.moss2 ? 2 : 1);
    this.moss[i] -= n; this.goal('moss', 0, n); this.ctx.moss.push({ i, left: this.moss[i], d });
  }
  hitBlock(i, d, dmg) {
    const p = this.g[i], x = this.ctx; if (!p || x.done.has(p.id)) return; x.done.add(p.id);
    p.hp -= dmg + (p.t === 'crate' && this.m.crate2 ? 1 : 0);
    if (p.t === 'vine') this.vineHit = true;
    if (p.hp <= 0) { this.g[i] = null; if (p.t === 'crate') this.goal('crate', 0, 1); }
    x.block.push({ i, id: p.id, t: p.t, hp: Math.max(0, p.hp), d });
  }
  thaw(i, d) { const p = this.g[i]; p.ice = 0; this.goal('ice', 0, 1); this.ctx.ice.push({ i, id: p.id, d }); }
  hit(i, d) {
    if (i < 0 || this.hole[i]) return; const p = this.g[i], x = this.ctx;
    if (p && x.done.has(p.id)) return;
    if (p && p.t !== 'gem') { if (p.t !== 'acorn') this.hitBlock(i, d, 1); return; }
    this.hitMoss(i, d); if (!p) return;
    x.done.add(p.id);
    if (p.ice) { this.thaw(i, d); return; }
    this.g[i] = null; this.gems++;
    x.clear.push({ i, id: p.id, c: p.c, sp: p.sp, d });
    if (p.c >= 0) this.goal('gem', p.c, 1);
    if (this.boss) x.dmg += p.c === this.boss.weak ? 2 : 1;
    if (p.sp) this.activate(i, p.sp, d, -1);
  }
  line(i, dir, d) {
    this.ctx.fx.push({ k: 'line', dir, i, d }); const w = this.w, r = Math.floor(i / w), c = i % w;
    if (dir === 'h') for (let q = 0; q < w; q++) this.hit(r * w + q, d + Math.abs(q - c) * 38);
    else for (let q = 0; q < this.h; q++) this.hit(q * w + c, d + Math.abs(q - r) * 38);
  }
  area(i, rad, d) {
    this.ctx.fx.push({ k: 'burst', i, rad, d }); const r = Math.floor(i / this.w), c = i % this.w;
    for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) this.hit(this.idx(r + a, c + b), d + 60 + Math.hypot(a, b) * 45);
  }
  aimAt() {
    let best = -1, bs = -1; const want = t => this.goals.some(g => g.t === t && g.left > 0);
    for (let i = 0; i < this.n; i++) {
      const p = this.g[i]; if (this.hole[i] || this.ctx.aim.has(i) || (p && this.ctx.done.has(p.id)) || !p || p.t === 'acorn') continue;
      let s = this.rng();
      if (p.t === 'crate') s += want('crate') ? 12 : 3; if (p.t === 'vine') s += want('vine') ? 13 : 7;
      if (this.moss[i] && want('moss')) s += 10; if (p.ice) s += want('ice') ? 12 : 2;
      if (p.t === 'gem' && this.goals.some(g => g.t === 'gem' && g.left && g.c === p.c)) s += 6;
      if (p.fuse && p.fuse < 5) s += 9; if (this.boss && p.c === this.boss.weak) s += 4; if (p.sp) s += this.boss ? 6 : -1;
      const u = this.up(i); if (u >= 0 && this.g[u] && this.g[u].t === 'acorn') s += 11;
      if (s > bs) { bs = s; best = i; }
    }
    if (best >= 0) this.ctx.aim.add(best); return best;
  }
  fly(i, n, d, carry) {
    for (let k = 0; k < n; k++) {
      const j = this.aimAt(); if (j < 0) return; const dd = d + 90 * k;
      this.ctx.fx.push({ k: 'fly', i, j, d: dd });
      if (carry === 'h' || carry === 'v') this.line(j, carry, dd + 480); else if (carry === 'b') this.area(j, this.m.wide ? 2 : 1, dd + 480); else this.hit(j, dd + 480);
    }
  }
  activate(i, sp, d, color) {
    if (sp === 'h' || sp === 'v') { this.line(i, sp, d); if (this.m.cross && this.rng() < this.m.cross) this.line(i, sp === 'h' ? 'v' : 'h', d); }
    else if (sp === 'b') this.area(i, this.m.wide ? 2 : 1, d);
    else if (sp === 'f') { for (const j of this.near(i)) this.hit(j, d + 40); this.fly(i, 1 + (this.m.fly || 0), d); }
    else if (sp === 'p') {
      if (color < 0) { const k = {}; for (const p of this.g) if (p && p.t === 'gem' && p.c >= 0) k[p.c] = (k[p.c] || 0) + 1; color = +Object.keys(k).sort((a, b) => k[b] - k[a])[0]; if (isNaN(color)) return; }
      const to = []; this.g.forEach((p, j) => { if (p && p.t === 'gem' && p.c === color && !this.ctx.done.has(p.id)) to.push(j); });
      this.ctx.fx.push({ k: 'prism', i, to, d }); to.forEach((j, k) => this.hit(j, d + 200 + k * 28));
    }
  }
  endWave(out) {
    const x = this.ctx;
    for (const m of x.made) if (!this.g[m.i]) { const p = this.gem(m.sp === 'p' ? -1 : m.c); p.sp = m.sp; this.g[m.i] = p; m.p = { ...p }; }
    x.made = x.made.filter(m => m.p);
    for (const g of this.goals) if (g.t === 'vine') g.left = this.count(p => p.t === 'vine');
    if (this.boss && x.dmg) { x.dmg = Math.round(x.dmg * (1 + (this.m.boss || 0))); this.boss.hp = Math.max(0, this.boss.hp - x.dmg); this.goals[0].left = this.boss.hp; }
    delete x.done; delete x.aim; out.push(this.snap(x)); this.ctx = null;
    if (x.made.length && this.m.refund && this.playing && this.rng() < this.m.refund) { this.moves++; out.push(this.snap({ k: 'bonus', n: 1, why: 'Lucky clover' })); }
  }
  matchWave(groups, out, chain, also) {
    const x = this.begin(chain); const blocks = new Set();
    for (const g of groups) {
      if (g.make) x.made.push({ i: g.at, sp: g.make, c: g.c, from: [...g.cells] });
      g.cells.forEach(i => { for (const j of this.near(i)) if (this.g[j]) { if (this.g[j].t === 'crate' || this.g[j].t === 'vine') blocks.add(j); else if (this.m.iceAdj && this.g[j].ice && !g.cells.has(j)) blocks.add(j); } });
    }
    if (also) also();
    for (const g of groups) g.cells.forEach(i => this.hit(i, 0));
    blocks.forEach(j => { const p = this.g[j]; if (!p) return; if (p.t === 'gem') { if (p.ice && !x.done.has(p.id)) { x.done.add(p.id); this.thaw(j, 30); } } else this.hitBlock(j, 30, 1); });
    this.endWave(out);
  }

  // ---- gravity
  fresh(c) {
    if (this.acornOwed > 0 && this.count(p => p.t === 'acorn') < this.acornMax && this.rng() < .3) { this.acornOwed--; return { id: UID++, t: 'acorn', c: -1 }; }
    const p = this.gem(); const f = this.def.fuses || 0;
    if (f && this.playing && this.count(q => q.fuse) < f && this.rng() < .06) p.fuse = this.fuseLen();
    return p;
  }
  supplied(i) { for (;;) { const u = this.up(i); if (u < 0) return true; if (this.g[u]) return this.movable(this.g[u]); i = u; } }
  settle(out) {
    const tr = new Map(), sp = new Array(this.w).fill(0), { w } = this; let go = true, guard = 0;
    const step = (from, to) => { const p = this.g[from]; this.g[from] = null; this.g[to] = p; let t = tr.get(p.id); if (!t) tr.set(p.id, t = { id: p.id, path: [from] }); t.path.push(to); };
    while (go && guard++ < 400) {
      go = false;
      for (let i = this.n - 1; i >= 0; i--) {
        if (this.hole[i] || this.g[i]) continue; const u = this.up(i), c = i % w;
        if (u < 0) { const p = this.fresh(c); this.g[i] = p; sp[c]++; tr.set(p.id, { id: p.id, p: { ...p }, drop: sp[c], path: [i] }); go = true; continue; }
        if (this.g[u] && this.movable(this.g[u])) { step(u, i); go = true; continue; }
        if (!this.g[u] && this.supplied(i)) continue;
        if (this.supplied(i)) continue;
        const r = Math.floor(i / w);
        for (const dc of this.rng() < .5 ? [-1, 1] : [1, -1]) { const j = this.idx(r - 1, c + dc); if (j >= 0 && this.g[j] && this.movable(this.g[j])) { step(j, i); go = true; break; } }
      }
    }
    if (tr.size) out.push(this.snap({ k: 'fall', drops: [...tr.values()] }));
  }
  acorns(out) {
    const got = []; for (let i = 0; i < this.n; i++) if (this.g[i] && this.g[i].t === 'acorn' && this.isExit(i)) { got.push({ i, id: this.g[i].id }); this.g[i] = null; this.goal('acorn', 0, 1); }
    if (got.length) out.push(this.snap({ k: 'acorn', got })); return got.length;
  }
  won() { return this.goals.every(g => g.left <= 0); }
  cascade(out, chain) {
    let guard = 0;
    for (;;) {
      do this.settle(out); while (this.acorns(out));
      if (guard++ > 60) break;
      const g = this.findGroups(); if (!g.length) break;
      const lucky = this.won(), at = out.length; this.matchWave(g, out, ++chain);
      if (lucky) { const L = this.luck, pay = 1 + Math.floor(L.chains / 5); L.chains++; L.coins += pay; out[at].lucky = { n: L.chains, pay, coins: L.coins }; }
      if (this.playing && chain === 4) {
        if (this.m.bell && this.chainMoves < 2) { this.chainMoves++; this.moves++; out.push(this.snap({ k: 'bonus', n: 1, why: 'Cascade bell' })); }
      }
      if (this.playing && chain === 3 && this.m.streak && !this.won()) this.convert(out, this.m.streak);
    }
    return chain;
  }
  convert(out, n, kinds) {
    const c = []; this.g.forEach((p, i) => { if (p && p.t === 'gem' && !p.sp && !p.ice && !p.fuse) c.push(i); }); const to = [];
    while (n-- > 0 && c.length) { const i = c.splice(this.ri(c.length), 1)[0], p = this.g[i]; p.sp = this.pick(kinds || ['h', 'v', 'b', 'f']); to.push({ i, id: p.id, sp: p.sp }); }
    if (to.length) out.push(this.snap({ k: 'convert', to })); return to;
  }

  // ---- player actions
  swap(i, j) {
    const a = this.g[i], b = this.g[j]; if (!this.canSwap(i) || !this.canSwap(j)) return [{ k: 'bad', i, j }];
    if (!this.valid(i, j)) return [{ k: 'bad', i, j }];
    const out = [], g = this.g; this.playing = true; this.moves--; this.vineHit = false;
    g[i] = b; g[j] = a; out.push(this.snap({ k: 'swap', i, j, a: a.id, b: b.id }));
    if ((a.sp && b.sp) || a.sp === 'p' || b.sp === 'p') this.combo(i, j, a, b, out);
    else {
      const gr = this.findGroups([j, i]);
      this.matchWave(gr, out, 1, () => { for (const [k, p] of [[j, a], [i, b]]) if (p.sp) this.hit(k, 0); });
    }
    this.finish(out); return out;
  }
  combo(i, j, a, b, out) { // a now sits at j, b at i
    const x = this.begin(1); const eat = (k, p) => { this.hitMoss(k, 0); x.done.add(p.id); this.g[k] = null; x.clear.push({ i: k, id: p.id, c: p.c, sp: p.sp, d: 0 }); if (p.c >= 0) this.goal('gem', p.c, 1); if (this.boss) x.dmg += 2; };
    const ln = s => s === 'h' || s === 'v', s = a.sp, t = b.sp, r = Math.floor(j / this.w), c = j % this.w;
    if (s === 'p' && t === 'p') { eat(j, a); eat(i, b); x.fx.push({ k: 'nova', i: j, d: 0 }); for (let k = 0; k < this.n; k++) { const d = Math.hypot(Math.floor(k / this.w) - r, k % this.w - c); const q = this.g[k]; if (q && q.sp) q.sp = ''; this.hit(k, 150 + d * 80); } }
    else if (s === 'p' || t === 'p') {
      const [pi, pr, oi, o] = s === 'p' ? [j, a, i, b] : [i, b, j, a]; x.big = true; eat(pi, pr);
      if (o.sp) { // every gem of that colour becomes the partner's power
        const to = []; this.g.forEach((p, k) => { if (p && p.t === 'gem' && p.c === o.c && !p.ice) { if (!p.sp) p.sp = ln(o.sp) ? this.pick(['h', 'v']) : o.sp; to.push(k); } });
        x.fx.push({ k: 'prism', i: pi, to, d: 0, turn: to.map(k => this.g[k].sp) }); to.forEach((k, q) => this.hit(k, 420 + q * 70));
      } else this.activate(pi, 'p', 0, o.c);
    } else {
      eat(j, a); eat(i, b); x.big = true;
      if (ln(s) && ln(t)) { this.line(j, 'h', 0); this.line(j, 'v', 0); }
      else if (s === 'b' && t === 'b') this.area(j, this.m.wide ? 3 : 2, 0);
      else if (s === 'f' && t === 'f') { for (const k of this.near(j)) this.hit(k, 40); this.fly(j, 3 + 2 * (this.m.fly || 0), 0); }
      else if (s === 'f' || t === 'f') { for (const k of this.near(j)) this.hit(k, 40); this.fly(j, 1 + (this.m.fly || 0), 0, s === 'f' ? t : s); }
      else for (let q = -1; q < 2; q++) { let k = this.idx(r + q, c); if (k >= 0) this.line(k, 'h', 60 * Math.abs(q)); k = this.idx(r, c + q); if (k >= 0) this.line(k, 'v', 60 * Math.abs(q)); }
    }
    this.endWave(out);
  }
  fire(i) { // set off a power gem where it stands
    const p = this.g[i]; if (!p || !p.sp || p.ice) return []; const out = []; this.playing = true; this.moves--; this.vineHit = false;
    this.begin(1); this.hit(i, 0); this.endWave(out); this.finish(out); return out;
  }
  finish(out) {
    this.cascade(out, 1);
    if (!this.won()) this.endTurn(out);
    if (!this.won() && !this.legal().length) this.shuffle(out);
    this.playing = false;
  }
  endTurn(out) {
    this.turn++;
    // vines creep if none was cut this turn
    const vines = []; this.g.forEach((p, i) => { if (p && p.t === 'vine') vines.push(i); });
    if (vines.length && !this.vineHit && !(this.m.vineSlow && this.turn % 2) && vines.length < this.n * .3) {
      const o = []; for (const i of vines) for (const j of this.near(i)) { const p = this.g[j]; if (p && p.t === 'gem' && !p.sp && !p.ice) o.push([i, j]); }
      if (o.length) this.plant(out, ...this.pick(o));
    }
    let boom = []; const tick = []; this.g.forEach((p, i) => { if (p && p.fuse) { p.fuse--; if (p.fuse <= 0) boom.push({ i, id: p.id }); else tick.push({ id: p.id, n: p.fuse }); } });
    if (tick.length || boom.length) { const lose = Math.min(this.moves, boom.length * 2); this.moves -= lose; out.push(this.snap({ k: 'fuse', tick, boom, lose })); }
    const b = this.boss; if (b) { b.timer--; if (b.timer <= 0) { b.timer = b.every; this.bossAct(out); } else out.push(this.snap({ k: 'boss', act: '' })); }
  }
  plant(out, i, j) { const old = this.g[j].id, p = { id: UID++, t: 'vine', hp: 1, c: -1 }; this.g[j] = p; for (const g of this.goals) if (g.t === 'vine') g.left = this.count(q => q.t === 'vine'); out.push(this.snap({ k: 'vine', i, j, old, p: { ...p } })); }
  bossAct(out) {
    const b = this.boss, rage = b.hp < b.max * .5 ? 1 : 0; let c = []; this.g.forEach((p, i) => { if (p && p.t === 'gem' && !p.sp && !p.ice && !p.fuse) c.push(i); });
    const take = n => { const a = []; while (n-- > 0 && c.length) a.push(c.splice(this.ri(c.length), 1)[0]); return a; }, ev = { k: 'boss', act: b.kind, put: [] };
    const crate = (i, hp) => { const old = this.g[i].id, p = { id: UID++, t: 'crate', hp, c: -1 }; this.g[i] = p; ev.put.push({ i, old, p: { ...p } }); }, ice = i => { this.g[i].ice = 1; ev.put.push({ i, id: this.g[i].id, ice: 1 }); };
    const room = this.count(p => p.t !== 'gem') < this.n * .28;
    if (b.kind === 0 && room) take(2 + rage).forEach(i => crate(i, 1));
    if (b.kind === 1 && room) take(1 + rage).forEach(i => { const old = this.g[i].id, p = { id: UID++, t: 'vine', hp: 1, c: -1 }; this.g[i] = p; ev.put.push({ i, old, p: { ...p } }); });
    if (b.kind === 2) take(4 + rage).forEach(ice);
    if (b.kind === 3 && room) take(2 + rage).forEach(i => crate(i, 2));
    if (b.kind === 4) { take(4).forEach(ice); if (room) take(1 + rage).forEach(i => crate(i, 2)); }
    if (b.kind === 5) { take(1 + rage).forEach(i => { this.g[i].fuse = this.fuseLen() - 3; ev.put.push({ i, id: this.g[i].id, fuse: this.g[i].fuse }); }); take(2 + rage).forEach(ice); }
    b.weak = this.pick(this.colors.filter(k => k !== b.weak)); out.push(this.snap(ev));
  }
  shuffle(out) {
    const c = []; this.g.forEach((p, i) => { if (p && p.t === 'gem' && !p.ice) c.push(i); });
    for (let t = 0; t < 150; t++) {
      const ps = c.map(i => this.g[i]); for (let i = ps.length - 1; i > 0; i--) { const j = this.ri(i + 1); [ps[i], ps[j]] = [ps[j], ps[i]]; }
      c.forEach((i, k) => this.g[i] = ps[k]); if (t > 60) for (const i of c) if (!this.g[i].sp) this.g[i].c = this.pick(this.colors);
      if (!this.findGroups().length && this.legal().length) break;
    }
    if (out) out.push(this.snap({ k: 'shuffle', at: c.map(i => ({ i, id: this.g[i].id, c: this.g[i].c })) }));
  }
  // cat tricks: cost no move
  trick(name, i) {
    const out = [], w = this.w; this.playing = true;
    if (name === 'gale') this.convert(out, 3 + (this.m.power || 0));
    else if (name === 'mirage') { const n = 3 + (this.m.power || 0); this.moves += n; out.push(this.snap({ k: 'bonus', n, why: 'Mirage' })); }
    else {
      this.begin(1);
      if (name === 'pounce') { this.ctx.fx.push({ k: 'burst', i, rad: 1, d: 0 }); this.hit(i, 0); for (const j of this.near(i)) this.hit(j, 60); if (this.m.power) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) this.hit(this.idx(Math.floor(i / w) + a, i % w + b), 90); }
      if (name === 'burrow') { this.line(i, 'h', 0); if (this.m.power) this.line(i, 'v', 0); }
      if (name === 'tide') { const c = this.col(i); if (c < 0) { this.ctx = null; this.playing = false; return []; } const to = []; this.g.forEach((p, k) => { if (p && p.c === c && p.t === 'gem') to.push(k); }); this.ctx.fx.push({ k: 'prism', i, to, d: 0 }); to.forEach((k, q) => this.hit(k, 120 + q * 25)); }
      if (name === 'avalanche') { for (let k = 0; k < this.n; k++) { const p = this.g[k]; if (p && (p.t === 'crate' || p.t === 'vine' || p.ice || this.moss[k])) { this.ctx.fx.push({ k: 'spark', i: k, d: k * 6 }); this.hit(k, k * 6); } } if (this.boss) { this.ctx.dmg += 12 + 6 * (this.m.power || 0); } }
      if (name === 'starfall') this.fly(w >> 1, 8 + 3 * (this.m.power || 0), 0);
      this.endWave(out);
    }
    this.cascade(out, 1); if (!this.won() && !this.legal().length) this.shuffle(out); this.playing = false; return out;
  }
  finale() {
    const out = [], n = Math.min(8, this.moves); this.m = { ...this.m, refund: 0 }; this.boss = null; this.goals = [];
    if (n) this.convert(out, n, ['h', 'v', 'b']);
    for (let t = 0; t < 4; t++) { const s = []; this.g.forEach((p, i) => { if (p && p.sp) s.push(i); }); if (!s.length) break; this.begin(1); s.forEach((i, k) => this.hit(i, k * 110)); this.endWave(out); this.cascade(out, 1); }
    return out;
  }
}
root.Board = Board;
})(typeof window !== 'undefined' ? window : globalThis);
