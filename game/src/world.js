// world.js — generates the seeded mountain pass: nine connected regions
// in a 3×3 arrangement, each with its own terrain and dangers, corridors
// carved between neighbours, one quest per seed (relic, curse or beast),
// a true clue, and gear placed so the pass gates its own dangers.

export const COLS = 57;
export const ROWS = 33;
const RW = 19; // region width in tiles
const RH = 11; // region height in tiles

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Region themes by position; the summit (top-right) holds the quest, the
// gate (bottom-left) is where every run starts and must return to.
export const REGIONS = [
  { name: 'Summit Shrine', terrain: 'shrine', floor: '.', decor: '✧' },
  { name: 'Glacier Teeth', terrain: 'glacier', floor: '·', decor: '❄' },
  { name: 'The Beast\'s Hollow', terrain: 'hollow', floor: '.', decor: '♣' },
  { name: 'Scree Slope', terrain: 'scree', floor: ':', decor: '▲' },
  { name: 'Lantern Cave', terrain: 'cave', floor: '.', decor: '♦' },
  { name: 'Pinewood', terrain: 'pine', floor: '.', decor: '♠' },
  { name: 'Gate Meadow', terrain: 'meadow', floor: '.', decor: '❀' },
  { name: 'Frozen Tarn', terrain: 'tarn', floor: '~', decor: '≈' },
  { name: 'Cliff Path', terrain: 'cliff', floor: '.', decor: '⌒' },
];
// index = row * 3 + col, row 0 at the top. Gate = 6 (bottom-left),
// summit = 0 (top-left) — the long diagonal is the journey.

export const QUESTS = {
  relic: {
    title: 'Recover the Dawn Relic',
    goal: 'Take the Dawn Relic ✦ from the Summit Shrine and carry it back to the gate ⌂.',
    clue: 'The tablet reads: “The relic sleeps where the first light touches. The dark below it eats the unlit — carry a lantern, or the cave will carry you.”',
    targetGlyph: '✦',
    targetName: 'Dawn Relic',
  },
  curse: {
    title: 'Break the Pass Curse',
    goal: 'Shatter the curse stone ☠ at the Summit Shrine, then return to the gate ⌂.',
    clue: 'The tablet reads: “Iron cannot crack the curse stone; only the word can. Learn it here, speak it there — and mind the scree on your way down.”',
    targetGlyph: '☠',
    targetName: 'curse stone',
  },
  beast: {
    title: 'Drive Out the Hollow Beast',
    goal: 'Slay the beast B in its hollow (top-right), then return to the gate ⌂.',
    clue: 'The tablet reads: “The beast’s hide turns bare hands and prayer alike. It fears only a proper blade — find the sword before you knock.”',
    targetGlyph: 'B',
    targetName: 'Hollow Beast',
  },
};

export const GEAR = {
  lantern: { glyph: '☼', name: 'lantern', blurb: 'lights the cave; wider sight' },
  rope: { glyph: '§', name: 'climbing rope', blurb: 'cross the cliff path safely' },
  sword: { glyph: '/', name: 'pass sword', blurb: 'real damage; the beast fears it' },
  boots: { glyph: 'b', name: 'spiked boots', blurb: 'no slipping on scree or ice' },
  charm: { glyph: '✚', name: 'ward charm', blurb: '+6 max HP, curse ward' },
};

const MONSTER_KINDS = [
  { glyph: 'g', name: 'goblin', hp: 6, atk: 2 },
  { glyph: 'w', name: 'pass wolf', hp: 8, atk: 3 },
  { glyph: 's', name: 'stone sprite', hp: 5, atk: 3 },
  { glyph: 'o', name: 'cave ogre', hp: 14, atk: 4 },
];

export function regionIndex(x, y) {
  const col = Math.min(2, Math.floor(x / RW));
  const row = Math.min(2, Math.floor(y / RH));
  return row * 3 + col;
}

