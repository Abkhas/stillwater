// The renderer: the fixed 1280x720 field, the drawing helpers every screen shares, and the lake
// scene itself (sky, water, dock, rod, line, fish). It knows nothing about game state machines.

import { FIELD, PALETTE, FONT, SPOTS } from './config.js';
import { SPECIES } from './fish.js';

/** Sizes the canvas for the window and returns the view that maps field units to it. */
export function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const scale = Math.min(width / FIELD.width, height / FIELD.height);
  return {
    dpr,
    scale,
    ox: (width - FIELD.width * scale) / 2,
    oy: (height - FIELD.height * scale) / 2,
    cssW: width,
    cssH: height,
  };
}

/** A pointer position in field units. */
export function fieldPoint(view, clientX, clientY) {
  return { x: (clientX - view.ox) / view.scale, y: (clientY - view.oy) / view.scale };
}

/** Clears the window and puts the field transform in place. */
export function beginFrame(ctx, view) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, view.cssW, view.cssH);
  ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
  ctx.beginPath();
  ctx.rect(0, 0, FIELD.width, FIELD.height);
  ctx.clip();
}

export function text(ctx, str, x, y, options = {}) {
  const {
    size = 16, weight = 600, color = PALETTE.ink, align = 'left', baseline = 'alphabetic',
    font = FONT.ui, italic = false, alpha = 1, tracking = 0,
  } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (tracking === 0) {
    ctx.fillText(str, x, y);
  } else {
    const chars = [...str];
    const widths = chars.map((char) => ctx.measureText(char).width);
    const total = widths.reduce((sum, w) => sum + w, 0) + tracking * (chars.length - 1);
    let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    for (let index = 0; index < chars.length; index += 1) {
      ctx.fillText(chars[index], cursor, y);
      cursor += widths[index] + tracking;
    }
  }
  ctx.restore();
}

export function wrapText(ctx, str, x, y, maxWidth, options = {}) {
  const { size = 15, lineHeight = size * 1.35, ...rest } = options;
  ctx.save();
  ctx.font = `${rest.weight ?? 500} ${size}px ${rest.font ?? FONT.ui}`;
  const words = str.split(' ');
  let line = '';
  let cursor = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, cursor, { size, ...rest });
      line = word;
      cursor += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) text(ctx, line, x, cursor, { size, ...rest });
  ctx.restore();
  return cursor + lineHeight;
}

export function panel(ctx, x, y, w, h, options = {}) {
  const {
    fill = PALETTE.paper, border = PALETTE.ink, lw = 3, shadow = true, alpha = 1, radius = 0,
  } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (shadow) {
    ctx.fillStyle = 'rgba(12,38,44,0.16)';
    ctx.fillRect(x + 6, y + 7, w, h);
  }
  ctx.fillStyle = fill;
  if (radius > 0 && ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  } else {
    ctx.fillRect(x, y, w, h);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = lw;
      ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
    }
  }
  ctx.restore();
}

export function chip(ctx, label, x, y, options = {}) {
  const {
    size = 12, fill = PALETTE.ink, color = PALETTE.paper, padX = 8, padY = 4, alpha = 1,
  } = options;
  ctx.save();
  ctx.font = `700 ${size}px ${FONT.ui}`;
  const width = ctx.measureText(label).width + padX * 2;
  const height = size + padY * 2;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, y + height / 2 + 1);
  ctx.restore();
  return width;
}

export function button(ctx, rect, label, options = {}) {
  const {
    active = true, fill = PALETTE.accent, color = PALETTE.paper, size = 16, sub = null,
  } = options;
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.globalAlpha = active ? 1 : 0.45;
  ctx.fillStyle = 'rgba(12,38,44,0.2)';
  ctx.fillRect(x + 4, y + 5, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  text(ctx, label, x + w / 2, y + h / 2 + (sub ? -4 : 5), {
    size, weight: 800, color, align: 'center', font: FONT.ui, tracking: 0.5,
  });
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 15, { size: 11, weight: 600, color, align: 'center', alpha: 0.85 });
  ctx.restore();
}

