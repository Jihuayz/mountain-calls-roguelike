// main.js — When the Mountain Calls: turn-based ASCII roguelike rules.
// One @, nine connected regions, one seeded quest (relic, curse or beast),
// a true clue, gear that gates the dangers, and a pass that changes on
// the way back down. Death ends the run; the outcome is always reported.

import {
  COLS, GEAR, QUESTS, REGIONS, ROWS, generatePass, isWalkable, regionIndex,
} from './world.js';
import { draw } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 14);
const shot = params.get('shot');

export const G = {
  state: 'title',        // title play dead won
  seed,
  pass: null,
  player: null,
  turn: 0,
  log: [],
  explored: new Set(),
  visitedRegions: new Set(),
  gear: new Set(),
  clueRead: false,
  questDone: false,
  storm: false,
  kills: 0,
  darkTurns: 0,
  message: '',
};

const key = (x, y) => `${x},${y}`;

function logLine(text) {
  G.log.unshift(text);
  G.log = G.log.slice(0, 7);
  G.message = text;
}

function sightRadius() {
  const region = regionIndex(G.player.x, G.player.y);
  if (region === 4 && !G.gear.has('lantern')) return 2.6; // Lantern Cave, unlit
  return G.gear.has('lantern') ? 9.5 : 7.5;
}

export function isVisible(x, y) {
  const dx = x - G.player.x;
  const dy = (y - G.player.y) * 1.35;
  return Math.hypot(dx, dy) <= sightRadius();
}

function markExplored() {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (isVisible(x, y)) G.explored.add(key(x, y));
    }
  }
  G.visitedRegions.add(regionIndex(G.player.x, G.player.y));
}

function newRun() {
  G.pass = generatePass(G.seed);
  G.player = { x: G.pass.start.x, y: G.pass.start.y, hp: 24, maxHp: 24 };
  G.turn = 0;
  G.log = [];
  G.explored = new Set();
  G.visitedRegions = new Set();
  G.gear = new Set();
  G.clueRead = false;
  G.questDone = false;
  G.storm = false;
  G.kills = 0;
  G.darkTurns = 0;
  G.state = 'play';
  markExplored();
  const quest = QUESTS[G.pass.questKind];
  logLine(`The mountain calls. Quest: ${quest.title}.`);
  logLine('Find the clue tablet ≡, gather gear, mind the high regions.');
}

function monsterAt(x, y) {
  return G.pass.monsters.find((m) => m.hp > 0 && m.x === x && m.y === y);
}

function itemAt(x, y) {
  return G.pass.items.find((i) => i.x === x && i.y === y);
}

function hurtPlayer(amount, cause) {
  G.player.hp -= amount;
  sfx.hurt();
  if (G.player.hp <= 0) {
    G.player.hp = 0;
    G.state = 'dead';
    G.deathCause = cause;
    sfx.death();
    logLine(`You died ${cause}. The pass keeps another name.`);
  }
}

function triggerStorm() {
  // The way back is not the way up: rockfalls seal two corridors (the
  // long way round stays open), snow starts, and fresh things wake.
  G.storm = true;
  const { grid, regionCenters } = G.pass;
  const seal = (a, b) => {
    const mx = Math.floor((regionCenters[a].x + regionCenters[b].x) / 2);
    const my = Math.floor((regionCenters[a].y + regionCenters[b].y) / 2);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (grid[my + dy] && grid[my + dy][mx + dx] === '.') grid[my + dy][mx + dx] = '▲';
      }
    }
  };
  seal(4, 5); // cave <-> pinewood
  seal(3, 4); // scree <-> cave
  const rng = G.pass.rng;
  for (const region of [5, 7, 8, 6]) {
    const c = regionCenters[region];
    G.pass.monsters.push({
      glyph: 'w', name: 'storm wolf', hp: 9, maxHp: 9, atk: 3,
      x: c.x + Math.floor(rng() * 5) - 2, y: c.y + Math.floor(rng() * 3) - 1,
      region, awake: true, isBeast: false,
    });
  }
  sfx.storm();
  logLine('⛈ The storm breaks! Rockfalls seal the cave corridors — the pass has changed. Get back to the gate ⌂!');
}

function completeQuest(how) {
  G.questDone = true;
  sfx.quest();
  logLine(how);
  triggerStorm();
}

