// Every screen you see: title, tide planner, the fishing HUD, the market fork, the shop and the
// season proof. Each screen draws itself and returns one action string (or null); main.js applies
// the action. Layout lives here, rules live in main.js.

import {
  BAITS, BRACKET, FIELD, FONT, LINES, MARKET, PALETTE, RODS, SEASON, SPOTS, TIDE_BANDS,
} from './config.js';
import { SPECIES, speciesById } from './fish.js';
import { titleFor, nextTier, purseFor, nextPrize } from './bracket.js';
import { money, moneyShort, oddsBelowWholesale, oddsTable, auctionEV, auctionRange, wholesale } from './market.js';
import { DEPTH_NAMES, depthZone, rodOf, lineOf, spotOf, STRIKE_MAX, strikeBonus } from './fishing.js';
import { bestBaitFor, journalMissing, journalRows } from './journal.js';
import { WEATHER_TIDE, spotSpeciesWeight } from './tides.js';
import {
  SCENE, bar, button, chip, drawAmbientFish, drawBed, drawBobber, drawDock, drawFish, drawLine,
  drawLilies, drawMarks, drawMotes, drawReeds, drawRipples, drawRod, drawSky, drawSplash,
  drawVignette, drawWater, panel, rule, stamp, stars, text, wrapText,
} from './render.js';

// ---------------------------------------------------------------------------------------------
// Shared pieces

function paperBackground(ctx) {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(23,37,43,0.04)';
  for (let y = 16; y < FIELD.height; y += 22) for (let x = 16; x < FIELD.width; x += 22) ctx.fillRect(x, y, 1.4, 1.4);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, FIELD.width - 4, FIELD.height - 4);
}

function header(ctx, game, section) {
  text(ctx, 'STILLWATER', 36, 52, { size: 30, weight: 900, font: FONT.serif, tracking: 1.5 });
  chip(ctx, `DAY ${game.day} / ${SEASON.days}`, 290, 29, { fill: PALETTE.ink, size: 11 });
  text(ctx, section, 36, 74, { size: 11, weight: 700, color: PALETTE.muted, tracking: 3 });
  const title = titleFor(game.hooks, game.scale);
  text(ctx, money(game.cash), 1244, 44, { align: 'right', size: 24, weight: 900, font: FONT.num });
  text(ctx, `${title.name} · ${title.score} PTS`, 1244, 68, { align: 'right', size: 11, weight: 700, color: PALETTE.muted });
  rule(ctx, 36, 86, 1244, 86, PALETTE.rule, 2);
}

function panelTitle(ctx, label, x, y, sub = null) {
  text(ctx, label, x, y, { size: 12, weight: 800, tracking: 2.5, color: PALETTE.ink });
  if (sub) text(ctx, sub, x, y + 15, { size: 9, weight: 600, color: PALETTE.muted, tracking: 0.5 });
}

