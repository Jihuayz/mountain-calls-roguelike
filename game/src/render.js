// render.js — draws When the Mountain Calls in coloured ASCII: the pass
// map with fog of war, @ in the middle of it, and a sidebar carrying the
// quest, the gear that gates the dangers, the nine-region minimap and the
// run log. Death and victory get a full outcome report.

import { COLS, GEAR, QUESTS, REGIONS, ROWS, regionIndex } from './world.js';
import { isVisible } from './main.js';

const MAP_X = 14;
const MAP_Y = 64;
const CELL_W = 15;
const CELL_H = 19;
const SIDE_X = 884;

const GLYPH_COLORS = {
  '#': '#4a5568', '▲': '#8a94a6', '.': '#5c6b5c', '·': '#b8d4e8',
  ':': '#a89878', '~': '#4a90c4', '≈': '#6ab0dc', '♠': '#3f9e57',
  '♣': '#2e7d46', '❀': '#e88ab0', '✧': '#ffd97a', '❄': '#dff2ff',
  '♦': '#9a7ae8', '⌒': '#c4a878', '⌂': '#ffd24a', '✦': '#ffe27a',
  '☠': '#e85a5a', '≡': '#7ad4e8', '☼': '#ffcf5a', '§': '#d4a878',
  '/': '#e8f2f8', 'b': '#b08a5a', '✚': '#8fe89a', '%': '#e8a85a',
  '@': '#ffffff', 'g': '#8fd45a', 'w': '#c4ccd4', 's': '#a8b8c8',
  'o': '#e88a4a', 'B': '#ff5040',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineHeight;
}

function drawMap(ctx, G) {
  const { grid, items, monsters } = G.pass;
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, SIDE_X, 720);
  // region backdrop tints, so the nine regions read at a glance
  const tints = ['#1d1a2e', '#16222e', '#1a2416', '#26221a', '#191426', '#14241a', '#1c2a1a', '#14222e', '#26201a'];
  for (let r = 0; r < 9; r++) {
    const rx = MAP_X + (r % 3) * 19 * CELL_W;
    const ry = MAP_Y + Math.floor(r / 3) * 11 * CELL_H;
    ctx.fillStyle = tints[r];
    ctx.fillRect(rx, ry, 19 * CELL_W, 11 * CELL_H);
  }
  ctx.font = 'bold 17px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const explored = G.explored.has(`${x},${y}`);
      if (!explored) continue;
      const visible = isVisible(x, y);
      const ch = grid[y][x];
      ctx.globalAlpha = visible ? 1 : 0.38;
      ctx.fillStyle = GLYPH_COLORS[ch] || '#9fb4a8';
      ctx.fillText(ch, MAP_X + x * CELL_W + CELL_W / 2, MAP_Y + y * CELL_H + 15);
    }
  }
  ctx.globalAlpha = 1;
  // items
  for (const item of items) {
    if (!isVisible(item.x, item.y)) continue;
    ctx.fillStyle = GLYPH_COLORS[item.glyph] || '#ffd97a';
    ctx.font = 'bold 18px "DejaVu Sans Mono", monospace';
    ctx.fillText(item.glyph, MAP_X + item.x * CELL_W + CELL_W / 2, MAP_Y + item.y * CELL_H + 15);
  }
  // monsters (only when seen; the beast is bigger)
  for (const m of monsters) {
    if (m.hp <= 0 || !isVisible(m.x, m.y)) continue;
    ctx.fillStyle = GLYPH_COLORS[m.glyph] || '#e85a5a';
    ctx.font = `bold ${m.isBeast ? 22 : 18}px "DejaVu Sans Mono", monospace`;
    ctx.fillText(m.glyph, MAP_X + m.x * CELL_W + CELL_W / 2, MAP_Y + m.y * CELL_H + 15);
    if (m.hp < m.maxHp) {
      const px = MAP_X + m.x * CELL_W;
      const py = MAP_Y + m.y * CELL_H + 16;
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(px + 1, py, CELL_W - 2, 3);
      ctx.fillStyle = '#ff6a55';
      ctx.fillRect(px + 1, py, (CELL_W - 2) * (m.hp / m.maxHp), 3);
    }
  }
  // the adventurer
  const p = G.player;
  const px = MAP_X + p.x * CELL_W + CELL_W / 2;
  const py = MAP_Y + p.y * CELL_H + 15;
  const glow = ctx.createRadialGradient(px, py - 6, 2, px, py - 6, 34);
  glow.addColorStop(0, 'rgba(255,230,160,0.5)');
  glow.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - 36, py - 42, 72, 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "DejaVu Sans Mono", monospace';
  ctx.fillText('@', px, py);
  ctx.textAlign = 'left';

  if (G.storm && G.state === 'play') {
    ctx.fillStyle = 'rgba(180,200,230,0.5)';
    ctx.font = '13px monospace';
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173 + G.turn * 37) % SIDE_X;
      const sy = (i * 97 + G.turn * 53) % 720;
      ctx.fillText('❄', sx, sy);
    }
  }
}

