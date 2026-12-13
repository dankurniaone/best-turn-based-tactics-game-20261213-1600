// Emberfall Tactics: unit classes, terrain rules, and the three campaign maps.
// Everything the balance numbers live in is here, so engine.js stays pure rules.

export const TERRAIN = {
  '.': { name: 'Plains', cost: 1, cover: 0, def: 0, note: 'Open ground. No bonus.' },
  'f': { name: 'Forest', cost: 2, cover: 25, def: 1, note: 'Cover: attackers lose 25% hit. Move cost 2.' },
  'h': { name: 'Hill', cost: 2, cover: 0, def: 1, note: 'High ground: +1 range and +15% hit for ranged units.' },
  'w': { name: 'River', cost: 99, cover: 0, def: 0, note: 'Impassable. Cross at the bridge.' },
  'b': { name: 'Bridge', cost: 1, cover: 0, def: 0, note: 'A narrow crossing. Hold it or rush it.' },
  '+': { name: 'Fort', cost: 1, cover: 10, def: 3, note: 'Heals 6 HP each round. +3 defence.' },
  'r': { name: 'Ruins', cost: 2, cover: 20, def: 2, note: 'Broken walls: 20% cover, +2 defence.' },
};

export const CLASSES = {
  knight: {
    title: 'Knight', glyph: 'K', hp: 36, atk: 12, def: 5, move: 4, range: [1, 1], speed: 5,
    ability: 'Shield Wall', cooldown: 3, color: '#4da3ff', trim: '#ffd166',
    blurb: 'Armoured front line. Shield Wall grants a 12 point shield to self and adjacent allies.',
  },
  archer: {
    title: 'Archer', glyph: 'A', hp: 25, atk: 11, def: 2, move: 5, range: [2, 3], speed: 8,
    ability: 'Piercing Shot', cooldown: 3, color: '#7bd88a', trim: '#f4e3b2',
    blurb: 'Long bow, dead zone up close. Piercing Shot ignores defence and never misses.',
  },
  pyromancer: {
    title: 'Pyromancer', glyph: 'P', hp: 23, atk: 14, def: 1, move: 4, range: [1, 2], speed: 6,
    ability: 'Ember Nova', cooldown: 4, color: '#ff8a5c', trim: '#ffe29a',
    blurb: 'Fragile artillery. Ember Nova burns every enemy beside the target tile.',
  },
  cleric: {
    title: 'Cleric', glyph: 'C', hp: 27, atk: 7, def: 3, move: 4, range: [1, 2], speed: 7,
    ability: 'Mend', cooldown: 0, color: '#f2f0e4', trim: '#ffd166',
    blurb: 'Mend heals an ally for 13 and cleanses poison and stun. Range 2.',
  },
  scout: {
    title: 'Scout', glyph: 'S', hp: 27, atk: 10, def: 2, move: 6, range: [1, 1], speed: 10,
    ability: 'Venom Dagger', cooldown: 2, color: '#c792ff', trim: '#a7f3d0',
    blurb: 'Fastest unit on the field. Venom Dagger poisons for 4 damage a round.',
  },
  brute: {
    title: 'Brute', glyph: 'B', hp: 40, atk: 13, def: 4, move: 4, range: [1, 1], speed: 4,
    ability: 'Shield Wall', cooldown: 3, color: '#e05252', trim: '#ffb3a7',
    blurb: 'A wall of muscle that hits like a falling gate.',
  },
  stinger: {
    title: 'Stinger', glyph: 'T', hp: 26, atk: 10, def: 2, move: 6, range: [1, 1], speed: 9,
    ability: 'Venom Dagger', cooldown: 2, color: '#ff6b9d', trim: '#ffd1e3',
    blurb: 'Quick, spiteful, and fond of poison.',
  },
  hexer: {
    title: 'Hexer', glyph: 'X', hp: 24, atk: 13, def: 1, move: 4, range: [1, 2], speed: 6,
    ability: 'Ember Nova', cooldown: 4, color: '#b388ff', trim: '#ff9e9e',
    blurb: 'Curses ground as happily as people. Keep your squad spread out.',
  },
  acolyte: {
    title: 'Acolyte', glyph: 'Y', hp: 26, atk: 7, def: 3, move: 4, range: [1, 2], speed: 7,
    ability: 'Mend', cooldown: 0, color: '#ff9e7a', trim: '#fff3e0',
    blurb: 'Patches up the warband. Kill the healer first, as always.',
  },
  warlord: {
    title: 'Warlord', glyph: 'W', hp: 46, atk: 14, def: 5, move: 5, range: [1, 1], speed: 7,
    ability: 'War Stomp', cooldown: 4, color: '#c62828', trim: '#ffd166',
    blurb: 'Boss of the bastion. War Stomp stuns everyone standing next to him.',
  },
};