function isHot(frame, rect) {
  const point = frame.pointer;
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function hitButton(ctx, frame, id, rect, label, options = {}) {
  const hot = isHot(frame, rect);
  button(ctx, rect, label, { ...options, fill: hot ? (options.hotFill ?? PALETTE.accent) : (options.fill ?? PALETTE.ink) });
  frame.region(id, rect.x, rect.y, rect.w, rect.h);
  return frame.pressed(id);
}

function fishRow(ctx, speciesId, weight, x, y, w, options = {}) {
  const species = speciesById(speciesId);
  const { index = 0, muted = false } = options;
  drawFish(ctx, speciesId, x + 26, y - 4, 40, 1, index * 0.8, { alpha: muted ? 0.4 : 1, wiggle: 0.6 });
  text(ctx, species.name, x + 56, y, { size: 12, weight: 700, color: muted ? PALETTE.muted : PALETTE.ink });
  text(ctx, `${weight.toFixed(1)} kg`, x + w, y, { size: 12, weight: 800, align: 'right', font: FONT.num });
}

function formatPoints(points) {
  return `${points}`;
}

/** Two dragonflies weaving over the water; pure decoration. */
function drawDragonflies(ctx, time) {
  for (let index = 0; index < 2; index += 1) {
    const x = 430 + index * 520 + Math.sin(time * 0.9 + index * 2) * 60;
    const y = 352 + index * 44 + Math.sin(time * 1.7 + index) * 14;
    const flap = Math.sin(time * 26 + index) * 0.5 + 0.6;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(23,37,43,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(-2, side * 5 * flap, 7, 2.4, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(4, side * 4 * flap, 6, 2, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(8, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------------------------
// Title

export function drawTitle(ctx, game, frame) {
  drawSky(ctx, 'sun', frame.time);
  drawWater(ctx, frame.time);
  drawBed(ctx, frame.time);
  drawAmbientFish(ctx, frame.time);
  drawDock(ctx, frame.time);
  drawReeds(ctx, frame.time);
  drawLilies(ctx, frame.time);
  drawMarks(ctx, frame.time);
  drawMotes(ctx, frame.time);
  drawDragonflies(ctx, frame.time);
  drawVignette(ctx);

  const box = { x: 250, y: 96, w: 780, h: 420 };
  panel(ctx, box.x, box.y, box.w, box.h, { fill: PALETTE.paper, border: PALETTE.ink, lw: 4 });
  text(ctx, 'STILLWATER', 640, 196, { size: 84, weight: 900, font: FONT.serif, align: 'center', tracking: 3 });
  text(ctx, 'A SEVEN-DAY SEASON ON THE LAKE', 640, 232, { size: 14, weight: 800, align: 'center', tracking: 4, color: PALETTE.accent });
  rule(ctx, 330, 252, 950, 252, PALETTE.rule, 2);
  const lines = [
    'Plan six casts on a tide table. Fight what bites.',
    'Sell the day wholesale or send it to auction.',
    'Climb the bracket from Ditch Minnow to Tidekeeper.',
  ];
  lines.forEach((line, index) => text(ctx, line, 640, 288 + index * 24, { size: 15, weight: 500, align: 'center', color: PALETTE.ink }));

  // A little tide ornament under the copy.
  ctx.save();
  ctx.strokeStyle = PALETTE.accent2;
  ctx.lineWidth = 2;
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.moveTo(560 + index * 40, 358);
    ctx.quadraticCurveTo(570 + index * 40, 352, 580 + index * 40, 358);
    ctx.stroke();
  }
  ctx.restore();

  const rect = { x: 400, y: 386, w: 340, h: 58 };
  if (hitButton(ctx, frame, 'profile', { x: 760, y: 386, w: 230, h: 58 }, 'PROFILE', { fill: PALETTE.ink, size: 18 })) return 'profile';
  if (hitButton(ctx, frame, 'start', rect, 'SET OUT', { fill: PALETTE.accent, size: 20 })) return 'start';
  text(ctx, 'SPACE / CLICK TO CAST · HOLD TO REEL · ENTER TO CONTINUE · M FOR SOUND', 640, 474, {
    size: 11, weight: 700, align: 'center', color: PALETTE.muted, tracking: 1,
  });
  if (game.bestSeason) {
    text(ctx, `BEST SEASON THIS BROWSER: ${money(game.bestSeason.cash)} · ${game.bestSeason.title}`, 640, 496, {
      size: 11, weight: 700, align: 'center', color: PALETTE.muted,
    });
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Planner

export function drawPlanner(ctx, game, frame) {
  let action = null;
  paperBackground(ctx);
  header(ctx, game, 'TIDE TABLE · PLAN THE DAY');

  // Tide table.
  panel(ctx, 28, 96, 748, 448, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
  panelTitle(ctx, 'TIDE TABLE', 48, 122, 'ONE CELL FOR EACH OF SIX CASTS · HEIGHT IN METRES · FLOW IN KNOTS');

  const gridX = 100;
  const gridY = 176;
  const cellW = 104;
  const cellH = 78;
  const gapX = 4;
  const gapY = 6;
  for (let cast = 0; cast < SEASON.casts; cast += 1) {
    text(ctx, `${cast + 1}`, gridX + cast * (cellW + gapX) + cellW / 2, 166, {
      size: 11, weight: 800, align: 'center', color: PALETTE.muted,
    });
  }
  TIDE_BANDS.forEach((band, bandIndex) => {
    const y = gridY + bandIndex * (cellH + gapY);
    text(ctx, band, 48, y + cellH / 2 + 4, { size: 11, weight: 800, tracking: 1.5 });
    for (let cast = 0; cast < SEASON.casts; cast += 1) {
      const cell = game.table[cast][bandIndex];
      const x = gridX + cast * (cellW + gapX);
      const planned = game.plan[cast] === bandIndex;
      const hot = isHot(frame, { x, y, w: cellW, h: cellH });
      panel(ctx, x, y, cellW, cellH, {
        fill: planned ? '#ffe9c9' : hot ? '#fff6df' : '#fffdf6',
        border: planned ? PALETTE.accent : hot ? PALETTE.accent2 : PALETTE.rule,
        lw: planned ? 3 : 1.5,
        shadow: false,
      });
      text(ctx, `${cell.height.toFixed(1)} m`, x + 8, y + 24, { size: 19, weight: 900, font: FONT.num });
      text(ctx, `${cell.flow.toFixed(1)} kt`, x + 8, y + 39, { size: 10, weight: 700, color: PALETTE.muted, font: FONT.num });
      stars(ctx, cell.stars, x + 8, y + 52, { size: 9 });
      const hint = cell.hint ? speciesById(cell.hint).name.split(' ').pop() : '-';
      text(ctx, hint, x + 8, y + 70, { size: 9, weight: 800, color: PALETTE.accent, tracking: 0.5 });
      if (planned) {
        ctx.save();
        ctx.fillStyle = PALETTE.accent;
        ctx.beginPath();
        ctx.arc(x + cellW - 14, y + 14, 8, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, '✓', x + cellW - 14, y + 18, { size: 10, weight: 900, color: PALETTE.paper, align: 'center' });
        ctx.restore();
      }
      frame.region(`cell:${cast}:${bandIndex}`, x, y, cellW, cellH);
      if (frame.pressed(`cell:${cast}:${bandIndex}`)) action = `plan:${cast}:${bandIndex}`;
    }
  });

  // Plan summary.
  panel(ctx, 48, 432, 708, 92, { fill: PALETTE.paper2, border: PALETTE.rule, lw: 1.5, shadow: false });
  text(ctx, 'YOUR DAY', 60, 452, { size: 10, weight: 800, tracking: 2, color: PALETTE.muted });
  let totalStars = 0;
  for (let cast = 0; cast < SEASON.casts; cast += 1) {
    const band = game.plan[cast];
    const x = 60 + cast * 114;
    const planned = band >= 0;
    const cell = planned ? game.table[cast][band] : null;
    if (cell) totalStars += cell.stars;
    panel(ctx, x, 460, 108, 50, { fill: planned ? PALETTE.ink : '#efe6d2', border: planned ? PALETTE.ink : PALETTE.rule, lw: 1.5, shadow: false });
    text(ctx, `CAST ${cast + 1}`, x + 8, 476, { size: 9, weight: 800, color: planned ? PALETTE.paper : PALETTE.muted, tracking: 1 });
    text(ctx, planned ? `${TIDE_BANDS[band]} · ${cell.height.toFixed(1)} m` : 'OPEN', x + 8, 494, {
      size: 11, weight: 800, color: planned ? PALETTE.paper : PALETTE.muted,
    });
    if (cell) stars(ctx, cell.stars, x + 8, 502, { size: 7, color: PALETTE.accent2, empty: '#5a6a6a' });
  }
  text(ctx, `RUN ${totalStars} / 30`, 744, 452, { size: 10, weight: 800, align: 'right', color: PALETTE.muted, tracking: 1 });

  // Right column: today.
  panel(ctx, 796, 96, 456, 118, { fill: PALETTE.paper2, border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'TODAY', 812, 120);
  text(ctx, `${game.weather.toUpperCase()} · WIND ${game.wind.toFixed(1)} KT`, 812, 144, { size: 13, weight: 800 });
  text(ctx, dayNote(game), 812, 164, { size: 10, weight: 600, color: PALETTE.muted });
  // The day's tide curve at a glance, and the moon.
  const curve = game.table.map((cells, index) => cells[game.plan[index] >= 0 ? game.plan[index] : 1].height);
  const lo = Math.min(...curve);
  const hi = Math.max(...curve);
  ctx.save();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  curve.forEach((height, index) => {
    const cx = 1096 + index * 20;
    const cy = 160 - ((height - lo) / Math.max(0.1, hi - lo)) * 38;
    if (index === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  });
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  curve.forEach((height, index) => {
    const cx = 1096 + index * 20;
    const cy = 160 - ((height - lo) / Math.max(0.1, hi - lo)) * 38;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
  text(ctx, 'TIDE', 1096, 178, { size: 8, weight: 800, color: PALETTE.muted, tracking: 1.5 });
  // The weather's grip on the water, spelled out under the tide curve.
  const grip = WEATHER_TIDE[game.weather] ?? WEATHER_TIDE.sun;
  const gripNote = grip.run > 0 ? 'MIST: SLOW WATER · +1 RUN' : grip.run < 0 ? 'STORM: FAST WATER · -1 RUN' : grip.flow > 1 ? 'CLOUD: QUICKER WATER' : 'SUN: STEADY WATER';
  text(ctx, gripNote, 812, 200, { size: 9, weight: 700, color: PALETTE.muted, tracking: 0.5 });
  // Moon phase: it waxes across the seven days.
  const phase = (game.day - 1) / SEASON.days;
  ctx.save();
  ctx.fillStyle = '#f4ead6';
  ctx.strokeStyle = PALETTE.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(1232, 132, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(1232 + Math.cos(phase * Math.PI) * 10, 132, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Spots.
  panel(ctx, 796, 222, 456, 152, { fill: '#fffdf6', border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'SPOTS', 812, 244, 'PICK WHERE TO FISH · SPECIES RUN HERE');
  SPOTS.forEach((spot, index) => {
    const y = 264 + index * 36;
    const locked = !game.unlockedSpots.has(spot.id);
    const selected = game.spot === spot.id;
    const rect = { x: 812, y, w: 424, h: 32 };
    const hot = isHot(frame, rect);
    panel(ctx, rect.x, rect.y, rect.w, rect.h, {
      fill: selected ? '#ffe9c9' : hot && !locked ? '#fff6df' : '#fffdf6',
      border: selected ? PALETTE.accent : PALETTE.rule,
      lw: selected ? 2.5 : 1,
      shadow: false,
    });
    text(ctx, spot.name, rect.x + 8, rect.y + 20, { size: 12, weight: 800, color: locked ? PALETTE.muted : PALETTE.ink });
    if (locked) {
      text(ctx, `OPENS DAY ${spot.unlockDay}`, rect.x + rect.w - 8, rect.y + 20, { size: 10, weight: 700, align: 'right', color: PALETTE.muted });
    } else {
      const slate = speciesListForSpot(spot.id).slice(0, 3);
      let cursor = rect.x + rect.w - 8;
      for (const species of slate.reverse()) {
        const width = ctx.measureText(species.name).width;
        text(ctx, species.name, cursor, rect.y + 20, { size: 8, weight: 700, align: 'right', color: PALETTE.muted });
        cursor -= width + 10;
      }
    }
    frame.region(`spot:${spot.id}`, rect.x, rect.y, rect.w, rect.h);
    if (!locked && frame.pressed(`spot:${spot.id}`)) action = `spot:${spot.id}`;
  });

  // Baits.
  panel(ctx, 796, 384, 456, 94, { fill: '#fffdf6', border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'BAIT', 812, 404, 'A CAST SPENDS ONE');
  BAITS.forEach((bait, index) => {
    const x = 812 + index * 106;
    const rect = { x, y: 424, w: 100, h: 48 };
    const count = game.gear.baits[bait.id] ?? 0;
    const selected = game.bait === bait.id;
    const usable = count > 0;
    const hot = isHot(frame, rect);
    panel(ctx, rect.x, rect.y, rect.w, rect.h, {
      fill: selected ? '#ffe9c9' : hot && usable ? '#fff6df' : '#fffdf6',
      border: selected ? PALETTE.accent : PALETTE.rule,
      lw: selected ? 2.5 : 1,
      shadow: false,
    });
    text(ctx, bait.name, x + 7, 441, { size: 10, weight: 800, color: usable ? PALETTE.ink : PALETTE.muted });
    text(ctx, `× ${count}`, x + 7, 461, { size: 15, weight: 900, font: FONT.num, color: usable ? PALETTE.accent : PALETTE.muted });
    frame.region(`bait:${bait.id}`, rect.x, rect.y, rect.w, rect.h);
    if (usable && frame.pressed(`bait:${bait.id}`)) action = `bait:${bait.id}`;
  });

  // Gear strip, with the journal beside it.
  const rod = rodOf(game.gear.rod);
  const line = lineOf(game.gear.line);
  panel(ctx, 796, 488, 316, 44, { fill: PALETTE.paper2, border: PALETTE.rule, lw: 1.5, shadow: false });
  text(ctx, `${rod.name} · ${line.name}`, 812, 506, { size: 11, weight: 800 });
  text(ctx, `SAFE BAND ${rod.band[0]}-${rod.band[1]} · SNAPS AT ${line.snap}`, 812, 522, { size: 9, weight: 600, color: PALETTE.muted });
  const journalRect = { x: 1124, y: 488, w: 128, h: 44 };
  if (hitButton(ctx, frame, 'journal', journalRect, 'JOURNAL', { fill: PALETTE.ink, size: 13 })) action = 'journal';

  // Cast off.
  const ready = game.plan.every((band) => band >= 0);
  const rect = { x: 796, y: 542, w: 456, h: 56 };
  if (hitButton(ctx, frame, 'castoff', rect, ready ? 'CAST OFF' : 'PLAN ALL SIX CASTS', {
    fill: ready ? PALETTE.accent : '#e4d8c0', color: ready ? PALETTE.paper : PALETTE.muted, size: 20,
  })) action = ready ? 'castoff' : null;

  // Bracket mini.
  const title = titleFor(game.hooks, game.scale);
  const next = nextTier(title.index);
  panel(ctx, 796, 608, 456, 56, { fill: PALETTE.ink, border: PALETTE.ink, lw: 1, shadow: false });
  text(ctx, 'BRACKET', 812, 628, { size: 9, weight: 800, color: '#b9c8c6', tracking: 2 });
  text(ctx, title.name, 812, 648, { size: 16, weight: 900, color: PALETTE.paper });
  text(ctx, `${title.score} PTS${next ? ` · NEXT ${next.name} AT ${next.at}` : ' · TOP TIER'}`, 1236, 648, {
    size: 10, weight: 700, align: 'right', color: '#b9c8c6',
  });
  bar(ctx, 812, 654, 424, 4, next ? (title.score - (BRACKET[title.index]?.at ?? 0)) / (next.at - (BRACKET[title.index]?.at ?? 0)) : 1, {
    fill: PALETTE.accent2, track: '#3d4f52',
  });

  return action;
}

function dayNote(game) {
  const notes = ['A soft morning. The lake is easy.', 'Wind off the reeds. Fish are moving.', 'The jetty opens. Bigger water.', 'The deep hole opens. Heavy fish.', 'A long tide. Take your time.', 'Mist on the water. Bites come slow.', 'The storm tide. One last day.'];
  return notes[Math.min(game.day - 1, notes.length - 1)];
}

function speciesListForSpot(spotId) {
  const result = [];
  for (const species of SPECIES) {
    if (spotSpeciesWeight(spotId, species.id) > 0) result.push(species);
  }
  return result;
}

/** A little painted board on the dock, so the lake you are on names itself. */
function drawSpotSign(ctx, spot) {
  const x = 128;
  const y = 462;
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.fillRect(x, y, 96, 18);
  ctx.strokeRect(x, y, 96, 18);
  ctx.restore();
  text(ctx, spot.name, x + 48, y + 13, { size: 9, weight: 800, align: 'center', tracking: 0.8 });
}

// ---------------------------------------------------------------------------------------------
// Fishing

export function drawFishing(ctx, game, frame) {
  let action = null;
  const time = frame.time;
  drawSky(ctx, game.weather, time);
  drawWater(ctx, time);
  drawBed(ctx, time);
  drawAmbientFish(ctx, time);
  drawDock(ctx, time);
  drawSpotSign(ctx, spotOf(game.spot));
  drawReeds(ctx, time);
  drawLilies(ctx, time);
  drawMarks(ctx, time);
  drawMotes(ctx, time);
  drawDragonflies(ctx, time);
  drawVignette(ctx);

  const cast = game.cast;
  const tip = { x: 320, y: 296 };
  const bobberX = cast ? cast.x : 760;
  const surfaceY = SCENE.surface;

  // Top HUD.
  panel(ctx, 14, 12, 300, 58, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2 });
  text(ctx, `DAY ${game.day} / ${SEASON.days}`, 28, 36, { size: 16, weight: 900 });
  text(ctx, `CAST ${Math.min(game.castIndex + 1, SEASON.casts)} / ${SEASON.casts}`, 28, 56, { size: 11, weight: 700, color: PALETTE.muted });
  chip(ctx, game.weather.toUpperCase(), 200, 26, { fill: PALETTE.accent2, color: PALETTE.ink, size: 10 });
  // Six cast pips: spent, current, still to come.
  for (let index = 0; index < SEASON.casts; index += 1) {
    ctx.beginPath();
    ctx.arc(204 + index * 18, 54, 4, 0, Math.PI * 2);
    ctx.fillStyle = index < game.castIndex ? PALETTE.accent : index === game.castIndex ? PALETTE.accent2 : '#d9cdb5';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  panel(ctx, 330, 12, 620, 52, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2 });
  const title = titleFor(game.hooks, game.scale);
  text(ctx, `${title.name} · ${title.score} PTS`, 640, 34, { size: 16, weight: 900, align: 'center' });
  text(ctx, `HOOKS ${game.hooks} · SCALE ${game.scale.toFixed(1)} KG · BEST AUCTION ${game.ghost.amount ? money(game.ghost.amount) : 'NONE'}`, 640, 52, {
    size: 10, weight: 700, align: 'center', color: PALETTE.muted, tracking: 0.5,
  });

  panel(ctx, 966, 12, 300, 58, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2 });
  text(ctx, 'CASH', 980, 32, { size: 9, weight: 800, color: PALETTE.muted, tracking: 2 });
  text(ctx, money(game.cash), 1252, 46, { size: 22, weight: 900, align: 'right', font: FONT.num });

  // Tide mini plan.
  panel(ctx, 14, 84, 250, 206, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2 });
  text(ctx, 'TIDE PLAN', 28, 106, { size: 10, weight: 800, tracking: 2 });
  text(ctx, 'HEIGHT · FLOW · RUN', 28, 120, { size: 8, weight: 600, color: PALETTE.muted, tracking: 1 });
  for (let castIndex = 0; castIndex < SEASON.casts; castIndex += 1) {
    for (let band = 0; band < TIDE_BANDS.length; band += 1) {
      const x = 28 + castIndex * 37;
      const y = 132 + band * 44;
      const planned = game.plan[castIndex] === band;
      const cell = game.table[castIndex][band];
      const current = castIndex === game.castIndex;
      ctx.fillStyle = planned ? PALETTE.ink : '#efe6d2';
      ctx.fillRect(x, y, 32, 40);
      if (current) {
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x - 1.5, y - 1.5, 35, 43);
      }
      text(ctx, `${cell.stars}`, x + 16, y + 15, {
        size: 13, weight: 900, align: 'center', color: planned ? PALETTE.paper : PALETTE.ink, font: FONT.num,
      });
      text(ctx, TIDE_BANDS[band][0], x + 16, y + 32, {
        size: 9, weight: 800, align: 'center', color: planned ? PALETTE.accent2 : PALETTE.muted,
      });
    }
  }
  text(ctx, 'EACH CELL: RUN STARS · BAND', 28, 276, { size: 8, weight: 600, color: PALETTE.muted });

  // Catch log.
  panel(ctx, 966, 84, 300, 306, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2 });
  text(ctx, "TODAY'S HAUL", 980, 108, { size: 10, weight: 800, tracking: 2 });
  rule(ctx, 980, 118, 1252, 118, PALETTE.rule, 1);
  for (let index = 0; index < SEASON.casts; index += 1) {
    const entry = game.log[index];
    const y = 142 + index * 34;
    if (entry) {
      fishRow(ctx, entry.speciesId, entry.weight, 980, y, 258, { index });
    } else {
      text(ctx, `${index + 1}.`, 980, y, { size: 11, weight: 700, color: PALETTE.muted });
      rule(ctx, 1004, y - 4, 1252, y - 4, '#e6dcc6', 1);
    }
  }
  const caught = game.log.filter(Boolean);
  const totalKg = caught.reduce((sum, entry) => sum + entry.weight, 0);
  rule(ctx, 980, 356, 1252, 356, PALETTE.rule, 1);
  text(ctx, `${caught.length} FISH · ${totalKg.toFixed(1)} KG`, 980, 376, { size: 12, weight: 900, font: FONT.num });

  // Spec strip.
  panel(ctx, 14, 652, 1252, 54, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2 });
  const spec = [
    ['SPOT', spotOf(game.spot).name],
    ['TIDE CELL', game.plan[game.castIndex] >= 0 ? `${TIDE_BANDS[game.plan[game.castIndex]]} · ${game.table[game.castIndex][game.plan[game.castIndex]].height.toFixed(1)} m · ${game.table[game.castIndex][game.plan[game.castIndex]].flow.toFixed(1)} kt` : 'OPEN'],
    ['ROD', rodOf(game.gear.rod).name],
    ['LINE', lineOf(game.gear.line).name],
    ['BAIT', `${BAITS.find((bait) => bait.id === game.bait)?.name ?? 'WORM'} × ${game.gear.baits[game.bait] ?? 0}`],
    ['KEYS', 'SPACE / CLICK'],
  ];
  spec.forEach(([label, value], index) => {
    const x = 30 + index * 206;
    text(ctx, label, x, 672, { size: 8, weight: 800, color: PALETTE.muted, tracking: 2 });
    text(ctx, value, x, 690, { size: 12, weight: 800 });
    if (index > 0) rule(ctx, x - 12, 664, x - 12, 696, PALETTE.rule, 1);
  });

  if (!cast) return action;

  // The line and what is on it.
  const tension = cast.state === 'fight' ? cast.fight.tension : 0;
  drawRod(ctx, tip, tension);
  const fight = cast.state === 'fight' ? cast.fight : null;

  if (cast.state === 'cast') {
    const t = Math.min(1, cast.timer / 0.55);
    const x = tip.x + (bobberX - tip.x) * t;
    const y = tip.y + (surfaceY - 30 - tip.y) * t - Math.sin(t * Math.PI) * 120;
    drawLine(ctx, tip, { x, y }, 0, time);
    drawBobber(ctx, x, y, time);
  } else if (cast.state === 'wait' || cast.state === 'bite') {
    const dip = cast.state === 'bite' ? 14 + Math.sin(time * 18) * 3 : Math.sin(time * 2) * 1.5;
    drawLine(ctx, tip, { x: bobberX, y: surfaceY - 10 }, 0, time);
    drawBobber(ctx, bobberX, surfaceY - 12, time, dip);
    drawRipples(ctx, bobberX, surfaceY + 2, 10 + (cast.state === 'bite' ? 16 : 4), cast.state === 'bite' ? 0.7 : 0.25);
    if (cast.state === 'bite') {
      text(ctx, '!', bobberX, surfaceY - 58, { size: 46, weight: 900, align: 'center', color: PALETTE.accent });
      text(ctx, 'HOOK IT', bobberX, surfaceY - 82, { size: 14, weight: 900, align: 'center', color: PALETTE.paper, tracking: 2 });
    }
  } else if (fight) {
    const species = speciesById(cast.speciesId);
    const thrash = Math.sin(time * (4 + species.speed * 3)) * 26 * (0.4 + fight.tension / 120);
    const fishX = bobberX + thrash;
    const fishY = 470 + cast.depth * 34 + Math.sin(time * 5.3) * 12;
    const mouth = { x: fishX + 40, y: fishY };
    drawLine(ctx, tip, mouth, fight.tension, time);
    drawSplash(ctx, fishX, surfaceY, time, 0.4 + fight.tension / 140);
    drawRipples(ctx, fishX, surfaceY + 2, 16, 0.4);
    drawFish(ctx, cast.speciesId, fishX, fishY, 70 + Math.min(80, cast.weight * 8), -1, time, { hooked: true, wiggle: 1.4 });
    // Tension meter.
    const rod = rodOf(cast.rodId);
    const line = lineOf(cast.lineId);
    panel(ctx, 330, 528, 620, 112, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2.5 });
    text(ctx, 'TENSION', 346, 550, { size: 10, weight: 800, tracking: 2 });
    const meterX = 346;
    const meterW = 588;
    const safeLo = rod.band[0] / 112;
    const safeHi = rod.band[1] / 112;
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(meterX, 562, meterW, 20);
    ctx.fillStyle = '#d6efdc';
    ctx.fillRect(meterX + safeLo * meterW, 562, (safeHi - safeLo) * meterW, 20);
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2;
    ctx.strokeRect(meterX + safeLo * meterW, 562, (safeHi - safeLo) * meterW, 20);
    // The safe band's edges, labelled, with tension ticks under the meter.
    text(ctx, `${rod.band[0]}`, meterX + safeLo * meterW, 558, { size: 8, weight: 800, align: 'center', color: PALETTE.good });
    text(ctx, `${rod.band[1]}`, meterX + safeHi * meterW, 558, { size: 8, weight: 800, align: 'center', color: PALETTE.good });
    ctx.save();
    ctx.strokeStyle = 'rgba(23,37,43,0.35)';
    ctx.lineWidth = 1;
    for (let tick = 0; tick <= 110; tick += 10) {
      const tx = meterX + (tick / 112) * meterW;
      ctx.beginPath();
      ctx.moveTo(tx, 584);
      ctx.lineTo(tx, tick % 50 === 0 ? 590 : 588);
      ctx.stroke();
    }
    ctx.restore();
    const tensionX = meterX + Math.min(1, fight.tension / 112) * meterW;
    ctx.fillStyle = fight.tension > line.snap ? PALETTE.bad : fight.inBand ? PALETTE.good : PALETTE.warn;
    ctx.fillRect(meterX, 562, Math.min(meterW, fight.tension / 112 * meterW), 20);
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.moveTo(tensionX, 556);
    ctx.lineTo(tensionX - 7, 548);
    ctx.lineTo(tensionX + 7, 548);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.bad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(meterX + (line.snap / 112) * meterW, 558);
    ctx.lineTo(meterX + (line.snap / 112) * meterW, 586);
    ctx.stroke();
    text(ctx, `${Math.round(fight.tension)}`, 934, 578, { size: 13, weight: 900, align: 'right', font: FONT.num });
    text(ctx, 'LANDING', 346, 604, { size: 10, weight: 800, tracking: 2 });
    bar(ctx, 430, 594, 400, 12, fight.progress / 100, { fill: PALETTE.accent, track: '#efe6d2', border: PALETTE.ink });
    for (let tick = 1; tick < 10; tick += 1) {
      ctx.fillStyle = 'rgba(23,37,43,0.25)';
      ctx.fillRect(430 + tick * 40, 595, 1, 10);
    }
    text(ctx, `${Math.round(fight.progress)}%`, 840, 604, { size: 12, weight: 900, font: FONT.num });
    text(ctx, fight.holding ? 'REELING' : 'EASING', 934, 604, { size: 10, weight: 800, align: 'right', color: fight.holding ? PALETTE.accent : PALETTE.muted });
    // The graded strike streak: ten notches, filled as the reel stays in the band.
    const streak = fight.streak ?? 0;
    text(ctx, 'STRIKE', 346, 632, { size: 9, weight: 800, tracking: 2, color: PALETTE.muted });
    for (let notch = 0; notch < STRIKE_MAX; notch += 1) {
      const filled = notch < Math.min(streak, STRIKE_MAX);
      ctx.fillStyle = filled ? (streak >= STRIKE_MAX ? PALETTE.good : PALETTE.accent2) : '#e6dcc6';
      ctx.fillRect(406 + notch * 16, 624, 11, 8);
    }
    text(ctx, `${streak}× · REEL +${Math.round(strikeBonus(streak) * 100)}%`, 592, 632, {
      size: 9, weight: 900, color: streak > 0 ? PALETTE.good : PALETTE.muted, font: FONT.num,
    });
    if (fight.grade === 'perfect') text(ctx, 'PERFECT', 700, 632, { size: 10, weight: 900, color: PALETTE.good, tracking: 1.5 });
    else if (fight.grade === 'broken') text(ctx, 'BROKEN', 700, 632, { size: 10, weight: 900, color: PALETTE.bad, tracking: 1.5 });
    text(ctx, 'GREEN BUILDS STRIKE', 934, 632, {
      size: 8, weight: 700, align: 'right', color: PALETTE.muted, tracking: 0.5,
    });
  } else if (cast.state === 'landed' || cast.state === 'missed' || cast.state === 'snapped' || cast.state === 'escaped') {
    const landed = cast.state === 'landed';
    const box = { x: 390, y: 168, w: 500, h: 330 };
    panel(ctx, box.x, box.y, box.w, box.h, { fill: PALETTE.paper, border: PALETTE.ink, lw: 3 });
    if (landed) {
      const species = speciesById(cast.speciesId);
      text(ctx, 'LANDED', 640, 202, { size: 12, weight: 900, align: 'center', tracking: 4, color: PALETTE.good });
      drawFish(ctx, cast.speciesId, 640, 268, 180, 1, time, { wiggle: 0.5 });
      text(ctx, species.name, 640, 322, { size: 24, weight: 900, align: 'center' });
      text(ctx, `${cast.weight.toFixed(1)} kg`, 640, 350, { size: 18, weight: 800, align: 'center', font: FONT.num, color: PALETTE.accent });
      text(ctx, `+1 HOOK · +${Math.round(cast.weight)} PTS`, 640, 372, { size: 12, weight: 800, align: 'center', color: PALETTE.muted });
      const best = cast.fight.bestStreak ?? 0;
      text(ctx, best > 0 ? `STRIKE STREAK ${best}× · REEL BONUS +${Math.round(strikeBonus(best) * 100)}%` : 'NO CLEAN STRIKES', 640, 394, {
        size: 10, weight: 800, align: 'center', color: best > 0 ? PALETTE.good : PALETTE.muted, tracking: 1,
      });
    } else {
      const notes = {
        missed: ['IT GOT AWAY', 'The bite came and went. Watch the bobber.'],
        snapped: ['LINE SNAPPED', 'Too much tension. Ease off when the needle climbs.'],
        escaped: ['FISH THREW THE HOOK', 'It ran too long. Reel faster when you can.'],
      };
      const [headline, note] = notes[cast.state];
      text(ctx, headline, 640, 224, { size: 26, weight: 900, align: 'center', color: PALETTE.bad });
      wrapText(ctx, note, 640, 260, 400, { size: 14, weight: 600, align: 'center', color: PALETTE.ink });
    }
    const rect = { x: 520, y: 430, w: 240, h: 46 };
    if (hitButton(ctx, frame, 'continue', rect, game.castIndex + 1 >= SEASON.casts ? 'END THE DAY' : 'NEXT CAST', { fill: PALETTE.accent })) {
      action = 'continue';
    }
  } else {
    // Aiming.
    panel(ctx, 330, 590, 620, 50, { fill: PALETTE.paper, border: PALETTE.ink, lw: 2 });
    text(ctx, 'POWER', 346, 612, { size: 10, weight: 800, tracking: 2 });
    const zoneNames = ['SHALLOW', 'MID', 'DEEP'];
    const zones = [[0, 40, '#8fd3ab'], [40, 72, '#5aa8c9'], [72, 100, '#2f5f9e']];
    for (const [lo, hi, color] of zones) {
      ctx.fillStyle = color;
      ctx.fillRect(440 + lo * 4.4, 600, (hi - lo) * 4.4, 18);
    }
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(440, 600, 440, 18);
    const needleX = 440 + game.aimPower * 4.4;
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.moveTo(needleX, 596);
    ctx.lineTo(needleX - 8, 588);
    ctx.lineTo(needleX + 8, 588);
    ctx.closePath();
    ctx.fill();
    text(ctx, `${zoneNames[depthZone(game.aimPower)]} · ${Math.round(game.aimPower)}`, 934, 615, {
      size: 12, weight: 900, align: 'right', font: FONT.num,
    });
    text(ctx, 'PRESS TO CAST', 640, 632, { size: 9, weight: 800, align: 'center', color: PALETTE.muted, tracking: 2 });
  }

  return action;
}

// ---------------------------------------------------------------------------------------------
// Journal

export function drawJournal(ctx, game, frame) {
  let action = null;
  paperBackground(ctx);
  header(ctx, game, 'JOURNAL · THE SEASON SO FAR');
  const journal = game.journal;
  const rows = journalRows(journal);
  const missing = journalMissing(journal);

  // The record.
  panel(ctx, 28, 96, 604, 520, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
  panelTitle(ctx, 'SPECIES CAUGHT', 48, 122, `${rows.length} OF ${rows.length + missing.length} SPECIES · ${journal.fish} FISH · ${journal.kg.toFixed(1)} KG`);
  rule(ctx, 48, 138, 612, 138, PALETTE.rule, 1);
  if (!rows.length) wrapText(ctx, 'Nothing in the book yet. Land a fish and it is written here.', 48, 168, 540, { size: 13, weight: 600, color: PALETTE.muted });
  const pitch = rows.length > 8 ? 28 : 40;
  rows.forEach(([species, count], index) => {
    const y = 160 + index * pitch;
    drawFish(ctx, species.id, 84, y - 6, 56, 1, index * 0.9, { wiggle: 0.5 });
    text(ctx, species.name, 124, y, { size: 14, weight: 900 });
    text(ctx, `× ${count}`, 124, y + 16, { size: 10, weight: 800, color: PALETTE.accent, font: FONT.num });
    text(ctx, `${species.kg[0]}-${species.kg[1]} kg · ${species.tide}`, 612, y, { size: 10, weight: 700, align: 'right', color: PALETTE.muted });
    const bait = bestBaitFor(species.id, BAITS);
    text(ctx, bait ? `BITES ${BAITS.find((entry) => entry.id === bait.baitId)?.name ?? ''} ${bait.mult}×` : 'NO BAIT PULLS IT', 612, y + 16, {
      size: 10, weight: 800, align: 'right', color: PALETTE.muted,
    });
    if (pitch === 40) rule(ctx, 48, y + 26, 612, y + 26, '#eee5d2', 1);
  });
  if (missing.length) {
    text(ctx, 'STILL OUT THERE', 48, 500, { size: 10, weight: 800, tracking: 2, color: PALETTE.muted });
    missing.forEach((species, index) => {
      const x = 48 + (index % 4) * 148;
      const y = 520 + Math.floor(index / 4) * 20;
      text(ctx, species.name, x, y, { size: 11, weight: 800, color: PALETTE.muted });
    });
  }

  // The strike record and the day's weather.
  panel(ctx, 652, 96, 600, 170, { fill: PALETTE.ink, border: PALETTE.ink, lw: 2, shadow: false });
  text(ctx, 'BEST STRIKE STREAK', 672, 124, { size: 11, weight: 800, color: '#b9c8c6', tracking: 2 });
  text(ctx, `${journal.bestStreak}×`, 672, 176, { size: 54, weight: 900, color: PALETTE.accent2, font: FONT.num });
  text(ctx, `REEL BONUS +${Math.round(strikeBonus(journal.bestStreak) * 100)}%`, 672, 202, { size: 13, weight: 800, color: PALETTE.paper });
  text(ctx, 'THE REEL PAYS 5% A STRIKE IN THE GREEN, UP TO 10.', 672, 224, { size: 10, weight: 600, color: '#b9c8c6' });
  for (let notch = 0; notch < STRIKE_MAX; notch += 1) {
    ctx.fillStyle = notch < Math.min(journal.bestStreak, STRIKE_MAX) ? PALETTE.accent2 : '#3d4f52';
    ctx.fillRect(672 + notch * 26, 240, 20, 10);
  }

  panel(ctx, 652, 286, 600, 140, { fill: PALETTE.paper2, border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'TODAY ON THE LAKE', 672, 312);
  text(ctx, `${game.weather.toUpperCase()} · WIND ${game.wind.toFixed(1)} KT`, 672, 338, { size: 15, weight: 900 });
  const grip = WEATHER_TIDE[game.weather] ?? WEATHER_TIDE.sun;
  const gripLines = [
    `TIDE SWELL ×${grip.amp.toFixed(2)} · WATER SPEED ×${grip.flow.toFixed(2)}`,
    grip.run > 0 ? 'Mist slows the tide and lifts the run rating by one.'
      : grip.run < 0 ? 'The storm tide runs fast and drops the run rating by one.'
        : grip.flow > 1 ? 'Cloud cover quickens the water a little.' : 'Clear sun: the table at its steady baseline.',
  ];
  gripLines.forEach((line, index) => wrapText(ctx, line, 672, 362 + index * 22, 560, { size: 11, weight: 600, color: PALETTE.ink }));

  panel(ctx, 652, 446, 600, 170, { fill: '#fffdf6', border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'THE BOOK', 672, 472, 'EVERY LANDED FISH IS WRITTEN DOWN');
  const totals = [
    ['FISH', `${journal.fish}`],
    ['KILOS', `${journal.kg.toFixed(1)}`],
    ['SPECIES', `${rows.length}`],
    ['BEST STRIKE', `${journal.bestStreak}×`],
  ];
  totals.forEach(([label, value], index) => {
    const x = 672 + (index % 2) * 280;
    const y = 500 + Math.floor(index / 2) * 52;
    text(ctx, label, x, y, { size: 9, weight: 800, color: PALETTE.muted, tracking: 2 });
    text(ctx, value, x, y + 24, { size: 22, weight: 900, font: FONT.num });
  });

  const rect = { x: 652, y: 628, w: 600, h: 56 };
  if (hitButton(ctx, frame, 'back', rect, 'BACK TO THE TIDE TABLE', { fill: PALETTE.ink, size: 16 })) action = 'back';
  return action;
}

// ---------------------------------------------------------------------------------------------
// Market

export function drawMarket(ctx, game, frame) {
  let action = null;
  paperBackground(ctx);
  header(ctx, game, 'THE FORK · SELL THE DAY');

  const kg = game.log.reduce((sum, entry) => sum + (entry ? entry.weight : 0), 0);
  const market = game.market;

  // Haul.
  panel(ctx, 28, 96, 420, 600, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
  panelTitle(ctx, "TODAY'S HAUL", 48, 122, `${game.log.filter(Boolean).length} FISH · ${kg.toFixed(1)} KG ON THE SCALE`);
  rule(ctx, 48, 132, 428, 132, PALETTE.rule, 1);
  game.log.forEach((entry, index) => {
    if (entry) fishRow(ctx, entry.speciesId, entry.weight, 48, 162 + index * 34, 380, { index });
  });
  for (let index = game.log.length; index < SEASON.casts; index += 1) {
    text(ctx, `${index + 1}.`, 48, 162 + index * 34, { size: 11, weight: 700, color: PALETTE.muted });
    rule(ctx, 72, 158 + index * 34, 428, 158 + index * 34, '#e6dcc6', 1);
  }
  rule(ctx, 48, 386, 428, 386, PALETTE.rule, 1);
  text(ctx, 'TOTAL', 48, 410, { size: 11, weight: 800, tracking: 2, color: PALETTE.muted });
  text(ctx, `${kg.toFixed(1)} kg`, 428, 412, { size: 22, weight: 900, align: 'right', font: FONT.num });

  // Bracket ladder.
  const title = titleFor(game.hooks, game.scale);
  text(ctx, 'BRACKET', 48, 448, { size: 10, weight: 800, tracking: 2 });
  text(ctx, `${title.name} · ${title.score} PTS`, 428, 448, { size: 11, weight: 800, align: 'right' });
  BRACKET.forEach((tier, index) => {
    const y = 466 + index * 24;
    const reached = title.score >= tier.at;
    ctx.fillStyle = reached ? PALETTE.ink : '#efe6d2';
    ctx.fillRect(48, y, 380, 20);
    text(ctx, tier.name, 56, y + 14, { size: 10, weight: 800, color: reached ? PALETTE.paper : PALETTE.muted });
    text(ctx, `${tier.at} · ${money(tier.prize)}`, 420, y + 14, { size: 10, weight: 800, align: 'right', color: reached ? PALETTE.accent2 : PALETTE.muted, font: FONT.num });
  });
  text(ctx, `PURSE ${money(purseFor(title.index))} PAID AT THE CLOSE`, 48, 668, { size: 10, weight: 800, color: PALETTE.muted });

  // The two cards.
  const wholesaleAmount = wholesale(MARKET.wholesaleLot);
  const ev = auctionEV(MARKET.auctionLot);
  const range = auctionRange(MARKET.auctionLot);
  const cards = [
    {
      id: 'wholesale',
      rect: { x: 472, y: 96, w: 368, h: 286 },
      label: 'WHOLESALE',
      big: money(wholesaleAmount),
      sub: `${MARKET.wholesaleLot} kg × ${money(MARKET.wholesaleRate)} / kg`,
      exact: `${MARKET.wholesaleLot} × ${MARKET.wholesaleRate.toFixed(2)} = ${money(wholesaleAmount)}`,
      line2: 'GUARANTEED · PAID TODAY',
      note: 'The co-op truck takes the lot at the dock.',
      cta: 'TAKE CONTRACT',
      stamp: 'WITHDRAWN',
      color: PALETTE.ink,
    },
    {
      id: 'auction',
      rect: { x: 864, y: 96, w: 368, h: 286 },
      label: 'AUCTION',
      big: `EV ${money(ev)}`,
      sub: `${MARKET.auctionLot} kg lot · board ${money(MARKET.board)}/kg`,
      exact: `${MARKET.auctionLot} × ${MARKET.board.toFixed(2)} = ${money(ev)}`,
      line2: `RANGE ${moneyShort(range.min)} - ${moneyShort(range.max)}`,
      note: 'One hammer, drawn on the floor. Could beat the truck.',
      cta: 'SEND TO AUCTION',
      stamp: 'WITHDRAWN',
      color: PALETTE.accent,
    },
  ];

  for (const card of cards) {
    const { rect } = card;
    const chosen = market.chosen === card.id;
    const other = market.chosen && !chosen;
    panel(ctx, rect.x, rect.y, rect.w, rect.h, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
    ctx.fillStyle = chosen ? card.color : PALETTE.ink;
    ctx.fillRect(rect.x, rect.y, rect.w, 34);
    text(ctx, card.label, rect.x + 14, rect.y + 23, { size: 13, weight: 900, color: PALETTE.paper, tracking: 2 });
    text(ctx, chosen ? 'TAKEN' : other ? 'VOID' : 'TODAY', rect.x + rect.w - 14, rect.y + 23, {
      size: 10, weight: 800, align: 'right', color: chosen ? PALETTE.paper : '#b9c8c6', tracking: 1,
    });
    text(ctx, card.big, rect.x + 14, rect.y + 92, { size: 40, weight: 900, font: FONT.num, color: chosen ? card.color : PALETTE.ink });
    text(ctx, card.sub, rect.x + 14, rect.y + 118, { size: 12, weight: 800 });
    text(ctx, card.exact, rect.x + 14, rect.y + 136, { size: 10, weight: 700, color: PALETTE.muted, font: FONT.num });
    text(ctx, card.line2, rect.x + 14, rect.y + 162, { size: 13, weight: 900, color: card.id === 'auction' ? PALETTE.accent : PALETTE.good });
    if (!other) wrapText(ctx, card.note, rect.x + 14, rect.y + 186, rect.w - 28, { size: 10, weight: 600, color: PALETTE.muted, lineHeight: 13 });
    const btn = { x: rect.x + 14, y: rect.y + rect.h - 52, w: rect.w - 28, h: 40 };
    if (!market.chosen && hitButton(ctx, frame, `market:${card.id}`, btn, card.cta, { fill: card.color, size: 14 })) {
      action = `market:${card.id}`;
    } else if (market.chosen) {
      button(ctx, btn, chosen ? (card.id === 'auction' ? `SOLD ${money(market.hammer.amount)}` : `PAID ${money(wholesaleAmount)}`) : 'NO DEAL', {
        fill: chosen ? card.color : '#d8ccb4', size: 14,
      });
    }
    if (other) stamp(ctx, rect.x + rect.w / 2, rect.y + 194, card.stamp, { size: 22, color: '#b8342a' });
  }

  // The one odds table.
  panel(ctx, 472, 398, 760, 168, { fill: '#fffdf6', border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'AUCTION ODDS', 488, 422, 'HAMMER AT THE 22 KG REFERENCE · EXACT TRIANGULAR SHARES');
  const rows = oddsTable();
  rows.forEach((row, index) => {
    const y = 440 + index * 22;
    text(ctx, row.band, 488, y + 12, { size: 10, weight: 800, font: FONT.num });
    bar(ctx, 640, y + 2, 420, 12, row.p / 0.31, { fill: index < 2 ? PALETTE.warn : PALETTE.accent, track: '#efe6d2' });
    text(ctx, `${(row.p * 100).toFixed(1)}%`, 1220, y + 12, { size: 10, weight: 900, align: 'right', font: FONT.num });
  });
  rule(ctx, 488, 548, 1220, 548, PALETTE.rule, 1);
  text(ctx, `EV = ${MARKET.auctionLot} kg × ${money(MARKET.board)} = ${money(ev)} · P(BELOW THE TRUCK) = ${(oddsBelowWholesale() * 100).toFixed(1)}%`, 488, 562, {
    size: 9, weight: 700, color: PALETTE.muted, font: FONT.num,
  });

  // Ghost strip and the race.
  panel(ctx, 472, 576, 760, 62, { fill: PALETTE.ink, border: PALETTE.ink, lw: 1, shadow: false });
  text(ctx, 'GHOST · BEST PRIOR AUCTION DAY', 488, 598, { size: 9, weight: 800, color: '#b9c8c6', tracking: 1.5 });
  text(ctx, market.chosen === 'auction' ? money(market.hammer.amount) : market.chosen ? 'NO DRAW' : `EV ${money(ev)}`, 488, 622, {
    size: 16, weight: 900, color: market.chosen === 'auction' && market.newBest ? PALETTE.accent2 : PALETTE.paper, font: FONT.num,
  });
  const ghostLabel = game.ghost.amount > 0 ? `${money(game.ghost.amount)} · DAY ${game.ghost.day}` : 'NO AUCTION YET';
  text(ctx, ghostLabel, 1216, 598, { size: 10, weight: 800, align: 'right', color: '#b9c8c6' });
  const scaleMax = MARKET.auctionMax;
  bar(ctx, 700, 610, 516, 10, game.ghost.amount / scaleMax, { fill: '#5a6a6a', track: '#2c3c3e' });
  const yourValue = market.chosen === 'auction' ? market.hammer.amount : market.chosen === 'wholesale' ? wholesaleAmount : ev;
  bar(ctx, 700, 624, 516, 10, yourValue / scaleMax, { fill: market.chosen === 'auction' && market.newBest ? PALETTE.accent2 : PALETTE.accent, track: '#2c3c3e' });
  text(ctx, 'GHOST', 696, 619, { size: 8, weight: 800, align: 'right', color: '#b9c8c6' });
  text(ctx, 'YOU', 696, 633, { size: 8, weight: 800, align: 'right', color: PALETTE.accent2 });

  if (market.chosen) {
    const rect = { x: 472, y: 648, w: 760, h: 44 };
    if (hitButton(ctx, frame, 'market:continue', rect, 'BACK TO THE SHED', { fill: PALETTE.ink, size: 15 })) action = 'market:continue';
  } else {
    text(ctx, 'ONE ORDER ONLY. THE OTHER CARD IS VOIDED.', 852, 668, {
      size: 10, weight: 800, align: 'center', color: PALETTE.muted, tracking: 1,
    });
    text(ctx, 'THE FORK PAYS A STANDARD LOT · YOUR HAUL COUNTS ON THE BRACKET.', 852, 684, {
      size: 8, weight: 700, align: 'center', color: PALETTE.muted, tracking: 0.5,
    });
  }

  return action;
}

// ---------------------------------------------------------------------------------------------
// Shop

export function drawShop(ctx, game, frame) {
  let action = null;
  paperBackground(ctx);
  header(ctx, game, 'THE SHED · SPEND THE DAY');

  const columns = [
    { title: 'RODS', sub: 'WIDER SAFE BAND · FASTER REEL', x: 28, w: 404, items: RODS },
    { title: 'LINES', sub: 'HIGHER SNAP POINT', x: 456, w: 404, items: LINES },
    { title: 'BAIT', sub: 'PULLS ITS SPECIES', x: 884, w: 368, items: BAITS },
  ];

  for (const column of columns) {
    panel(ctx, column.x, 96, column.w, 520, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
    panelTitle(ctx, column.title, column.x + 18, 122, column.sub);
    const count = column.items.length;
    const cardH = Math.floor((470 - (count - 1) * 8) / count);
    column.items.forEach((item, index) => {
      const y = 140 + index * (cardH + 8);
      const owned = column.title === 'RODS' ? game.gear.rod === item.id : column.title === 'LINES' ? game.gear.line === item.id : false;
      const affordable = game.cash >= item.price;
      panel(ctx, column.x + 18, y, column.w - 36, cardH, {
        fill: owned ? '#e8f3e8' : '#fffdf6', border: owned ? PALETTE.good : PALETTE.rule, lw: 1.5, shadow: false,
      });
      text(ctx, item.name, column.x + 30, y + 22, { size: 14, weight: 900 });
      if (column.title === 'RODS') {
        text(ctx, `SAFE BAND ${item.band[0]}-${item.band[1]} · REEL ×${item.reel.toFixed(2)}`, column.x + 30, y + 42, { size: 10, weight: 600, color: PALETTE.muted });
      } else if (column.title === 'LINES') {
        text(ctx, `SNAPS AT TENSION ${item.snap}`, column.x + 30, y + 42, { size: 10, weight: 600, color: PALETTE.muted });
      } else {
        const targets = Object.entries(item.targets).slice(0, 3).map(([id, mult]) => `${speciesById(id).name.split(' ').pop()} ${mult}×`).join(' · ');
        text(ctx, targets, column.x + 30, y + 40, { size: 9, weight: 600, color: PALETTE.muted });
        text(ctx, `IN BAG: ${game.gear.baits[item.id] ?? 0}`, column.x + 30, y + 56, { size: 10, weight: 800, color: PALETTE.accent });
      }
      const priceLabel = owned ? 'OWNED' : item.price === 0 ? 'FREE' : money(item.price);
      text(ctx, priceLabel, column.x + column.w - 30, y + 22, { size: 13, weight: 900, align: 'right', font: FONT.num, color: owned ? PALETTE.good : affordable ? PALETTE.ink : PALETTE.muted });
      if (!owned) {
        const btn = { x: column.x + 18 + (column.w - 36) / 2 - 60, y: y + cardH - 34, w: 120, h: 26 };
        if (hitButton(ctx, frame, `shop:${column.title}:${item.id}`, btn, item.price === 0 ? 'TAKE' : 'BUY', {
          fill: affordable ? PALETTE.accent : '#d8ccb4', size: 12,
        }) && affordable) action = `shop:${column.title}:${item.id}`;
      }
    });
  }

  const rect = { x: 28, y: 636, w: 1224, h: 52 };
  const last = game.day >= SEASON.days;
  if (hitButton(ctx, frame, 'next', rect, last ? 'CLOSE THE SEASON' : 'NEXT DAY', { fill: PALETTE.ink, size: 18 })) action = 'next';
  text(ctx, game.day === 1 ? 'RODS AND LINES STAY WITH YOU ALL SEASON · BAIT IS SPENT PER CAST' : `DAY ${game.day} BANKED · ${money(game.cash)} IN HAND`, 640, 624, {
    size: 10, weight: 700, align: 'center', color: PALETTE.muted, tracking: 1,
  });
  return action;
}

// ---------------------------------------------------------------------------------------------
// Proof

export function drawProof(ctx, game, frame) {
  let action = null;
  paperBackground(ctx);
  header(ctx, game, 'SEASON PROOF · THE LEDGER');
  const title = titleFor(game.hooks, game.scale);
  const grade = title.score >= 340 ? 'S' : title.score >= 264 ? 'A' : title.score >= 200 ? 'B' : title.score >= 144 ? 'C' : title.score >= 96 ? 'D' : 'E';
  const totalKg = game.seasonLog.reduce((sum, entry) => sum + entry.weight, 0);
  const biggest = game.seasonLog.reduce((best, entry) => (entry.weight > best.weight ? entry : best), { weight: 0, speciesId: 'minnow' });
  const forkTotal = game.payouts.filter((entry) => entry.choice === 'auction' || entry.choice === 'wholesale').reduce((sum, entry) => sum + entry.amount, 0);
  const gearSpend = game.payouts.filter((entry) => entry.choice === 'gear').reduce((sum, entry) => sum + entry.amount, 0);
  const auctionDays = game.payouts.filter((entry) => entry.choice === 'auction');
  const wholesaleDays = game.payouts.filter((entry) => entry.choice === 'wholesale');
  const bestAuction = auctionDays.reduce((best, entry) => Math.max(best, entry.amount), 0);

  // Verdict.
  panel(ctx, 28, 96, 604, 250, { fill: PALETTE.ink, border: PALETTE.ink, lw: 2, shadow: false });
  text(ctx, 'VERDICT', 48, 124, { size: 11, weight: 800, color: '#b9c8c6', tracking: 3 });
  text(ctx, title.name, 48, 172, { size: 40, weight: 900, color: PALETTE.paper, font: FONT.serif });
  text(ctx, `GRADE ${grade}`, 612, 172, { size: 26, weight: 900, align: 'right', color: PALETTE.accent2, font: FONT.num });
  text(ctx, `${game.hooks} HOOKS + ${game.scale.toFixed(0)} KG = ${title.score} PTS`, 48, 200, { size: 13, weight: 700, color: '#b9c8c6' });
  rule(ctx, 48, 216, 612, 216, '#3d4f52', 1);
  const stats = [
    ['CASH', money(game.cash)],
    ['FORK', money(forkTotal)],
    ['GEAR', money(gearSpend)],
    ['PURSE', money(purseFor(title.index))],
    ['FISH', `${game.seasonLog.length}`],
    ['SCALE', `${totalKg.toFixed(1)} kg`],
    ['BEST AUCTION', bestAuction ? money(bestAuction) : 'NONE'],
    ['ORDERS', `${wholesaleDays.length} W · ${auctionDays.length} A`],
  ];
  stats.forEach(([label, value], index) => {
    const x = 48 + (index % 4) * 144;
    const y = 244 + Math.floor(index / 4) * 46;
    text(ctx, label, x, y, { size: 9, weight: 800, color: '#b9c8c6', tracking: 2 });
    text(ctx, value, x, y + 20, { size: 15, weight: 900, color: PALETTE.paper, font: FONT.num });
  });

  // Bracket ladder.
  panel(ctx, 648, 96, 604, 250, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
  panelTitle(ctx, 'BRACKET', 668, 122, 'EVERY TITLE NEEDS ITS POINTS');
  BRACKET.forEach((tier, index) => {
    const y = 142 + index * 24;
    const reached = title.score >= tier.at;
    ctx.fillStyle = reached ? PALETTE.ink : '#efe6d2';
    ctx.fillRect(668, y, 564, 20);
    text(ctx, tier.name, 676, y + 14, { size: 10, weight: 800, color: reached ? PALETTE.paper : PALETTE.muted });
    text(ctx, `${tier.at} · ${money(tier.prize)}`, 1224, y + 14, { size: 10, weight: 800, align: 'right', color: reached ? PALETTE.accent2 : PALETTE.muted, font: FONT.num });
  });
  text(ctx, `PURSE ${money(purseFor(title.index))} PAID AT THE CLOSE`, 668, 334, { size: 9, weight: 800, color: PALETTE.muted, tracking: 1 });

  // Itemised ledger.
  panel(ctx, 28, 362, 1224, 250, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
  panelTitle(ctx, 'ITEMISED', 48, 388, 'EVERY DAY, EVERY ORDER, THE RUNNING CASH');
  const cols = [48, 130, 250, 380, 500, 700, 900, 1204];
  const heads = ['DAY', 'CATCH', 'KG', 'FORK', 'ORDER', 'AMOUNT', 'CASH'];
  heads.forEach((head, index) => text(ctx, head, cols[index], 414, { size: 9, weight: 800, color: PALETTE.muted, tracking: 1.5 }));
  rule(ctx, 48, 420, 1224, 420, PALETTE.rule, 1);
  let running = game.startCash;
  for (const entry of game.payouts.slice(0, -7)) running += entry.amount;
  const rows = game.payouts.slice(-7);
  rows.forEach((entry, index) => {
    const y = 442 + index * 20;
    running += entry.amount;
    const fork = entry.choice === 'gear' ? 'GEAR' : entry.choice === 'auction' ? 'AUCTION' : 'WHOLESALE';
    text(ctx, `${entry.day}`, cols[0], y, { size: 11, weight: 800, font: FONT.num });
    text(ctx, `${entry.fish} FISH`, cols[1], y, { size: 11, weight: 700 });
    text(ctx, `${entry.kg.toFixed(1)}`, cols[2], y, { size: 11, weight: 700, font: FONT.num });
    text(ctx, fork, cols[3], y, { size: 11, weight: 800, color: entry.choice === 'auction' ? PALETTE.accent : entry.choice === 'gear' ? PALETTE.warn : PALETTE.ink });
    text(ctx, entry.note, cols[4], y, { size: 10, weight: 600, color: PALETTE.muted });
    text(ctx, money(entry.amount), cols[5], y, { size: 11, weight: 800, font: FONT.num });
    text(ctx, money(running), cols[6], y, { size: 11, weight: 800, font: FONT.num });
    if (index < rows.length - 1) rule(ctx, 48, y + 6, 1224, y + 6, '#eee5d2', 1);
  });
  const totalY = 442 + rows.length * 20 + 4;
  rule(ctx, 48, totalY, 1224, totalY, PALETTE.ink, 2);
  text(ctx, 'TOTAL', cols[0], totalY + 16, { size: 11, weight: 900, tracking: 2 });
  text(ctx, `${wholesaleDays.length} WHOLESALE · ${auctionDays.length} AUCTION`, cols[3], totalY + 16, { size: 11, weight: 800 });
  text(ctx, money(game.cash), cols[6], totalY + 16, { size: 13, weight: 900, font: FONT.num });

  // Math footer.
  panel(ctx, 28, 628, 860, 60, { fill: PALETTE.paper2, border: PALETTE.rule, lw: 1.5, shadow: false });
  text(ctx, 'AUCTION MATH', 44, 650, { size: 9, weight: 800, color: PALETTE.muted, tracking: 2 });
  text(ctx, `EV = ${MARKET.auctionLot} kg × ${money(MARKET.board)} = ${money(auctionEV(MARKET.auctionLot))} · RANGE ${moneyShort(auctionRange(MARKET.auctionLot).min)}-${moneyShort(auctionRange(MARKET.auctionLot).max)} · WHOLESALE ${MARKET.wholesaleLot} kg × ${money(MARKET.wholesaleRate)} = ${money(wholesale(MARKET.wholesaleLot))}`, 44, 672, {
    size: 11, weight: 700, font: FONT.num,
  });
  const rect = { x: 904, y: 628, w: 348, h: 60 };
  if (hitButton(ctx, frame, 'restart', rect, 'FISH ANOTHER SEASON', { fill: PALETTE.accent, size: 16 })) action = 'restart';
  return action;
}

// ---------------------------------------------------------------------------------------------
// Profile

export function drawProfile(ctx, game, frame) {
  let action = null;
  paperBackground(ctx);
  header(ctx, game, 'PROFILE · THE FISHER');
  const title = titleFor(game.hooks, game.scale);
  const purse = purseFor(title.index);
  const latest = game.latestSeason;

  // The latest closed season, kept in this browser.
  panel(ctx, 28, 96, 380, 306, { fill: PALETTE.ink, border: PALETTE.ink, lw: 2, shadow: false });
  text(ctx, 'LATEST PROFILE', 48, 124, { size: 11, weight: 800, color: '#b9c8c6', tracking: 3 });
  if (latest) {
    text(ctx, latest.title, 48, 170, { size: 26, weight: 900, color: PALETTE.paper, font: FONT.serif });
    [
      ['CASH', money(latest.cash)],
      ['PURSE', money(latest.purse ?? 0)],
      ['BRACKET', `${latest.score} PTS`],
      ['CLOSED', `DAY ${latest.day}`],
    ].forEach(([label, value], index) => {
      const y = 204 + index * 44;
      text(ctx, label, 48, y, { size: 9, weight: 800, color: '#b9c8c6', tracking: 2 });
      text(ctx, value, 48, y + 20, { size: 19, weight: 900, color: PALETTE.paper, font: FONT.num });
    });
  } else {
    wrapText(ctx, 'No season closed yet. The first one you finish is kept here.', 48, 156, 320, { size: 12, weight: 600, color: '#b9c8c6', lineHeight: 17 });
  }

  // This season, so far.
  panel(ctx, 28, 418, 380, 198, { fill: '#fffdf6', border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'THIS SEASON', 48, 444, `DAY ${game.day} OF ${SEASON.days}`);
  [
    ['CASH', money(game.cash)],
    ['TITLE', title.name],
    ['PURSE', money(purse)],
    ['BRACKET', `${title.score} PTS`],
  ].forEach(([label, value], index) => {
    const y = 470 + index * 34;
    text(ctx, label, 48, y, { size: 9, weight: 800, color: PALETTE.muted, tracking: 2 });
    text(ctx, value, 388, y, { size: 14, weight: 900, align: 'right', font: index === 1 ? FONT.serif : FONT.num });
  });

  // The roster: every species, caught or not.
  panel(ctx, 424, 96, 828, 398, { fill: '#fffdf6', border: PALETTE.ink, lw: 2.5, shadow: false });
  const caught = journalRows(game.journal).length;
  panelTitle(ctx, 'ROSTER', 444, 122, `${SPECIES.length} SPECIES · ${caught} IN THE BOOK`);
  SPECIES.forEach((species, index) => {
    const x = 444 + (index % 3) * 268;
    const y = 152 + Math.floor(index / 3) * 84;
    const count = game.journal.species[species.id] ?? 0;
    panel(ctx, x, y, 252, 72, { fill: count ? '#eef4ec' : '#f2eee2', border: count ? PALETTE.good : PALETTE.rule, lw: 1.2, shadow: false });
    drawFish(ctx, species.id, x + 40, y + 34, 44, 1, index * 0.7, { wiggle: 0.4 });
    text(ctx, species.name, x + 78, y + 22, { size: 11, weight: 900 });
    text(ctx, count ? `× ${count}` : 'NOT YET', x + 78, y + 38, { size: 9, weight: 800, color: count ? PALETTE.accent : PALETTE.muted, font: FONT.num });
    text(ctx, `${species.tide} · TIER ${species.tier}`, x + 78, y + 54, { size: 8, weight: 700, color: PALETTE.muted });
  });

  // The bracket purse.
  panel(ctx, 424, 510, 828, 106, { fill: PALETTE.paper2, border: PALETTE.rule, lw: 1.5, shadow: false });
  panelTitle(ctx, 'BRACKET PURSE', 444, 536, 'PAID AT THE SEASON CLOSE');
  text(ctx, title.name, 444, 572, { size: 18, weight: 900, font: FONT.serif });
  text(ctx, money(purse), 1232, 572, { size: 22, weight: 900, align: 'right', font: FONT.num, color: PALETTE.accent });
  const next = nextPrize(title.index);
  text(ctx, next === null ? 'TOP TIER REACHED · THE FULL PURSE IS YOURS' : `THE NEXT TIER PAYS ${money(next)} MORE`, 444, 596, { size: 10, weight: 700, color: PALETTE.muted });

  const rect = { x: 424, y: 628, w: 828, h: 56 };
  if (hitButton(ctx, frame, 'profileBack', rect, 'BACK', { fill: PALETTE.ink, size: 16 })) action = 'profileBack';
  return action;
}