function interact(item) {
  const quest = QUESTS[G.pass.questKind];
  if (item.kind === 'clue') {
    G.clueRead = true;
    sfx.clue();
    logLine(quest.clue);
    G.pass.items = G.pass.items.filter((i) => i !== item);
    return true;
  }
  if (item.kind === 'gear') {
    G.gear.add(item.gear);
    if (item.gear === 'charm') { G.player.maxHp += 6; G.player.hp += 6; }
    sfx.pickup();
    logLine(`Picked up the ${GEAR[item.gear].name} ${item.glyph} — ${GEAR[item.gear].blurb}.`);
    G.pass.items = G.pass.items.filter((i) => i !== item);
    return true;
  }
  if (item.kind === 'ration') {
    const healed = Math.min(8, G.player.maxHp - G.player.hp);
    G.player.hp += healed;
    sfx.pickup();
    logLine(`Trail ration % — ate well, +${healed} HP.`);
    G.pass.items = G.pass.items.filter((i) => i !== item);
    return true;
  }
  if (item.kind === 'quest') {
    if (G.pass.questKind === 'relic') {
      G.pass.items = G.pass.items.filter((i) => i !== item);
      completeQuest('✦ The Dawn Relic is in your pack, warm as sunrise. Now carry it home.');
      return true;
    }
    if (G.pass.questKind === 'curse') {
      if (!G.clueRead) {
        logLine('☠ The curse stone hums. Iron will not crack it — you need the word from the clue tablet ≡.');
        sfx.bump();
        return false;
      }
      G.pass.items = G.pass.items.filter((i) => i !== item);
      completeQuest('☠ You speak the word. The curse stone splits like ice on the tarn — the curse is broken!');
      return true;
    }
  }
  return true;
}

function attackMonster(monster) {
  const base = G.gear.has('sword') ? 6 : 3;
  let dmg = base + Math.floor(G.pass.rng() * 3);
  if (monster.isBeast && !G.gear.has('sword')) {
    dmg = 1;
    logLine('Your bare hands glance off the beast’s hide — the clue warned you: find the sword /!');
  }
  monster.hp -= dmg;
  monster.awake = true;
  sfx.hit();
  if (monster.hp <= 0) {
    G.kills++;
    logLine(`You slay the ${monster.name} ${monster.glyph}!`);
    if (monster.isBeast) completeQuest('B The Hollow Beast falls silent. The pass breathes again — head home.');
  } else {
    logLine(`You hit the ${monster.name} for ${dmg} (${monster.hp} HP left).`);
  }
}

function monstersTurn() {
  const p = G.player;
  for (const m of G.pass.monsters) {
    if (m.hp <= 0 || G.state !== 'play') continue;
    const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
    if (d <= 7) m.awake = true;
    if (!m.awake) continue;
    if (d === 1) {
      const dmg = Math.max(1, m.atk + Math.floor(G.pass.rng() * 2) - (G.gear.has('charm') ? 1 : 0));
      logLine(`The ${m.name} ${m.glyph} mauls you for ${dmg}!`);
      hurtPlayer(dmg, `under the claws of a ${m.name}`);
      continue;
    }
    // Greedy step toward the player, never through rock or each other.
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: m.x + dx, y: m.y + dy }))
      .filter((t) => isWalkable(G.pass.grid, t.x, t.y) && !monsterAt(t.x, t.y) && !(t.x === p.x && t.y === p.y))
      .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
    if (options.length && Math.abs(options[0].x - p.x) + Math.abs(options[0].y - p.y) < d) {
      m.x = options[0].x;
      m.y = options[0].y;
    }
  }
}

function terrainHazards() {
  const region = regionIndex(G.player.x, G.player.y);
  const rng = G.pass.rng;
  if ((region === 3 || region === 1) && !G.gear.has('boots') && rng() < 0.22) {
    logLine(region === 3 ? 'The scree slides under you — spiked boots b would hold.' : 'Glacier ice! You slip and crack a knee — spiked boots b would hold.');
    hurtPlayer(1, 'slipping on the high ice');
  }
  if (region === 4 && !G.gear.has('lantern')) {
    G.darkTurns++;
    if (G.darkTurns % 6 === 0) {
      logLine('The cave dark presses in. Without a lantern ☼ it is eating you slowly.');
      hurtPlayer(1, 'lost in the Lantern Cave dark');
    }
  } else {
    G.darkTurns = 0;
  }
}

function tryMove(dx, dy) {
  if (G.state !== 'play') return;
  const nx = G.player.x + dx;
  const ny = G.player.y + dy;
  const monster = monsterAt(nx, ny);
  if (monster) {
    attackMonster(monster);
  } else if (!isWalkable(G.pass.grid, nx, ny)) {
    sfx.bump();
    return; // bumping rock costs no turn
  } else if (regionIndex(nx, ny) === 8 && !G.gear.has('rope')) {
    logLine('⌒ The cliff path drops away — you need a climbing rope § to cross here.');
    sfx.bump();
    return;
  } else {
    const item = itemAt(nx, ny);
    if (item && item.kind === 'quest' && G.pass.questKind === 'curse' && !G.clueRead) {
      interact(item);
      return;
    }
    G.player.x = nx;
    G.player.y = ny;
    sfx.step();
    if (item) interact(item);
    const region = REGIONS[regionIndex(nx, ny)];
    if (!G.visitedRegions.has(regionIndex(nx, ny))) {
      logLine(`— ${region.name} —`);
    }
    if (nx === G.pass.gate.x && ny === G.pass.gate.y && G.questDone) {
      G.state = 'won';
      sfx.win();
      logLine('⌂ Home through the gate, quest complete. The mountain lets you go — this time.');
    }
  }
  G.turn++;
  terrainHazards();
  if (G.state === 'play') monstersTurn();
  markExplored();
}