function drawHeader(ctx, G) {
  ctx.fillStyle = '#11161f';
  ctx.fillRect(0, 0, 1280, 54);
  ctx.fillStyle = '#e8eef4';
  ctx.font = '900 25px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('⛰ When the Mountain Calls', 18, 36);
  const region = REGIONS[regionIndex(G.player.x, G.player.y)];
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(
    `${region.name} · turn ${G.turn} · seed ${G.seed}${G.storm ? ' · ⛈ storm' : ''}`,
    420, 36,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = G.player.hp <= 6 ? '#ff8a7a' : '#8fe89a';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`♥ ${G.player.hp}/${G.player.maxHp}`, 1262, 36);
  ctx.textAlign = 'left';
}

function drawSidebar(ctx, G) {
  ctx.fillStyle = '#11161f';
  ctx.fillRect(SIDE_X, 54, 1280 - SIDE_X, 720 - 54);
  const x = SIDE_X + 20;
  const w = 1280 - SIDE_X - 40;
  const quest = QUESTS[G.pass.questKind];

  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(G.questDone ? 'QUEST COMPLETE — GET HOME ⌂' : 'QUEST', x, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(quest.title, x, 110);
  ctx.fillStyle = '#c4d4de';
  ctx.font = '13.5px system-ui, sans-serif';
  let y = wrapText(ctx, G.questDone ? 'The storm has changed the pass: rockfalls seal the cave corridors, storm wolves hunt the low regions. Reach the gate ⌂ in Gate Meadow.' : quest.goal, x, 132, w, 18);
  if (G.clueRead) {
    ctx.fillStyle = '#7ad4e8';
    ctx.font = 'italic 12.5px system-ui, sans-serif';
    y = wrapText(ctx, quest.clue, x, y + 4, w, 17);
  } else {
    ctx.fillStyle = '#7d94a6';
    ctx.font = '12.5px system-ui, sans-serif';
    y = wrapText(ctx, 'A true clue waits on a tablet ≡ somewhere in the pass. It never lies.', x, y + 4, w, 17);
  }

  // HP bar
  y += 8;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`♥ HP ${G.player.hp}/${G.player.maxHp} · kills ${G.kills}`, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 8, w, 11, 5);
  ctx.fill();
  ctx.fillStyle = G.player.hp <= 6 ? '#ff6a55' : '#6ad46a';
  roundRect(ctx, x, y + 8, Math.max(8, w * (G.player.hp / G.player.maxHp)), 11, 5);
  ctx.fill();
  y += 42;

  // gear
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('GEAR — found in the pass, gates the danger', x, y);
  y += 20;
  for (const [kind, gear] of Object.entries(GEAR)) {
    const owned = G.gear.has(kind);
    ctx.fillStyle = owned ? '#e8f2e8' : 'rgba(160,180,195,0.45)';
    ctx.font = `${owned ? 'bold ' : ''}14px "DejaVu Sans Mono", monospace`;
    ctx.fillText(`${owned ? '✓' : '·'} ${gear.glyph} ${gear.name}`, x, y);
    ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillStyle = owned ? '#9fc4a8' : 'rgba(140,160,175,0.45)';
    ctx.fillText(gear.blurb, x + 150, y);
    y += 20;
  }
  y += 8;

  // nine-region minimap
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('THE PASS — nine regions', x, y);
  y += 10;
  const cellW = (w - 16) / 3;
  const cellH = 44;
  for (let r = 0; r < 9; r++) {
    const rx = x + (r % 3) * (cellW + 8);
    const ry = y + Math.floor(r / 3) * (cellH + 8);
    const here = regionIndex(G.player.x, G.player.y) === r;
    const visited = G.visitedRegions.has(r);
    ctx.fillStyle = here ? 'rgba(255,210,74,0.28)' : visited ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, rx, ry, cellW, cellH, 8);
    ctx.fill();
    if (here) { ctx.strokeStyle = '#ffd24a'; ctx.stroke(); }
    ctx.fillStyle = visited ? '#e8eef4' : '#5c7080';
    ctx.font = 'bold 11px system-ui, sans-serif';
    const name = REGIONS[r].name.replace('The ', '').replace('\'s', '');
    wrapText(ctx, `${visited ? name : '???'}${r === 6 ? ' ⌂' : ''}${r === G.pass.targetRegion ? ' ✦' : ''}`, rx + 7, ry + 17, cellW - 12, 13);
  }
  y += 3 * (cellH + 8) + 14;

  // log
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('RUN LOG', x, y);
  y += 18;
  ctx.font = '12.5px system-ui, sans-serif';
  for (const line of G.log.slice(0, 5)) {
    ctx.fillStyle = line === G.log[0] ? '#ffffff' : '#93aab8';
    y = wrapText(ctx, line, x, y, w, 16) + 3;
    if (y > 668) break;
  }
  ctx.fillStyle = '#5c7080';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Arrows/WASD/vi keys move · bump to fight · . wait · M mute', x, 700);
}