export function stamp(ctx, x, y, label, options = {}) {
  const { color = PALETTE.bad, size = 30, angle = -0.18, sub = null } = options;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(-size * 3.1, -size * 0.75, size * 6.2, size * (sub ? 2 : 1.5));
  text(ctx, label, 0, size * 0.42, { size, weight: 900, color, align: 'center', font: FONT.ui, tracking: 1 });
  if (sub) text(ctx, sub, 0, size * 1.32, { size: size * 0.42, weight: 700, color, align: 'center', font: FONT.ui });
  ctx.restore();
}

export function rule(ctx, x1, y1, x2, y2, color = PALETTE.rule, width = 1) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/** A labelled horizontal bar, used by the meters and the odds table. */
export function bar(ctx, x, y, w, h, fraction, options = {}) {
  const { fill = PALETTE.accent, track = '#e3d8c2', border = null } = options;
  ctx.save();
  ctx.fillStyle = track;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  }
  ctx.restore();
}

export function stars(ctx, count, x, y, options = {}) {
  const { size = 14, color = PALETTE.accent2, empty = '#d8ccb4' } = options;
  for (let index = 0; index < 5; index += 1) {
    drawStar(ctx, x + index * (size + 3), y, size / 2, index < count ? color : empty);
  }
}

function drawStar(ctx, x, y, radius, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const r = point % 2 === 0 ? radius : radius * 0.45;
    const angle = (Math.PI / 5) * point - Math.PI / 2;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (point === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// The lake scene

export const SCENE = { horizon: 262, surface: 300, dockTop: 430 };

const HILLS = [
  { color: PALETTE.hill1, points: [[0, 250], [90, 214], [210, 238], [330, 206], [470, 240], [620, 218], [760, 246], [900, 220], [1040, 244], [1160, 222], [1280, 240], [1280, 300], [0, 300]] },
  { color: PALETTE.hill2, points: [[0, 272], [120, 248], [260, 266], [400, 244], [560, 270], [700, 252], [860, 272], [1000, 250], [1120, 268], [1280, 252], [1280, 300], [0, 300]] },
  { color: PALETTE.hill3, points: [[0, 288], [160, 276], [320, 290], [480, 278], [640, 292], [820, 280], [980, 292], [1140, 282], [1280, 290], [1280, 300], [0, 300]] },
];

function poly(ctx, points, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A low island on the far bank: a hill, two pines and a cabin with a warm window. */
function drawIsland(ctx, time) {
  ctx.save();
  ctx.fillStyle = '#5e8a78';
  ctx.beginPath();
  ctx.moveTo(752, SCENE.surface);
  ctx.quadraticCurveTo(818, 238, 902, 230);
  ctx.quadraticCurveTo(982, 234, 1024, SCENE.surface);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f6b5c';
  for (const [x, h] of [[858, 44], [882, 34]]) {
    ctx.beginPath();
    ctx.moveTo(x, 240);
    ctx.lineTo(x + 12, 240 - h);
    ctx.lineTo(x + 24, 240);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(912, 222, 26, 16);
  ctx.fillStyle = '#a06f3f';
  ctx.beginPath();
  ctx.moveTo(906, 222);
  ctx.lineTo(925, 208);
  ctx.lineTo(944, 222);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255,214,140,${0.65 + 0.25 * Math.sin(time * 1.7)})`;
  ctx.fillRect(920, 228, 7, 6);
  ctx.restore();
}

/** The sky for a day's weather. Bright in every weather, just differently bright. */
export function drawSky(ctx, weather, time) {
  const skies = {
    sun: [PALETTE.sky1, PALETTE.sky2],
    cloud: ['#f4efe2', '#ded9c6'],
    mist: ['#eef0e8', '#d5ddd2'],
    storm: ['#cdd6d6', '#a7b6b8'],
  };
  const [top, bottom] = skies[weather] ?? skies.sun;
  const gradient = ctx.createLinearGradient(0, 0, 0, SCENE.surface);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, SCENE.surface);

  if (weather === 'sun' || weather === 'cloud') {
    const x = weather === 'sun' ? 1010 : 900;
    const y = 92;
    ctx.save();
    ctx.globalAlpha = weather === 'sun' ? 1 : 0.5;
    const glow = ctx.createRadialGradient(x, y, 20, x, y, 150);
    glow.addColorStop(0, 'rgba(255,247,205,0.95)');
    glow.addColorStop(1, 'rgba(255,247,205,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 160, y - 160, 320, 320);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(x, y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Slow cloud bands.
  ctx.save();
  ctx.fillStyle = weather === 'storm' ? 'rgba(150,164,166,0.6)' : 'rgba(255,255,255,0.55)';
  const drift = (time * 6) % 1600;
  for (let index = 0; index < 3; index += 1) {
    const x = ((index * 520 + drift) % 1600) - 160;
    const y = 46 + index * 38;
    ctx.beginPath();
    ctx.ellipse(x, y, 130, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 90, y - 12, 96, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 90, y + 4, 80, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Birds.
  ctx.save();
  ctx.strokeStyle = 'rgba(40,60,64,0.55)';
  ctx.lineWidth = 2;
  for (let index = 0; index < 3; index += 1) {
    const x = 300 + index * 120 + ((time * 10 + index * 40) % 200);
    const y = 90 + index * 22;
    const flap = Math.sin(time * 3 + index) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 9, y + flap);
    ctx.quadraticCurveTo(x - 3, y - 4, x, y);
    ctx.quadraticCurveTo(x + 3, y - 4, x + 9, y + flap);
    ctx.stroke();
  }
  ctx.restore();

  for (const hill of HILLS) poly(ctx, hill.points, hill.color);
  drawIsland(ctx, time);
}

/** The water: surface line, drifting wave strokes, light shafts, motes and the deep gradient. */
export function drawWater(ctx, time, options = {}) {
  const { murk = 0 } = options;
  const gradient = ctx.createLinearGradient(0, SCENE.surface, 0, FIELD.height);
  gradient.addColorStop(0, PALETTE.water1);
  gradient.addColorStop(0.35, PALETTE.water2);
  gradient.addColorStop(1, PALETTE.water3);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, SCENE.surface, FIELD.width, FIELD.height - SCENE.surface);

  // Sun glitter: short bright dashes riding the swell.
  ctx.save();
  for (let index = 0; index < 26; index += 1) {
    const x = (index * 53.7 * 13.1 + Math.sin(time * 0.7 + index) * 18) % FIELD.width;
    const y = SCENE.surface + 6 + ((index * 37) % 120);
    const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.6 + index * 2.3));
    ctx.fillStyle = `rgba(255,255,235,${twinkle * (1 - (y - SCENE.surface) / 160)})`;
    ctx.fillRect(x, y, 10 + (index % 3) * 5, 2);
  }
  ctx.restore();

  // The surface line itself: a bright seam with broken highlights.
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,240,0.5)';
  ctx.fillRect(0, SCENE.surface - 1, FIELD.width, 2.5);
  for (let index = 0; index < 40; index += 1) {
    const x = index * 34 + Math.sin(time * 1.3 + index * 0.7) * 8;
    const alpha = 0.12 + 0.14 * Math.sin(time * 2 + index);
    ctx.fillStyle = `rgba(255,255,240,${Math.max(0.04, alpha)})`;
    ctx.fillRect(x, SCENE.surface, 12 + (index % 4) * 7, 1.5);
  }
  ctx.restore();

  // Light shafts.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let index = 0; index < 7; index += 1) {
    const x = 120 + index * 180 + Math.sin(time * 0.4 + index) * 30;
    const width = 60 + (index % 3) * 26;
    const alpha = 0.05 + 0.03 * Math.sin(time * 0.8 + index * 1.7);
    ctx.fillStyle = `rgba(255,255,225,${Math.max(0.02, alpha)})`;
    ctx.beginPath();
    ctx.moveTo(x, SCENE.surface);
    ctx.lineTo(x + width, SCENE.surface);
    ctx.lineTo(x + width + 120, FIELD.height);
    ctx.lineTo(x + 60, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Wave strokes.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row += 1) {
    const y = SCENE.surface + 12 + row * 18;
    const offset = (time * (14 + row * 6)) % 240;
    for (let x = -240 + offset; x < FIELD.width + 240; x += 240) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 30, y - 4, x + 60, y);
      ctx.quadraticCurveTo(x + 90, y + 4, x + 120, y);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Motes drifting up.
  ctx.save();
  for (let index = 0; index < 46; index += 1) {
    const seed = index * 97.13;
    const x = (seed * 7.3) % FIELD.width;
    const speed = 8 + (index % 5) * 3;
    const y = FIELD.height - ((time * speed + seed * 3) % (FIELD.height - SCENE.surface));
    const alpha = 0.12 + ((index % 4) * 0.05) + murk * 0.08;
    ctx.fillStyle = `rgba(255,255,240,${alpha})`;
    ctx.beginPath();
    ctx.arc(x + Math.sin(time + index) * 4, y, 1.6 + (index % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The dock with its posts, planks and the little fisher. */
export function drawDock(ctx, time) {
  const top = SCENE.dockTop;
  // Posts.
  ctx.save();
  ctx.fillStyle = PALETTE.woodDark;
  for (const x of [18, 96, 180]) {
    ctx.fillRect(x, top + 16, 14, 210);
  }
  // Planks.
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(0, top, 236, 26);
  ctx.fillStyle = '#a06f3f';
  for (let index = 0; index < 8; index += 1) ctx.fillRect(index * 30 + 2, top + 2, 24, 8);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(0, top, 236, 26);
  // A bucket and a lantern.
  ctx.fillStyle = '#7f9aa6';
  ctx.fillRect(56, top - 26, 30, 26);
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeRect(56, top - 26, 30, 26);
  ctx.beginPath();
  ctx.arc(71, top - 26, 13, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent2;
  ctx.beginPath();
  ctx.arc(190, top - 12, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeRect(184, top - 30, 12, 14);
  // The fisher: a seated silhouette with a hat and a rod.
  const bob = Math.sin(time * 1.2) * 3;
  ctx.fillStyle = '#2c4a52';
  ctx.beginPath();
  ctx.ellipse(150, top - 34 + bob, 20, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9c9a0';
  ctx.beginPath();
  ctx.arc(150, top - 74 + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c48a3f';
  ctx.beginPath();
  ctx.ellipse(150, top - 84 + bob, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(136, top - 94 + bob, 28, 10);
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeRect(136, top - 94 + bob, 28, 10);
  // Arms raised to the rod's grip.
  ctx.strokeStyle = '#2c4a52';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(158, top - 46 + bob);
  ctx.lineTo(182, top - 72 + bob);
  ctx.stroke();
  ctx.restore();
}

/** The rod from the fisher's hands to its tip, bending more under tension. */
export function drawRod(ctx, tip, tension) {
  const base = { x: 182, y: SCENE.dockTop - 72 };
  const bend = Math.min(1, tension / 100) * 26;
  ctx.save();
  ctx.strokeStyle = '#5b3a1e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo((base.x + tip.x) / 2, (base.y + tip.y) / 2 + 26 - bend, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#d8b06a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y - 3);
  ctx.quadraticCurveTo((base.x + tip.x) / 2, (base.y + tip.y) / 2 + 23 - bend, tip.x, tip.y - 3);
  ctx.stroke();
  ctx.restore();
}

/** The line from the rod tip to wherever it ends, plus its little sag. */
export function drawLine(ctx, tip, end, tension, time, color = 'rgba(32,52,56,0.8)') {
  const sag = Math.max(0, 40 - tension * 0.35);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  const mx = (tip.x + end.x) / 2;
  const my = (tip.y + end.y) / 2 + sag + Math.sin(time * 5) * 1.5;
  ctx.quadraticCurveTo(mx, my, end.x, end.y);
  ctx.stroke();
  ctx.restore();
}

export function drawBobber(ctx, x, y, time, dip = 0) {
  const yy = y + Math.sin(time * 3) * 2 + dip;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 12, 3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(x, yy - 3, 7, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.arc(x, yy - 3, 7, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, yy - 3, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, yy - 10);
  ctx.lineTo(x, yy - 18);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent2;
  ctx.beginPath();
  ctx.arc(x, yy - 19, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(x - 2.4, yy - 6.5, 2.4, 1.5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Ripples on the surface, for a bite or a splash. */
export function drawRipples(ctx, x, y, radius, alpha) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, radius + index * 14, (radius + index * 14) * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Splash droplets at the surface above a fighting fish. */
export function drawSplash(ctx, x, y, time, strength) {
  ctx.save();
  for (let index = 0; index < 9; index += 1) {
    const phase = (time * 3 + index * 0.7) % 1;
    const dx = Math.sin(index * 4.1 + time) * 26 * strength;
    const dy = -phase * 34 * strength;
    ctx.globalAlpha = 1 - phase;
    ctx.fillStyle = '#eaf8f4';
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, 3.4 * (1 - phase * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // A ring spreading where the splash lands.
  ctx.globalAlpha = 1;
  const ring = (time * 1.6) % 1;
  ctx.strokeStyle = 'rgba(234,248,244,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, 10 + ring * 36, 2.5 + ring * 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Reeds in the near corners, swaying. */
export function drawReeds(ctx, time) {
  ctx.save();
  for (const side of [0, 1]) {
    const baseX = side === 0 ? -6 : FIELD.width + 6;
    const dir = side === 0 ? 1 : -1;
    for (let index = 0; index < 9; index += 1) {
      const x = baseX + dir * (index * 17 + 6);
      const height = 120 + (index % 4) * 46;
      const sway = Math.sin(time * 1.1 + index) * 9;
      const baseY = FIELD.height;
      ctx.strokeStyle = index % 3 === 0 ? PALETTE.reedDark : PALETTE.reed;
      ctx.lineWidth = 4 - (index % 2);
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.4, baseY - height * 0.6, x + sway, baseY - height);
      ctx.stroke();
      ctx.fillStyle = index % 3 === 0 ? PALETTE.reedDark : PALETTE.reed;
      ctx.beginPath();
      ctx.ellipse(x + sway, baseY - height - 6, 4, 12, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Lily pads and one flower, drifting in the near water. */
export function drawLilies(ctx, time) {
  ctx.save();
  const pads = [
    [166, 560, 26, 0.3], [214, 596, 18, 1.2], [1090, 548, 30, 2.1], [1142, 588, 20, 0.8], [1046, 602, 16, 1.7],
  ];
  for (const [x, y, radius, phase] of pads) {
    const drift = Math.sin(time * 0.6 + phase) * 4;
    ctx.fillStyle = '#3f8f5e';
    ctx.beginPath();
    ctx.ellipse(x + drift, y, radius, radius * 0.45, 0, 0.25, Math.PI * 2 + 0.05);
    ctx.lineTo(x + drift, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(23,37,43,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x + drift, y, radius * 0.7, radius * 0.3, 0, Math.PI * 0.2, Math.PI * 1.1);
    ctx.stroke();
  }
  const fx = 1090 + Math.sin(time * 0.6 + 2.1) * 4;
  ctx.fillStyle = '#f7c6d0';
  for (let petal = 0; petal < 6; petal += 1) {
    const angle = petal * (Math.PI / 3) + time * 0.1;
    ctx.beginPath();
    ctx.ellipse(fx + Math.cos(angle) * 6, 544 + Math.sin(angle) * 4, 6, 3.4, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.accent2;
  ctx.beginPath();
  ctx.arc(fx, 544, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The three channel marks of the lake, bobbing on the swell; pure scene decoration. */
export function drawMarks(ctx, time) {
  const marks = [
    { name: 'PLNTKY', x: 448, y: 372, phase: 0.0, tilt: -0.05 },
    { name: 'LUFIAQ', x: 660, y: 350, phase: 1.9, tilt: 0.04 },
    { name: 'WINGODY', x: 872, y: 386, phase: 3.4, tilt: -0.03 },
  ];
  for (const mark of marks) {
    const bob = Math.sin(time * 1.1 + mark.phase) * 3;
    const sway = Math.sin(time * 0.7 + mark.phase) * 0.03;
    const x = mark.x;
    const y = mark.y + bob;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(mark.tilt + sway);
    ctx.fillStyle = 'rgba(23,37,43,0.12)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.ellipse(0, 4, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 8, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 12, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(0, -24);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent2;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(11, -20);
    ctx.lineTo(0, -16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.font = `800 8px ${FONT.ui}`;
    const width = ctx.measureText(mark.name).width + 12;
    ctx.fillStyle = 'rgba(23,37,43,0.55)';
    ctx.fillRect(x - width / 2, y + 22, width, 13);
    ctx.restore();
    text(ctx, mark.name, x, y + 32, { size: 8, weight: 800, align: 'center', color: PALETTE.paper, tracking: 1.2 });
  }
}

/** Slow motes drifting down the water column; pure scene decoration. */
export function drawMotes(ctx, time) {
  ctx.save();
  for (let index = 0; index < 18; index += 1) {
    const x = (index * 97.3 + Math.sin(time * 0.5 + index) * 30 + FIELD.width) % FIELD.width;
    const y = 320 + ((index * 53 + time * 7) % 320);
    const alpha = 0.16 + 0.14 * Math.sin(time * 1.3 + index * 1.7);
    ctx.fillStyle = `rgba(255,250,225,${Math.max(0.05, alpha)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + (index % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A soft dark edge, drawn after the scene and before the HUD, to focus the lake. */
export function drawVignette(ctx) {
  const gradient = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
  gradient.addColorStop(0, 'rgba(8,26,30,0)');
  gradient.addColorStop(1, 'rgba(8,26,30,0.22)');
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.restore();
}

/** Kelp and rocks along the bottom. */
export function drawBed(ctx, time) {
  ctx.save();
  ctx.fillStyle = '#17647a';
  ctx.beginPath();
  ctx.moveTo(0, FIELD.height);
  ctx.lineTo(0, FIELD.height - 40);
  ctx.quadraticCurveTo(140, FIELD.height - 76, 300, FIELD.height - 38);
  ctx.quadraticCurveTo(460, FIELD.height - 6, 620, FIELD.height - 44);
  ctx.quadraticCurveTo(800, FIELD.height - 80, 960, FIELD.height - 40);
  ctx.quadraticCurveTo(1120, FIELD.height - 4, 1280, FIELD.height - 48);
  ctx.lineTo(1280, FIELD.height);
  ctx.closePath();
  ctx.fill();
  for (let index = 0; index < 11; index += 1) {
    const x = 60 + index * 116;
    const height = 50 + (index % 4) * 30;
    const sway = Math.sin(time * 1.4 + index) * 10;
    ctx.strokeStyle = index % 2 ? '#2f8f7a' : '#1f7566';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, FIELD.height - 20);
    ctx.quadraticCurveTo(x + sway * 0.5, FIELD.height - 20 - height * 0.6, x + sway, FIELD.height - 20 - height);
    ctx.stroke();
  }
  // Rocks.
  ctx.fillStyle = '#2a6f80';
  for (const [x, w, h] of [[180, 90, 30], [420, 130, 44], [760, 100, 26], [1040, 150, 50], [1200, 80, 22]]) {
    ctx.beginPath();
    ctx.ellipse(x, FIELD.height - 22, w, h, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Ambient fish silhouettes far in the water. */
export function drawAmbientFish(ctx, time) {
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#063f52';
  for (let index = 0; index < 5; index += 1) {
    const speed = 12 + index * 4;
    const x = ((time * speed + index * 260) % (FIELD.width + 200)) - 100;
    const y = 420 + index * 44 + Math.sin(time + index) * 10;
    const size = 12 + (index % 3) * 6;
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x - size - size * 0.6, y - size * 0.3);
    ctx.lineTo(x - size - size * 0.6, y + size * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Fish

/**
 * One species drawn at (x, y), length len, facing dir (1 right, -1 left). t drives the tail and
 * fin wiggle; opts.wiggle scales it, opts.alpha fades it, opts.hooked draws the mouth open.
 */
export function drawFish(ctx, speciesId, x, y, len, dir, t, options = {}) {
  const species = speciesByIdSafe(speciesId);
  const art = species.art;
  const { wiggle = 1, alpha = 1, hooked = false } = options;
  const scale = len / art.len;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;
  const sway = Math.sin(t * (3 + species.speed * 2)) * wiggle;
  const h = art.len * art.h;

  if (art.eel) {
    // A long body: a ribbon with a travelling wave.
    ctx.strokeStyle = art.color;
    ctx.lineWidth = h * 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let step = 0; step <= 10; step += 1) {
      const px = -art.len * 0.5 + (art.len * step) / 10;
      const py = Math.sin(t * 5 - step * 0.7) * 10 * wiggle;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = art.belly;
    ctx.lineWidth = h * 0.5;
    ctx.beginPath();
    for (let step = 0; step <= 10; step += 1) {
      const px = -art.len * 0.5 + (art.len * step) / 10;
      const py = Math.sin(t * 5 - step * 0.7) * 10 * wiggle + h * 0.4;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(art.len * 0.42, -h * 0.2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Tail.
    ctx.fillStyle = art.fin;
    ctx.beginPath();
    ctx.moveTo(-art.len * 0.46, 0);
    ctx.lineTo(-art.len * 0.62, -h * 0.5 + sway * 8);
    ctx.lineTo(-art.len * 0.56, 0);
    ctx.lineTo(-art.len * 0.62, h * 0.5 + sway * 8);
    ctx.closePath();
    ctx.fill();
    // Dorsal fin.
    ctx.beginPath();
    ctx.moveTo(-art.len * 0.18, -h * 0.52);
    ctx.quadraticCurveTo(0, -h * 0.52 - 16, art.len * 0.16, -h * 0.44);
    ctx.closePath();
    ctx.fill();
    // Body.
    const body = new Path2D();
    body.ellipse(0, 0, art.len * 0.5, h * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = art.color;
    ctx.fill(body);
    // Belly.
    ctx.save();
    ctx.clip(body);
    ctx.fillStyle = art.belly;
    ctx.beginPath();
    ctx.ellipse(0, h * 0.3, art.len * 0.46, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    if (art.stripes) {
      ctx.fillStyle = art.fin;
      ctx.globalAlpha = 0.55;
      for (let index = 0; index < art.stripes; index += 1) {
        const px = -art.len * 0.28 + index * (art.len * 0.14);
        ctx.fillRect(px, -h, 4, h * 2);
      }
      ctx.globalAlpha = alpha;
    }
    if (art.spots) {
      ctx.fillStyle = art.fin;
      for (let index = 0; index < art.spots; index += 1) {
        const angle = index * 2.4;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * art.len * 0.3, Math.sin(angle) * h * 0.3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (art.scutes) {
      ctx.fillStyle = '#3d4d58';
      for (let index = 0; index < art.scutes; index += 1) {
        const px = -art.len * 0.34 + index * (art.len * 0.11);
        ctx.beginPath();
        ctx.moveTo(px, -h * 0.5);
        ctx.lineTo(px + 6, -h * 0.5 - 9);
        ctx.lineTo(px + 12, -h * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
    // Outline.
    ctx.strokeStyle = 'rgba(20,40,44,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke(body);
    // Gill.
    ctx.strokeStyle = 'rgba(20,40,44,0.3)';
    ctx.beginPath();
    ctx.arc(art.len * 0.2, 0, h * 0.36, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();
    // Whiskers.
    if (art.whiskers) {
      ctx.strokeStyle = 'rgba(20,40,44,0.5)';
      ctx.beginPath();
      ctx.moveTo(art.len * 0.46, h * 0.1);
      ctx.quadraticCurveTo(art.len * 0.6, h * 0.2, art.len * 0.66, h * 0.1 + sway * 3);
      ctx.moveTo(art.len * 0.46, h * 0.16);
      ctx.quadraticCurveTo(art.len * 0.58, h * 0.3, art.len * 0.62, h * 0.34);
      ctx.stroke();
    }
    // Teeth.
    if (art.teeth && hooked) {
      ctx.fillStyle = '#fffdf3';
      ctx.beginPath();
      ctx.moveTo(art.len * 0.5, h * 0.05);
      ctx.lineTo(art.len * 0.44, h * 0.12);
      ctx.lineTo(art.len * 0.5, h * 0.16);
      ctx.closePath();
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.arc(art.len * 0.34, -h * 0.08, 4.6 * art.eye, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(art.len * 0.35, -h * 0.08, 2.4 * art.eye, 0, Math.PI * 2);
    ctx.fill();
    // Pectoral fin.
    ctx.fillStyle = art.fin;
    ctx.beginPath();
    ctx.ellipse(art.len * 0.1, h * 0.24, art.len * 0.12, h * 0.18, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Hook at the mouth when hooked.
    if (hooked) {
      ctx.strokeStyle = '#8a959a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(art.len * 0.5, h * 0.12, 5, -Math.PI / 2, Math.PI * 0.9);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function speciesByIdSafe(id) {
  for (const species of SPECIES) if (species.id === id) return species;
  return SPECIES[0];
}