function waitTurn() {
  if (G.state !== 'play') return;
  G.turn++;
  logLine('You catch your breath and listen to the wind.');
  terrainHazards();
  if (G.state === 'play') monstersTurn();
  markExplored();
}

// --- input ---------------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const MOVES = {
  arrowup: [0, -1], w: [0, -1], k: [0, -1],
  arrowdown: [0, 1], s: [0, 1], j: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], h: [-1, 0],
  arrowright: [1, 0], d: [1, 0], l: [1, 0],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'enter' || k === ' ') {
    e.preventDefault();
    if (G.state === 'title') newRun();
    else if (G.state === 'dead' || G.state === 'won') { G.seed++; newRun(); }
    else if (k === ' ') waitTurn();
    return;
  }
  if (k === '.') { waitTurn(); return; }
  if (k === 'm') { setMuted(!isMuted()); return; }
  if (k === 'r' && G.state !== 'title') { newRun(); return; }
  const move = MOVES[k];
  if (move) {
    e.preventDefault();
    if (G.state === 'title') newRun();
    else tryMove(move[0], move[1]);
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (G.state === 'title') { newRun(); return; }
  if (G.state === 'dead' || G.state === 'won') { G.seed++; newRun(); return; }
  // Click a neighbouring tile to step or strike that way.
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * 1280;
  const py = ((e.clientY - rect.top) / rect.height) * 720;
  const tx = Math.floor((px - 14) / 15);
  const ty = Math.floor((py - 64) / 19);
  const dx = Math.sign(tx - G.player.x);
  const dy = Math.sign(ty - G.player.y);
  if (dx || dy) tryMove(dx, dy);
});

// --- screenshot presets ----------------------------------------------------

function applyShot(name) {
  // Pick a seed whose quest is the relic, so presets tell one story.
  let s = G.seed;
  while (generatePass(s).questKind !== 'relic') s++;
  G.seed = s;
  newRun();
  if (name === 'title') { G.state = 'title'; return; }
  if (name === 'pass') {
    // Mid-pass in the pinewood: lantern + boots found, clue read, wolves near.
    G.gear = new Set(['lantern', 'boots']);
    G.clueRead = true;
    G.turn = 84;
    G.player.hp = 19;
    const c = G.pass.regionCenters[5];
    G.player.x = c.x;
    G.player.y = c.y;
    G.pass.items = G.pass.items.filter((i) => !(i.kind === 'gear' && (i.gear === 'lantern' || i.gear === 'boots')));
    G.log = [
      '— Pinewood —',
      QUESTS.relic.clue,
      'Picked up the spiked boots b — no slipping on scree or ice.',
      'A pass wolf w circles in the trees…',
    ];
    // The screenshot shows a pass already scouted on the way up.
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) G.explored.add(key(x, y));
    G.visitedRegions = new Set([6, 7, 5, 4, 8]);
    markExplored();
    return;
  }
  if (name === 'shrine') {
    // At the summit, relic in sight, sword + charm carried, ogre awake.
    G.gear = new Set(['lantern', 'boots', 'sword', 'rope']);
    G.clueRead = true;
    G.turn = 163;
    G.player.hp = 16;
    G.player.maxHp = 24;
    G.player.x = G.pass.target.x - 3;
    G.player.y = G.pass.target.y + 1;
    G.pass.items = G.pass.items.filter((i) => i.kind === 'quest' || i.kind === 'ration');
    for (const m of G.pass.monsters) if (m.region === 0) m.awake = true;
    G.log = [
      '— Summit Shrine —',
      '✧ First light touches the shrine stones.',
      'The Dawn Relic ✦ glows ahead. Take it — then run the storm home.',
    ];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) G.explored.add(key(x, y));
    G.visitedRegions = new Set([6, 7, 5, 4, 3, 0, 1]);
    markExplored();
    return;
  }
  if (name === 'outcome') {
    G.gear = new Set(['lantern', 'boots', 'sword', 'rope', 'charm']);
    G.clueRead = true;
    G.questDone = true;
    G.storm = true;
    G.turn = 241;
    G.kills = 7;
    G.player.hp = 11;
    G.player.maxHp = 30;
    G.player.x = G.pass.gate.x;
    G.player.y = G.pass.gate.y;
    G.visitedRegions = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    G.state = 'won';
    G.log = ['⌂ Home through the gate, quest complete.'];
    markExplored();
    return;
  }
}

if (shot) applyShot(shot);
else {
  G.pass = generatePass(G.seed);
  G.player = { x: G.pass.start.x, y: G.pass.start.y, hp: 24, maxHp: 24 };
  markExplored();
}

window.__game = G;

function frame() {
  draw(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
