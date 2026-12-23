/* Catwalk: all sound is synthesised. Snd.fx(name, n) for effects, Snd.music(land) for the tune. */
(function (root) {
'use strict';
let ac, master, fxBus, muBus, echo, timer, land = -1, step = 0, next = 0; const on = { sound: true, music: true };
const SC = [[0, 2, 4, 7, 9], [0, 2, 3, 7, 9], [0, 2, 4, 7, 11], [0, 1, 4, 5, 7], [0, 2, 5, 7, 9], [0, 3, 5, 7, 10]];
const TUNE = [ // root midi, bpm, chord roots (scale steps), plucky voice
  { k: 60, bpm: 92, ch: [0, 3, 4, 3], w: 'triangle' }, { k: 57, bpm: 84, ch: [0, 4, 3, 1], w: 'triangle' }, { k: 62, bpm: 88, ch: [0, 2, 3, 1], w: 'sine' },
  { k: 58, bpm: 96, ch: [0, 1, 0, 3], w: 'triangle' }, { k: 64, bpm: 72, ch: [0, 3, 1, 4], w: 'sine' }, { k: 55, bpm: 78, ch: [0, 2, 4, 1], w: 'triangle' }];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function init() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ac = new A(); } catch (e) { return; }
  master = ac.createDynamicsCompressor(); master.connect(ac.destination); fxBus = ac.createGain(); fxBus.gain.value = on.sound ? .5 : 0; fxBus.connect(master); muBus = ac.createGain(); muBus.gain.value = on.music ? .3 : 0; muBus.connect(master);
  echo = ac.createDelay(1); echo.delayTime.value = .33; const fb = ac.createGain(); fb.gain.value = .35; const lp = ac.createBiquadFilter(); lp.frequency.value = 1800; echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(muBus);
  next = ac.currentTime + .1; timer = setInterval(tick, 60);
}
function tone(bus, type, f, t, dur, vol, f2, cut) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur); let end = g;
  if (cut) { const l = ac.createBiquadFilter(); l.frequency.value = cut; g.connect(l); end = l; } o.connect(g); end.connect(bus); o.start(t); o.stop(t + dur + .03); return end;
}
let nb; function hiss(t, dur, vol, f, f2, q) {
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.Q.value = q || 1; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b); b.connect(g); g.connect(fxBus); s.start(t); s.stop(t + dur + .02);
}
const last = {};
const FX = {
  tap: t => tone(fxBus, 'sine', 620, t, .08, .25, 820), swap: t => { hiss(t, .12, .14, 900, 2200); tone(fxBus, 'sine', 380, t, .1, .14, 560); }, bad: t => { tone(fxBus, 'triangle', 220, t, .12, .3, 160); tone(fxBus, 'triangle', 180, t + .09, .14, .3, 130); },
  match(t, n) { const s = SC[0], m = 67 + s[n % 5] + 12 * Math.floor(n / 5); for (const [k, v] of [[0, .3], [7, .14], [12, .12]]) tone(fxBus, 'triangle', hz(Math.min(100, m + k)), t + k * .003, .38, v); hiss(t, .09, .1, 4200, 6500); },
  make: t => [72, 76, 79, 84].forEach((m, i) => tone(fxBus, 'triangle', hz(m), t + i * .045, .3, .2)), line: t => { hiss(t, .34, .35, 600, 5200, .8); tone(fxBus, 'sawtooth', 880, t, .28, .1, 180, 2400); },
  burst: t => { tone(fxBus, 'sine', 150, t, .42, .75, 38); hiss(t, .32, .42, 1600, 180, .6); }, fly: t => tone(fxBus, 'sine', 900, t, .42, .16, 1700), prism: t => { for (let i = 0; i < 9; i++) tone(fxBus, 'triangle', hz(72 + SC[0][i % 5] + 12 * Math.floor(i / 5)), t + i * .04, .42, .15); },
  crate: t => { hiss(t, .14, .42, 700, 260, 1.4); tone(fxBus, 'square', 130, t, .1, .13, 70, 700); }, ice: t => { [2600, 3400, 4300].forEach((f, i) => tone(fxBus, 'sine', f, t + i * .025, .16, .1)); hiss(t, .12, .16, 6000, 3000); }, vine: t => hiss(t, .18, .3, 1300, 500, 2),
  land: t => tone(fxBus, 'sine', 190, t, .07, .16, 110), acorn: t => [67, 71, 74, 79].forEach((m, i) => tone(fxBus, 'sine', hz(m), t + i * .06, .3, .25)), coin: t => { tone(fxBus, 'square', 1320, t, .07, .07); tone(fxBus, 'square', 1760, t + .06, .2, .07); },
  win: t => [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { tone(fxBus, 'triangle', hz(m), t + i * .09, .7, .25); tone(fxBus, 'sine', hz(m + 12), t + i * .09, .5, .1); }), lose: t => [67, 63, 60, 55].forEach((m, i) => tone(fxBus, 'triangle', hz(m), t + i * .17, .5, .28)),
  hurt: t => { tone(fxBus, 'square', 220, t, .16, .16, 90, 1200); hiss(t, .1, .22, 900, 300); }, roar: t => { tone(fxBus, 'sawtooth', 110, t, .5, .32, 55, 650); tone(fxBus, 'sawtooth', 116, t, .5, .22, 52, 650); hiss(t, .4, .2, 300, 120); }, star: (t, n) => { tone(fxBus, 'triangle', hz(76 + n * 4), t, .5, .28); tone(fxBus, 'sine', hz(88 + n * 4), t, .5, .12); },
  ready: t => [79, 86].forEach((m, i) => tone(fxBus, 'sine', hz(m), t + i * .09, .4, .2)), learn: t => [60, 67, 72, 76, 79].forEach((m, i) => tone(fxBus, 'triangle', hz(m), t + i * .07, .8, .22)), step: t => tone(fxBus, 'sine', 300, t, .06, .14, 200), fuse: t => hiss(t, .2, .12, 5200, 7000, 3), heal: t => [64, 69, 76].forEach((m, i) => tone(fxBus, 'sine', hz(m), t + i * .1, .5, .24))
};
function fx(n, a) { if (!ac || !on.sound || ac.state !== 'running') return; const t = ac.currentTime, gap = { match: 0, tap: 0 }[n] === 0 ? .02 : .045; if (t - (last[n] || 0) < gap) return; last[n] = t; FX[n](t + .005, a || 0); }
function tick() {
  if (!ac || ac.state !== 'running' || land < 0) return; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
  const T = TUNE[land], sc = SC[land], len = 30 / T.bpm; // eighth notes
  while (next < ac.currentTime + .25) {
    if (on.music) {
      const bar = Math.floor(step / 8), b = step % 8, root0 = T.ch[bar % 4], deg = d => T.k + sc[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5), rnd = x => { const v = Math.sin((step + 1) * 12.9898 + x * 78.233 + (bar >> 2) * 3.7) * 43758.5453; return v - Math.floor(v); };
      if (b === 0) { for (const d of [0, 2, 4]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = hz(deg(root0 + d) - 12); g.gain.setValueAtTime(0, next); g.gain.linearRampToValueAtTime(.13, next + len * 2); g.gain.linearRampToValueAtTime(0, next + len * 8.6); o.connect(g); g.connect(muBus); o.start(next); o.stop(next + len * 9); } }
      if (b === 0 || b === 5) tone(muBus, 'sine', hz(deg(root0) - 24), next, len * 3, .34);
      if (rnd(1) < [.95, .35, .7, .4, .85, .4, .65, .35][b]) { const d = root0 + [0, 2, 4, 5, 4, 2, 6, 3][(b + bar) % 8]; const n = tone(muBus, T.w, hz(deg(d) + 12), next, len * 2.4, .2, 0, 3200); n.connect(echo); }
      if ((bar >> 2) % 2 && b % 2 === 0 && rnd(2) < .4) { const n = tone(muBus, 'sine', hz(deg(root0 + Math.floor(rnd(3) * 5)) + 24), next, len * 3, .1); n.connect(echo); }
    }
    next += len; step++;
  }
}
root.Snd = { init, fx, music(l) { land = l; }, set(k, v) { on[k] = v; if (ac) (k === 'sound' ? fxBus : muBus).gain.setTargetAtTime(v ? (k === 'sound' ? .5 : .3) : 0, ac.currentTime, .05); }, hush() { if (ac) ac.suspend(); }, wake() { if (ac) ac.resume(); } };
})(window);
