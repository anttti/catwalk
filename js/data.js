/* Catwalk: skills (kept for good), tricks (kept for good), charms (one run only). */
(function (root) {
'use strict';
// Skill tree. cost[] = embers per rank. need = skill that must have a rank first.
const BRANCHES = [
  { id: 'den', name: 'Den', color: '#d8452f' }, { id: 'hunt', name: 'Hunt', color: '#e88a1a' },
  { id: 'luck', name: 'Luck', color: '#2f9a62' }, { id: 'tail', name: 'Tails', color: '#2b7fb8' }
];
const SKILLS = [
  { id: 'heart', b: 'den', icon: 'heart', name: 'Warm den', cost: [40, 110, 240], text: r => tr('Start every run with {n} more {n|heart|hearts}.', { n: r }) },
  { id: 'paws', b: 'den', icon: 'paw', name: 'Steady paws', need: 'heart', cost: [50, 140, 280], text: r => tr('{n} extra {n|move|moves} on every level.', { n: r }) },
  { id: 'wind', b: 'den', icon: 'wind', name: 'Second wind', need: 'paws', cost: [90, 200], text: r => tr('Once in each land, running out of moves gives you {n} more.', { n: r * 2 + 1 }) },
  { id: 'rest', b: 'den', icon: 'tent', name: 'Deep sleep', need: 'wind', cost: [80], text: () => tr('Camps heal 2 hearts, not 1.') },
  { id: 'home', b: 'den', icon: 'shield', name: 'Homeward', need: 'rest', cost: [260], text: () => tr('Guardians restore all your hearts when beaten.') },

  { id: 'kindle', b: 'hunt', icon: 'flame', name: 'Kindling', cost: [35, 120, 260], text: r => tr('Start every level with {n} power {n|gem|gems} on the board.', { n: r }) },
  { id: 'bane', b: 'hunt', icon: 'claw', name: 'Guardian’s bane', need: 'kindle', cost: [50, 120, 220], text: r => tr('Deal {n}% more damage to guardians.', { n: r * 12 }) },
  { id: 'streak', b: 'hunt', icon: 'chain', name: 'Hot streak', need: 'bane', cost: [130, 260], text: r => r > 1 ? tr('A chain of 3 turns 2 gems into power gems.') : tr('A chain of 3 turns a gem into a power gem.') },
  { id: 'swarm', b: 'hunt', icon: 'fly', name: 'Swarm', need: 'streak', cost: [240], text: () => tr('Fireflies strike one more target.') },
  { id: 'spark', b: 'hunt', icon: 'prism', name: 'First light', need: 'swarm', cost: [380], text: () => tr('Start hard levels and guardians with a prism.') },

  { id: 'nose', b: 'luck', icon: 'coin', name: 'Quick nose', cost: [25, 70, 140], text: r => tr('Find {n}% more coins.', { n: r * 20 }) },
  { id: 'bag', b: 'luck', icon: 'bag', name: 'Packed bag', need: 'nose', cost: [70, 180], text: r => r > 1 ? tr('Start every run by choosing 1 of 3 charms.') : tr('Start every run with a random charm.') },
  { id: 'eye', b: 'luck', icon: 'eye', name: 'Keen eye', need: 'bag', cost: [160], text: () => tr('Choose from 4 charms, not 3.') },
  { id: 'ember', b: 'luck', icon: 'ember', name: 'Ember heart', need: 'eye', cost: [80, 170, 280], text: r => tr('Earn {n}% more embers.', { n: r * 15 }) },
  { id: 'haggle', b: 'luck', icon: 'scale', name: 'Haggler', need: 'ember', cost: [120], text: () => tr('Everything at the merchant costs 25% less.') },

  { id: 'quick', b: 'tail', icon: 'bolt', name: 'Quick study', cost: [30, 90, 180], text: r => tr('Tricks charge {n}% faster.', { n: r * 12 }) },
  { id: 'tail2', b: 'tail', icon: 'tail', name: 'Second tail', need: 'quick', cost: [100], text: () => tr('Carry two tricks at once.') },
  { id: 'ready', b: 'tail', icon: 'hour', name: 'Head start', need: 'tail2', cost: [60, 150], text: r => tr('Tricks start every level {n}% charged.', { n: r * 35 }) },
  { id: 'tail3', b: 'tail', icon: 'tail', name: 'Third tail', need: 'ready', cost: [280], text: () => tr('Carry three tricks at once.') },
  { id: 'master', b: 'tail', icon: 'star', name: 'Trick master', need: 'tail3', cost: [420], text: () => tr('Every trick becomes stronger.') }
];
// Tricks: charged by clearing gems. aim: needs a tile. from: land whose guardian teaches it.
const TRICKS = [
  { id: 'pounce', icon: 'paw', name: 'Pounce', need: 34, aim: 1, from: -1, text: 'Smash a gem and the four around it.', up: 'Smash a 3 by 3 square.' },
  { id: 'burrow', icon: 'burrow', name: 'Burrow', need: 46, aim: 1, from: 0, text: 'Dig through a whole row.', up: 'Dig through a row and a column.' },
  { id: 'gale', icon: 'wind', name: 'Leaf gale', need: 58, from: 1, text: 'Turn 3 gems into power gems.', up: 'Turn 4 gems into power gems.' },
  { id: 'tide', icon: 'wave', name: 'High tide', need: 66, aim: 1, from: 2, text: 'Wash away every gem of one colour.' },
  { id: 'mirage', icon: 'sun', name: 'Mirage', need: 80, from: 3, text: 'Gain 3 moves.', up: 'Gain 4 moves.' },
  { id: 'avalanche', icon: 'snow', name: 'Avalanche', need: 74, from: 4, text: 'Hit every crate, vine, ice block and moss tile once.' },
  { id: 'starfall', icon: 'star', name: 'Starfall', need: 84, from: 5, text: 'Release 8 fireflies.', up: 'Release 11 fireflies.' }
];
const CHARMS = [
  { id: 'hour', icon: 'hour', name: 'Brass hourglass', text: '2 extra moves on every level.' },
  { id: 'thermos', icon: 'heart', name: 'Hot soup flask', text: 'One more heart, filled right away.' },
  { id: 'flint', icon: 'line', name: 'Flint and steel', text: 'Start every level with a beam gem.' },
  { id: 'powder', icon: 'burst', name: 'Pepper pouch', text: 'Start every level with a burst gem.' },
  { id: 'jar', icon: 'fly', name: 'Firefly jar', text: 'Start every level with a firefly.' },
  { id: 'shard', icon: 'prism', name: 'Rainbow shard', text: 'Start hard levels and guardians with a prism.' },
  { id: 'sugar', icon: 'fly', name: 'Sugar water', text: 'Fireflies strike one more target.' },
  { id: 'big', icon: 'burst', name: 'Big drum', text: 'Bursts reach one tile further.' },
  { id: 'cross', icon: 'line', name: 'Crossroads sign', text: 'Beams have a 35% chance to fire both ways.' },
  { id: 'pick', icon: 'pick', name: 'Badger’s pickaxe', text: 'Crates take double damage.' },
  { id: 'salt', icon: 'snow', name: 'Pinch of salt', text: 'Matches also melt the ice next to them.' },
  { id: 'scythe', icon: 'leaf', name: 'Moon scythe', text: 'Thick moss clears in one hit.' },
  { id: 'fang', icon: 'claw', name: 'Whetstone', text: 'Deal 25% more damage to guardians.' },
  { id: 'purse', icon: 'coin', name: 'Velvet purse', text: 'Find 50% more coins.' },
  { id: 'clover', icon: 'clover', name: 'Lucky clover', text: 'Making a power gem has a 15% chance to give a move.' },
  { id: 'bell', icon: 'bell', name: 'Cascade bell', text: 'A chain of 4 gives a move, twice per level.' },
  { id: 'feather', icon: 'feather', name: 'Goose feather', text: 'Levels need one acorn fewer.' },
  { id: 'honey', icon: 'honey', name: 'Honey pot', text: 'Collect 12% fewer gems.' },
  { id: 'wet', icon: 'drop', name: 'Morning dew', text: 'Fuse gems burn 5 turns longer.' },
  { id: 'shears', icon: 'shears', name: 'Garden shears', text: 'Vines spread half as often.' },
  { id: 'storm', icon: 'bolt', name: 'Storm bottle', text: 'Tricks charge 30% faster.' },
  { id: 'phoenix', icon: 'flame', name: 'Phoenix plume', text: 'Once, when your last heart goes out, get one back.' },
  { id: 'moon', icon: 'moon', name: 'Moon milk', text: 'Unused moves pay double coins.' },
  { id: 'lamp', icon: 'ember', name: 'Glass lantern', text: 'Earn 25% more embers.' }
];
// Turn skills + charms into the numbers the board understands.
function mods(sk, charms, def) {
  const s = id => sk[id] || 0, c = id => charms.includes(id), start = [];
  const kinds = ['l', 'f', 'b']; for (let i = 0; i < s('kindle'); i++) start.push(kinds[(i + def.n) % 3]);
  if (c('flint')) start.push('l'); if (c('powder')) start.push('b'); if (c('jar')) start.push('f');
  if (def.hard || def.boss) { if (s('spark')) start.push('p'); if (c('shard')) start.push('p'); }
  return {
    start, moves: s('paws') + (c('hour') ? 2 : 0), boss: s('bane') * .12 + (c('fang') ? .25 : 0), streak: s('streak'),
    fly: s('swarm') + (c('sugar') ? 1 : 0), wide: c('big'), cross: c('cross') ? .35 : 0, crate2: c('pick'), iceAdj: c('salt'), moss2: c('scythe'),
    refund: c('clover') ? .15 : 0, bell: c('bell'), acornLess: c('feather') ? 1 : 0, collectCut: c('honey') ? .12 : 0, fuse: c('wet') ? 5 : 0, vineSlow: c('shears'), power: s('master')
  };
}
const slots = sk => 1 + (sk.tail2 ? 1 : 0) + (sk.tail3 ? 1 : 0);
const chargeRate = (sk, ch) => 1 + (sk.quick || 0) * .12 + (ch.includes('storm') ? .3 : 0);
// Rewards. first = this lantern was never lit before.
function reward(def, left, total, first, sk, ch, night) {
  const stars = left >= total * .3 ? 3 : left >= total * .12 ? 2 : 1;
  const coins = Math.round((7 + def.land + (def.hard ? 8 : 0) + (def.boss ? 15 : 0) + Math.min(10, left) * (ch.includes('moon') ? 2 : 1)) * (1 + (sk.nose || 0) * .2 + (ch.includes('purse') ? .5 : 0)));
  const embers = Math.round((stars + (def.land >> 1) + (def.hard ? 3 : 0) + (def.boss ? 12 + def.land * 4 : 0) + (first ? 3 + def.land : 0)) * (1 + (sk.ember || 0) * .15 + (ch.includes('lamp') ? .25 : 0) + (night || 0) * .2));
  return { stars, coins, embers };
}
root.Data = { BRANCHES, SKILLS, TRICKS, CHARMS, mods, slots, chargeRate, reward };
})(typeof window !== 'undefined' ? window : globalThis);