export function generatePass(seed) {
  const rng = makeRng(seed * 2654435761);
  const questKind = ['relic', 'curse', 'beast'][Math.floor(rng() * 3)];
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('#'));
  const regionCenters = [];

  // Carve each region as an irregular chamber inside its cell.
  for (let r = 0; r < 9; r++) {
    const cx = (r % 3) * RW;
    const cy = Math.floor(r / 3) * RH;
    const x0 = cx + 2 + Math.floor(rng() * 2);
    const y0 = cy + 2 + Math.floor(rng() * 2);
    const x1 = cx + RW - 3 - Math.floor(rng() * 2);
    const y1 = cy + RH - 3 - Math.floor(rng() * 2);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1 || y === y0 || y === y1;
        if (edge && rng() < 0.45) continue; // ragged rim
        grid[y][x] = REGIONS[r].floor;
      }
    }
    // Scatter decor and a few interior rocks.
    for (let i = 0; i < 16; i++) {
      const x = x0 + Math.floor(rng() * (x1 - x0 + 1));
      const y = y0 + Math.floor(rng() * (y1 - y0 + 1));
      if (grid[y][x] === REGIONS[r].floor && rng() < 0.75) grid[y][x] = REGIONS[r].decor;
    }
    for (let i = 0; i < 4; i++) {
      const x = x0 + 2 + Math.floor(rng() * Math.max(1, x1 - x0 - 3));
      const y = y0 + 2 + Math.floor(rng() * Math.max(1, y1 - y0 - 3));
      if (grid[y][x] !== '#') grid[y][x] = '▲';
    }
    regionCenters.push({ x: Math.floor((x0 + x1) / 2), y: Math.floor((y0 + y1) / 2), x0, y0, x1, y1 });
  }

  // Corridors between orthogonal neighbours: all nine regions connected.
  const carve = (x, y) => { if (x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1) grid[y][x] = '.'; };
  const corridor = (a, b) => {
    let { x, y } = a;
    while (x !== b.x) { carve(x, y); x += Math.sign(b.x - x); }
    while (y !== b.y) { carve(x, y); y += Math.sign(b.y - y); }
    carve(x, y);
  };
  for (let r = 0; r < 9; r++) {
    if (r % 3 < 2) corridor(regionCenters[r], regionCenters[r + 1]);
    if (r < 6) corridor(regionCenters[r], regionCenters[r + 3]);
  }

  const freeTile = (region, avoid = []) => {
    const c = regionCenters[region];
    for (let tries = 0; tries < 200; tries++) {
      const x = c.x0 + Math.floor(rng() * (c.x1 - c.x0 + 1));
      const y = c.y0 + Math.floor(rng() * (c.y1 - c.y0 + 1));
      if (grid[y][x] === '#' || grid[y][x] === '▲') continue;
      if (avoid.some((p) => p.x === x && p.y === y)) continue;
      return { x, y };
    }
    return { x: c.x, y: c.y };
  };

  const gate = { ...regionCenters[6] };
  grid[gate.y][gate.x] = '⌂';
  const start = { x: gate.x + 1, y: gate.y };

  // Quest target: summit shrine (region 0), or the hollow (region 2).
  const targetRegion = questKind === 'beast' ? 2 : 0;
  const target = freeTile(targetRegion, [gate]);
  const items = [];
  if (questKind !== 'beast') {
    items.push({ kind: 'quest', glyph: QUESTS[questKind].targetGlyph, x: target.x, y: target.y });
  }

  // The true clue waits in the pinewood (region 5) or the tarn (region 7).
  const clueSpot = freeTile(rng() < 0.5 ? 5 : 7);
  items.push({ kind: 'clue', glyph: '≡', x: clueSpot.x, y: clueSpot.y });

  // Gear gates the dangers: lantern before the cave (4), rope for the
  // cliff (8), boots for scree (3) and glacier (1), sword for the beast.
  const gearSpots = [
    ['lantern', 6], ['rope', 7], ['boots', 5], ['sword', 3], ['charm', 4],
  ];
  for (const [kind, region] of gearSpots) {
    const spot = freeTile(region, [gate, start, target]);
    items.push({ kind: 'gear', gear: kind, glyph: GEAR[kind].glyph, x: spot.x, y: spot.y });
  }
  // Trail rations heal.
  for (const region of [5, 4, 1, 8]) {
    const spot = freeTile(region);
    items.push({ kind: 'ration', glyph: '%', x: spot.x, y: spot.y });
  }

  // Monsters: none in the gate meadow, worse the higher you climb.
  const monsters = [];
  const density = [2, 2, 2, 2, 2, 1, 0, 1, 1];
  for (let r = 0; r < 9; r++) {
    for (let i = 0; i < density[r]; i++) {
      const kind = MONSTER_KINDS[Math.min(3, Math.floor(rng() * (r < 3 ? 4 : 3)))];
      const spot = freeTile(r, [gate, start, target]);
      monsters.push({
        ...kind, x: spot.x, y: spot.y, maxHp: kind.hp,
        region: r, awake: false, isBeast: false,
      });
    }
  }
  if (questKind === 'beast') {
    monsters.push({
      glyph: 'B', name: 'Hollow Beast', hp: 26, maxHp: 26, atk: 5,
      x: target.x, y: target.y, region: 2, awake: false, isBeast: true,
    });
  }

  return { grid, questKind, gate, start, target, targetRegion, items, monsters, regionCenters, rng };
}

export function isWalkable(grid, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const ch = grid[y][x];
  return ch !== '#' && ch !== '▲';
}
