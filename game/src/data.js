// Bellwarden data: grid, terrain, unit kinds and the three harbor maps.
// Pure data only. Rules live in engine.js, drawing in render.js.

export const GRID_W = 11;
export const GRID_H = 8;

export const TERRAIN = {
  '.': { name: 'Quay stones', walk: true, cover: 0, note: 'Open ground.' },
  ',': { name: 'Market plaza', walk: true, cover: 0, note: 'Open ground.' },
  'r': { name: 'Rubble', walk: true, cover: 1, note: 'Cover: 1 less damage taken here.' },
  'p': { name: 'Pier', walk: true, cover: 0, pier: true, note: 'Pier: +1 range for ranged wardens.' },
  '~': { name: 'Harbor water', walk: false, water: true, note: 'Shoved in: 3 damage, then 1 a round.' },
  '#': { name: 'Harbor building', walk: false, building: true, note: 'A building. If it falls, the city bleeds.' },
};

// kind: silhouette + weapon. push > 0 shoves away, push < 0 drags toward.
export const KINDS = {
  bulwark: {
    label: 'Bulwark', side: 'player', hp: 9, move: 3, min: 1, max: 1, dmg: 3, push: 2,
    weapon: 'Breakwater Ram', ability: 'Anchor Slam',
    blurb: 'A walking breakwater. Rams foes two tiles; walls stop them hard.',
    abilityText: 'Anchor Slam: 2 damage and push 2 to every foe beside you.',
    color: '#f4b942', dark: '#8a5a12',
  },
  lancer: {
    label: 'Lancer', side: 'player', hp: 7, move: 4, min: 2, max: 3, dmg: 2, push: -1,
    weapon: 'Harpoon Winch', ability: 'Skewer Line',
    blurb: 'Harpoons drag foes one tile closer, into water, rubble or a friend.',
    abilityText: 'Skewer Line: 3 damage to every foe in a straight line, range 4.',
    color: '#38d6c4', dark: '#0f6f63',
  },
  mortar: {
    label: 'Bell Mortar', side: 'player', hp: 6, move: 3, min: 2, max: 4, dmg: 2, push: 1, splash: true,
    weapon: 'Bell Mortar', ability: 'Full Salvo',
    blurb: 'Lobs a harbor bell. The splash shoves everything it touches.',
    abilityText: 'Full Salvo: 2 damage and push 1 in a 3x3 block, range 4.',
    color: '#ff7a59', dark: '#96351f',
  },
  tidecaller: {
    label: 'Tidecaller', side: 'player', hp: 7, move: 4, min: 1, max: 3, dmg: 1, push: 1, healer: true,
    weapon: 'Mending Current', ability: 'Surge',
    blurb: 'Mends a warden for 3, or shoves a foe with a fist of harbor water.',
    abilityText: 'Surge: push every foe 1 tile away from you and mend allies 2.',
    color: '#7cc7ff', dark: '#245b8f',
  },
  leviathan: {
    label: 'Leviathan', side: 'enemy', hp: 48, move: 2, min: 1, max: 1, dmg: 5, push: 1, w: 2, h: 2, boss: true,
    weapon: 'Harbor Slam', blurb: 'It came for the bell. Its slam covers four tiles at once.',
    color: '#e5484d', dark: '#6e1420',
  },
  skitter: {
    label: 'Skitter', side: 'enemy', hp: 5, move: 4, min: 1, max: 1, dmg: 2, push: 0,
    weapon: 'Riptide Bite', blurb: 'Fast, brittle, and it bites whatever stands in the red.',
    color: '#c86dd7', dark: '#5e2a6e',
  },
  spitter: {
    label: 'Spitter', side: 'enemy', hp: 6, move: 3, min: 2, max: 4, dmg: 2, push: 0,
    weapon: 'Brine Lob', blurb: 'Lobs brine over the rooftops. The red tile is the whole warning.',
    color: '#9be15d', dark: '#3f6b1e',
  },
};

export const WARDENS = [
  { kind: 'bulwark', name: 'Moss' },
  { kind: 'lancer', name: 'Vela' },
  { kind: 'mortar', name: 'Bram' },
  { kind: 'tidecaller', name: 'Senn' },
];

// rows: terrain chars. spawns: [kind, name, x, y]. buildings get HP by letter case in legend below.
export const MAPS = [
  {
    name: 'Map 1 · Harbor Steps',
    objective: 'Kill the Leviathan. Keep the harbor standing.',
    rows: [
      '.....#.....',
      '..r...#..r..',
      '....,,.....',
      '.#..,pp,..#.',
      '.#...pp....#',
      '....rr.....',
      '..r.....r..',
      '~~~~~~~~~~~',
    ],
    wardens: [[4, 5], [2, 4], [6, 5], [8, 4]],
    foes: [
      ['leviathan', 'Old Bell-Eater', 4, 0],
      ['skitter', 'Skitter', 2, 1],
      ['skitter', 'Skitter', 8, 1],
      ['spitter', 'Spitter', 9, 2],
    ],
    buildingHp: 6,
  },
  {
    name: 'Map 2 · Cannery Row',
    objective: 'Two spitters shell the row. Shove them into their own red.',
    rows: [
      '..#.....#..',
      '..#..r..#..',
      '....,,,....',
      '.rr..#..rr.',
      '....ppp....',
      '.#...p...#.',
      '...r...r...',
      '~~~~~~~~~~~',
    ],
    wardens: [[3, 5], [5, 4], [7, 5], [5, 6]],
    foes: [
      ['leviathan', 'Mother of Wrecks', 7, 0],
      ['spitter', 'Spitter', 1, 2],
      ['spitter', 'Spitter', 9, 2],
      ['skitter', 'Skitter', 5, 1],
      ['skitter', 'Skitter', 2, 3],
    ],
    buildingHp: 5,
  },
  {
    name: 'Map 3 · The Drowned Bell',
    objective: 'The bell tower is the city now. Nothing gets past you.',
    rows: [
      '.....#.....',
      '..r..#..r..',
      '....###....',
      '.#...p...#.',
      '.#..ppp..#.',
      '....rrr....',
      '..r.....r..',
      '~~~~~~~~~~~',
    ],
    wardens: [[4, 5], [2, 4], [6, 5], [8, 4]],
    foes: [
      ['leviathan', 'The Drowned Bell', 4, 0],
      ['skitter', 'Skitter', 1, 2],
      ['skitter', 'Skitter', 9, 2],
      ['spitter', 'Spitter', 5, 3],
      ['skitter', 'Skitter', 5, 1],
    ],
    buildingHp: 7,
    bossHp: 64,
  },
];