function overlay(ctx, G) {
  if (G.state === 'play') return;
  ctx.fillStyle = 'rgba(8,12,18,0.66)';
  ctx.fillRect(0, 54, SIDE_X, 720 - 54);
  const cx = SIDE_X / 2;
  const panelW = 640;
  const panelH = G.state === 'title' ? 470 : 420;
  const py = (720 - panelH) / 2 + 24;
  ctx.fillStyle = 'rgba(17,23,33,0.97)';
  roundRect(ctx, cx - panelW / 2, py, panelW, panelH, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.textAlign = 'center';
  const quest = QUESTS[G.pass.questKind];
  if (G.state === 'title') {
    ctx.fillStyle = '#e8eef4';
    ctx.font = '900 40px Georgia, serif';
    ctx.fillText('⛰ When the Mountain Calls', cx, py + 64);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#c4d4de';
    const lines = [
      'An ASCII roguelike of one seeded mountain pass:',
      'nine connected regions, one @, one quest per seed —',
      'recover a relic, break a curse, or drive out a beast.',
      '',
      `This seed's quest: ${quest.title}`,
      'A true clue waits on a tablet ≡. Gear found in the pass',
      'gates its dangers: lantern for the cave, rope for the',
      'cliff, boots for scree and ice, a sword for the beast.',
      'Finish the quest and the storm changes the way home.',
      'Death ends the run, and the run reports its outcome.',
      '',
      'Arrows / WASD / vi keys move · bump monsters to fight',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, py + 108 + i * 26));
    ctx.fillStyle = '#8fe89a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER to enter the pass', cx, py + 108 + lines.length * 26 + 16);
  } else {
    const won = G.state === 'won';
    ctx.fillStyle = won ? '#8fe89a' : '#ff8a7a';
    ctx.font = '900 42px Georgia, serif';
    ctx.fillText(won ? '⌂ The mountain lets you go' : '✝ The pass keeps you', cx, py + 68);
    ctx.fillStyle = '#e8eef4';
    ctx.font = '17px system-ui, sans-serif';
    const gearList = [...G.gear].map((k) => GEAR[k].name).join(', ') || 'none';
    const lines = [
      won
        ? `Quest complete: ${quest.title}.`
        : `You died ${G.deathCause || 'in the pass'} on turn ${G.turn}.`,
      `Quest: ${quest.title}${G.questDone ? ' — done' : ' — unfinished'}`,
      `Turns: ${G.turn} · regions visited: ${G.visitedRegions.size}/9 · kills: ${G.kills}`,
      `Gear carried: ${gearList}`,
      `Clue tablet: ${G.clueRead ? 'read — it told the truth' : 'never found'}`,
      `HP at the end: ${G.player.hp}/${G.player.maxHp} · seed ${G.seed}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, py + 122 + i * 32));
    ctx.fillStyle = '#8fe89a';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('ENTER — a new seed, a new quest', cx, py + panelH - 38);
  }
  ctx.textAlign = 'left';
}

export function draw(ctx, G) {
  drawMap(ctx, G);
  drawHeader(ctx, G);
  drawSidebar(ctx, G);
  overlay(ctx, G);
}