const MAP1 = {
  name: 'Map 1 · Ember Ford',
  objective: 'Defeat the raiders holding the ford',
  rows: [
    '....ff....h.',
    '..f.....f...',
    '....ww..r...',
    '.h..ww....f.',
    '....bb...+..',
    '..f.ww......',
    '....ww..ff..',
    '.r..ww....h.',
    '....ff......',
  ],
  player: [
    ['knight', 'Bram', 1, 4], ['archer', 'Wren', 0, 3], ['pyromancer', 'Sola', 0, 5],
    ['cleric', 'Miren', 1, 6], ['scout', 'Fenn', 2, 4],
  ],
  enemy: [
    ['brute', 'Ghor', 9, 4], ['stinger', 'Vex', 8, 3], ['hexer', 'Odile', 10, 5],
    ['acolyte', 'Sable', 10, 3], ['stinger', 'Rook', 8, 6],
  ],
};

const MAP2 = {
  name: 'Map 2 · Thornwood Ambush',
  objective: 'Break the ambush in the thornwood',
  rows: [
    '.ff....ff.h.',
    'fff..rr..ff.',
    '.f..f..f..f.',
    '...f.++.f...',
    '.h...ff...h.',
    '...f....f...',
    '.f..wwbb.f..',
    'ff..ww...ff.',
    '.ff.ww..ff..',
  ],
  player: [
    ['knight', 'Bram', 1, 4], ['archer', 'Wren', 0, 2], ['pyromancer', 'Sola', 0, 6],
    ['cleric', 'Miren', 1, 5], ['scout', 'Fenn', 2, 3],
  ],
  enemy: [
    ['brute', 'Ghor', 10, 4], ['stinger', 'Vex', 8, 2], ['hexer', 'Odile', 10, 6],
    ['acolyte', 'Sable', 11, 4], ['stinger', 'Rook', 8, 7], ['brute', 'Maw', 9, 1],
  ],
};

const MAP3 = {
  name: 'Map 3 · The Warlord Bastion',
  objective: 'Slay Warlord Kharv. Reinforcements arrive on round 3',
  rows: [
    'r...ff..ff.r',
    '....r..r....',
    '..h......h..',
    '...wwbbww...',
    '.f.ww..ww.f.',
    '...wwbbww...',
    '..h..++..h..',
    '....r..r....',
    'r...ff..ff.r',
  ],
  player: [
    ['knight', 'Bram', 4, 7], ['archer', 'Wren', 3, 8], ['pyromancer', 'Sola', 8, 8],
    ['cleric', 'Miren', 7, 7], ['scout', 'Fenn', 5, 8],
  ],
  enemy: [
    ['warlord', 'Kharv', 5, 1], ['brute', 'Ghor', 4, 2], ['hexer', 'Odile', 7, 1],
    ['acolyte', 'Sable', 6, 0], ['stinger', 'Vex', 3, 1], ['stinger', 'Rook', 8, 2],
  ],
  wave: {
    round: 3,
    units: [['brute', 'Maw', 0, 0], ['stinger', 'Pell', 11, 0]],
  },
};

export const MAPS = [MAP1, MAP2, MAP3];
export const GRID_W = 12;
export const GRID_H = 9;
