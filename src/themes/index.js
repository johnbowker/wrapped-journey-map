// The four styles. Each one says how the sea, land, lit regions, routes, pins, plane, panels and type look.
import { tracePartial } from '../lib/render.js';
import { WW, WH } from '../lib/journey.js';

const font = (family, weight = 400, extra = '') => (s) => `${extra}${weight} ${s}px ${family}`;
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function routeStroke(ctx, l, p, px, color, width, opts = {}) {
  tracePartial(ctx, l, p);
  ctx.lineCap = opts.cap || 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash(opts.dash ? opts.dash.map((d) => d * px) : []);
  if (opts.under) { ctx.strokeStyle = opts.under; ctx.lineWidth = (width + (opts.underW || 4)) * px; ctx.stroke(); }
  ctx.strokeStyle = color; ctx.lineWidth = width * px; ctx.stroke();
  ctx.setLineDash([]);
}

// ———————————————————————————— Glass: frosted panels over a soft, moving colour field
const glass = {
  id: 'glass', name: 'Glass', blurb: 'Frosted panels over a soft, glowing colour field',
  fonts: { title: font('Inter', 700), leg: font('Inter', 600), body: font('Inter', 500), kicker: font('Inter', 600), number: font('Inter', 600) },
  color: { ink: '#ffffff', muted: 'rgba(255,255,255,0.72)', accent: '#9be7ff', accent2: 'rgba(190,235,255,0.85)' },
  kicker: (s) => s.toUpperCase(),
  background(ctx, w, h, t) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0d1b3d'); g.addColorStop(0.55, '#16446a'); g.addColorStop(1, '#2d2266');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const blob = (x, y, r, c) => { const b = ctx.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, c); b.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = b; ctx.fillRect(0, 0, w, h); };
    blob(w * (0.25 + 0.05 * Math.sin(t * 0.21)), h * (0.3 + 0.06 * Math.cos(t * 0.17)), 700, 'rgba(255,120,190,0.32)');
    blob(w * (0.72 + 0.05 * Math.cos(t * 0.19)), h * (0.7 + 0.05 * Math.sin(t * 0.23)), 800, 'rgba(70,220,255,0.30)');
    blob(w * 0.55, h * 0.1, 600, 'rgba(140,120,255,0.25)');
  },
  land(ctx, path, px, coast) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill(path);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.9 * px; ctx.stroke(coast);
  },
  region(ctx, d, a, px, kind, o = d) {
    ctx.globalAlpha = a;
    ctx.fillStyle = kind === 'state' ? 'rgba(160,230,255,0.55)' : 'rgba(130,215,255,0.5)'; ctx.fill(d);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.3 * px; ctx.stroke(o);
    ctx.globalAlpha = 1;
  },
  route(ctx, l, p, px) {
    ctx.save(); ctx.shadowColor = 'rgba(160,230,255,0.9)'; ctx.shadowBlur = 10;
    routeStroke(ctx, l, p, px, '#ffffff', 3.2);
    ctx.restore();
  },
  ring(ctx, [x, y], q, px) { ctx.strokeStyle = `rgba(255,255,255,${(1 - q) * 0.9})`; ctx.lineWidth = 2.5 * px; ctx.beginPath(); ctx.arc(x, y, (6 + 34 * q) * px, 0, 7); ctx.stroke(); },
  pin(ctx, x, y, px, on) {
    ctx.globalAlpha = on; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 5.5 * px, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(x, y, 10 * px, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
  },
  plane(ctx, a) {
    ctx.rotate(a);
    const body = new Path2D('M30 0 C30 -3 26 -4.5 20 -4.5 L-22 -3.6 Q-30 -3 -31 0 Q-30 3 -22 3.6 L20 4.5 C26 4.5 30 3 30 0Z');
    const wings = new Path2D('M8 -3 L-6 -30 L-12 -30 L-6 -3Z M8 3 L-6 30 L-12 30 L-6 3Z M-22 -2 L-29 -12 L-32 -12 L-29 -2Z M-22 2 L-29 12 L-32 12 L-29 2Z');
    ctx.save(); ctx.translate(5, 8); ctx.fillStyle = 'rgba(0,10,40,0.35)'; ctx.filter = 'blur(4px)'; ctx.fill(wings); ctx.fill(body); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill(wings); ctx.fill(body);
    ctx.fillStyle = 'rgba(120,200,255,0.9)'; ctx.fillRect(18, -2, 6, 4);
  },
  panel(ctx, x, y, w, h) {
    const r = 30;
    ctx.save();
    rr(ctx, x, y, w, h, r); ctx.clip();
    if ('filter' in ctx) { ctx.filter = 'blur(26px) saturate(1.4)'; ctx.drawImage(ctx.canvas, x, y, w, h, x, y, w, h); ctx.filter = 'none'; }
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(255,255,255,0.24)'); g.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.save(); rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r);
    const s = ctx.createLinearGradient(x, y, x + w, y + h);
    s.addColorStop(0, 'rgba(255,255,255,0.75)'); s.addColorStop(0.5, 'rgba(255,255,255,0.18)'); s.addColorStop(1, 'rgba(255,255,255,0.5)');
    ctx.strokeStyle = s; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  },
  tick(ctx, x, y, size, p) {
    ctx.save(); ctx.globalAlpha *= Math.min(1, p * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x, y, size * 0.32, 0, 7); ctx.fill();
    ctx.strokeStyle = '#16446a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - size * 0.14, y); ctx.lineTo(x - size * 0.03, y + size * 0.11); ctx.lineTo(x + size * 0.16, y - size * 0.12); ctx.stroke();
    ctx.restore();
  },
};

// ———————————————————————————— Point & Click: a chunky pixel travel screen from an early-90s adventure game
const PAL = { sea: [61, 142, 201], sea2: [93, 165, 214], shallow: [138, 192, 228], foam: [190, 222, 240], land: [224, 163, 92], land2: [196, 136, 72],
  land3: [160, 104, 52], ink: [36, 17, 10], red: [200, 38, 28], red2: [128, 24, 18], white: [255, 248, 230], tan: [237, 205, 150] };
const PAL_LIST = Object.values(PAL);
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const qCache = new Map();
function quantize(b, w, h) {
  const im = b.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const key = (d[i] >> 2) << 12 | (d[i + 1] >> 2) << 6 | (d[i + 2] >> 2);
    let c = qCache.get(key);
    if (!c) {
      let bd = 1e9;
      for (const p of PAL_LIST) { const e = (d[i] - p[0]) ** 2 + (d[i + 1] - p[1]) ** 2 + (d[i + 2] - p[2]) ** 2; if (e < bd) { bd = e; c = p; } }
      qCache.set(key, c);
    }
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  b.putImageData(im, 0, 0);
}
let ditherTile = null;
function dither() {
  if (ditherTile) return ditherTile;
  // Smooth value noise, thresholded through a Bayer matrix: soft blobs of darker and lighter ground.
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), r = rng(11), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const G = 8, cells = Array.from({ length: G * G }, r);
  const at = (i, j) => cells[((j % G) + G) % G * G + ((i % G) + G) % G];
  const noise = (x, y) => {
    const fx = (x / N) * G, fy = (y / N) * G, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    return at(i, j) * (1 - su) * (1 - sv) + at(i + 1, j) * su * (1 - sv) + at(i, j + 1) * (1 - su) * sv + at(i + 1, j + 1) * su * sv;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = noise(x, y), th = (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    if (v > 0.6 + th * 0.18) { g.fillStyle = rgb(PAL.land2); g.fillRect(x, y, 1, 1); }
    else if (v < 0.3 + th * 0.12) { g.fillStyle = rgb(PAL.tan); g.fillRect(x, y, 1, 1); }
  }
  return (ditherTile = c);
}
const pixel = {
  id: 'pixel', name: 'Point & Click', blurb: 'A chunky pixel travel screen from an early-90s adventure game',
  pixel: { scale: 4, quantize },
  fonts: { title: font("'Silkscreen'", 400), leg: font("'VT323'", 400), body: font("'VT323'", 400), kicker: font("'Silkscreen'", 400), number: font("'VT323'", 400) },
  color: { ink: '#E0A35C', muted: '#8AC0E4', accent: '#EDCD96', accent2: '#8AC0E4' },
  kicker: (s) => s.toUpperCase(),
  background(ctx, w, h) {
    ctx.fillStyle = rgb(PAL.sea); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = rgb(PAL.sea2);
    const r = rng(5);
    for (let i = 0; i < 160; i++) { const x = Math.floor(r() * w), y = Math.floor(r() * h); ctx.fillRect(x, y, 3, 1); }
  },
  shallow: { color: rgb(PAL.shallow), width: 4 },
  land(ctx, path, px, coast) {
    ctx.strokeStyle = rgb(PAL.foam); ctx.lineWidth = 2 * px; ctx.stroke(coast);
    ctx.fillStyle = rgb(PAL.land); ctx.fill(path);
    // The dithered terrain is fixed to the map, so it travels with the land as the camera pans.
    const pat = ctx.createPattern(dither(), 'repeat');
    const n = Math.max(1, Math.round(WW / (128 * px))), sc = WW / (n * 128); // whole tiles per lap of the world, so the wrap is seamless
    pat.setTransform(new DOMMatrix([sc, 0, 0, sc, 0, 0]));
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.clip(path); ctx.fillStyle = pat; ctx.fillRect(-10, -10, WW + 20, WH + 20); ctx.restore();
    ctx.strokeStyle = rgb(PAL.ink); ctx.lineWidth = 1 * px; ctx.stroke(coast);
  },
  region(ctx, d, a, px, kind, o = d) {
    if (a < 0.5) return; // pixels don't fade: they switch
    ctx.fillStyle = rgb(PAL.red); ctx.fill(d);
    ctx.strokeStyle = rgb(PAL.red2); ctx.lineWidth = 1 * px; ctx.stroke(o);
  },
  route(ctx, l, p, px) { routeStroke(ctx, l, p, px, rgb(PAL.red), 1.2, { under: rgb(PAL.ink), underW: 1.4, cap: 'square' }); },
  ring(ctx, [x, y], q, px) { if (Math.floor(q * 6) % 2) return; ctx.strokeStyle = rgb(PAL.white); ctx.lineWidth = 1 * px; ctx.strokeRect(x - (2 + 7 * q) * px, y - (2 + 7 * q) * px, (4 + 14 * q) * px, (4 + 14 * q) * px); },
  pin(ctx, x, y, px, on) {
    if (on < 0.5) return;
    ctx.fillStyle = rgb(PAL.ink); ctx.fillRect(x - 2 * px, y - 2 * px, 4 * px, 4 * px);
    ctx.fillStyle = rgb(PAL.red); ctx.fillRect(x - 1 * px, y - 1 * px, 2 * px, 2 * px);
  },
  plane(ctx, a) {
    // A flying boat seen from above, turned to the nearest of 16 headings, like an old sprite sheet.
    ctx.rotate(Math.round(a / (Math.PI / 8)) * (Math.PI / 8));
    const sprite = (dx, dy, body, float, wing) => {
      ctx.fillStyle = float; ctx.fillRect(-2 + dx, -6 + dy, 7, 2); ctx.fillRect(-2 + dx, 4 + dy, 7, 2);
      ctx.fillStyle = wing; ctx.fillRect(1 + dx, -9 + dy, 3, 18);
      ctx.fillStyle = body; ctx.fillRect(-7 + dx, -1 + dy, 15, 3); ctx.fillRect(8 + dx, 0 + dy, 1, 1);
      ctx.fillStyle = wing; ctx.fillRect(-7 + dx, -4 + dy, 2, 9);
    };
    sprite(2, 3, 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.45)');
    sprite(0, 0, rgb(PAL.white), rgb(PAL.red), rgb(PAL.tan));
    ctx.fillStyle = rgb(PAL.ink); ctx.fillRect(6, 0, 1, 1);
  },
  panel(ctx, x, y, w, h) {
    ctx.fillStyle = rgb(PAL.ink); ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
    ctx.fillStyle = '#7A4F2A'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#2B1A12'; ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + w + 6, y + 6, 8, h + 8); ctx.fillRect(x + 6, y + h + 6, w + 8, 8);
  },
  tick(ctx, x, y, size, p) {
    if (p < 0.3) return;
    const u = Math.max(3, Math.round(size / 9));
    ctx.fillStyle = rgb(PAL.red);
    [[-2, 0], [-1, 1], [0, 2], [1, 1], [2, 0], [3, -1], [4, -2]].forEach(([i, j]) => ctx.fillRect(x + i * u - u, y + j * u - u, u, u));
  },
  textFx(ctx) { ctx.shadowColor = '#C8261C'; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 5; ctx.shadowBlur = 0; },
};

// ———————————————————————————— Golden Age: a mid-century airline poster map on cream paper
let paperTile = null;
function paper() {
  if (paperTile) return paperTile;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = rng(3), im = g.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) { const v = r(); im.data[i] = im.data[i + 1] = im.data[i + 2] = v < 0.5 ? 0 : 255; im.data[i + 3] = 14 + v * 10; }
  g.putImageData(im, 0, 0);
  return (paperTile = c);
}
let hatchTile = null;
function hatch() {
  if (hatchTile) return hatchTile;
  const c = document.createElement('canvas'); c.width = 40; c.height = 14;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(30,47,74,0.22)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(2, 9); g.quadraticCurveTo(7, 5, 12, 9); g.quadraticCurveTo(17, 13, 22, 9); g.stroke();
  return (hatchTile = c);
}
const retro = {
  id: 'retro', name: 'Golden Age', blurb: 'A mid-century airline poster map on cream paper',
  fonts: { title: font("'Limelight'", 400), leg: font("'Limelight'", 400), body: font("'Josefin Sans'", 600), kicker: font("'Josefin Sans'", 700), number: font("'Josefin Sans'", 700) },
  color: { ink: '#1E2F4A', muted: '#2F6F73', accent: '#D9573F', accent2: '#B4762A' },
  kicker: (s) => s.toUpperCase().split('').join(' '),
  background(ctx, w, h) { ctx.fillStyle = '#EFE3C8'; ctx.fillRect(0, 0, w, h); },
  ocean(ctx, J, px) {
    ctx.fillStyle = '#A8CEC4'; ctx.fill(J.sphere);
    const p = ctx.createPattern(hatch(), 'repeat'); p.setTransform(new DOMMatrix([0.9, 0, 0, 0.9, 0, 0]));
    ctx.fillStyle = p; ctx.fill(J.sphere);
  },
  graticule: { step: 15, color: 'rgba(30,47,74,0.18)', width: 1, dash: [2, 5] },
  shallow: { color: 'rgba(239,227,200,0.55)', width: 7 },
  land(ctx, path, px, coast) {
    ctx.fillStyle = '#F2E4C2'; ctx.fill(path);
    ctx.strokeStyle = '#1E2F4A'; ctx.lineWidth = 1.1 * px; ctx.stroke(coast);
  },
  region(ctx, d, a, px, kind, o = d) {
    ctx.globalAlpha = a;
    ctx.fillStyle = kind === 'state' ? '#E8A93E' : '#E9B44C'; ctx.fill(d);
    ctx.strokeStyle = '#1E2F4A'; ctx.lineWidth = 1.2 * px; ctx.stroke(o);
    ctx.globalAlpha = 1;
  },
  route(ctx, l, p, px) { routeStroke(ctx, l, p, px, '#D9573F', 2.6, { dash: [10, 7], cap: 'butt' }); },
  ring(ctx, [x, y], q, px) { ctx.strokeStyle = `rgba(217,87,63,${1 - q})`; ctx.lineWidth = 2 * px; ctx.setLineDash([4 * px, 4 * px]); ctx.beginPath(); ctx.arc(x, y, (6 + 28 * q) * px, 0, 7); ctx.stroke(); ctx.setLineDash([]); },
  pin(ctx, x, y, px, on) {
    ctx.globalAlpha = on;
    ctx.fillStyle = '#EFE3C8'; ctx.strokeStyle = '#1E2F4A'; ctx.lineWidth = 2 * px;
    ctx.beginPath(); ctx.arc(x, y, 6 * px, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#D9573F'; ctx.beginPath(); ctx.arc(x, y, 2.6 * px, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  },
  plane(ctx, a, t) {
    // A four-engined propeller airliner, from above.
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(30,47,74,0.22)'; ctx.save(); ctx.translate(5, 7); ctx.fillRect(-24, -26, 14, 52); ctx.restore();
    ctx.fillStyle = '#F7F0DE'; ctx.strokeStyle = '#1E2F4A'; ctx.lineWidth = 1.6;
    const wing = new Path2D('M6 -30 L12 -30 L10 30 L4 30Z');
    const tail = new Path2D('M-24 -12 L-19 -12 L-20 12 L-25 12Z');
    const body = new Path2D('M32 0 C32 -3.5 27 -5 22 -5 L-26 -3 Q-31 -2 -31 0 Q-31 2 -26 3 L22 5 C27 5 32 3.5 32 0Z');
    [wing, tail, body].forEach((p) => { ctx.fill(p); ctx.stroke(p); });
    ctx.fillStyle = '#1E2F4A';
    for (const y of [-21, -11, 11, 21]) {
      ctx.fillRect(9, y - 2, 9, 4);
      ctx.save(); ctx.translate(19, y); ctx.globalAlpha *= 0.45; ctx.beginPath(); ctx.ellipse(0, 0, 1.4, 6.5, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#D9573F'; ctx.fillRect(-12, -5, 22, 2.2); ctx.fillRect(-12, 2.8, 22, 2.2);
  },
  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(30,47,74,0.2)'; ctx.fillRect(x + 8, y + 10, w, h);
    ctx.fillStyle = '#F6ECD6'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#1E2F4A'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    ctx.lineWidth = 1.2; ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);
    ctx.fillStyle = '#D9573F'; ctx.fillRect(x + 9, y + 9, w - 18, 6);
  },
  tick(ctx, x, y, size, p) {
    // A little postmark, stamped at an angle.
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25); ctx.scale(0.6 + 0.4 * Math.min(1, p * 1.5), 0.6 + 0.4 * Math.min(1, p * 1.5));
    ctx.strokeStyle = '#D9573F'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, size * 0.36, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, size * 0.22, 0, 7); ctx.stroke();
    ctx.restore();
  },
  overlay(ctx, w, h) {
    const p = ctx.createPattern(paper(), 'repeat'); ctx.fillStyle = p; ctx.fillRect(0, 0, w, h);
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, h * 1.05);
    v.addColorStop(0, 'rgba(120,80,30,0)'); v.addColorStop(1, 'rgba(120,80,30,0.28)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  },
  finish(ctx, w, h) { ctx.strokeStyle = '#1E2F4A'; ctx.lineWidth = 6; ctx.strokeRect(22, 22, w - 44, h - 44); ctx.lineWidth = 1.5; ctx.strokeRect(34, 34, w - 68, h - 68); },
};

// ———————————————————————————— Hypersonic: a neon flight-deck display for a jet that crosses oceans in an hour
let stars = null;
const hyper = {
  id: 'hyper', name: 'Hypersonic', blurb: 'A neon flight-deck display for a jet that crosses oceans in an hour',
  fonts: { title: font("'Orbitron'", 800), leg: font("'Rajdhani'", 700), body: font("'Rajdhani'", 600), kicker: font("'Orbitron'", 500), number: font("'Orbitron'", 500) },
  color: { ink: '#E6FBFF', muted: '#5BD8FF', accent: '#FF4FD8', accent2: '#9AF0FF' },
  kicker: (s) => s.toUpperCase(),
  background(ctx, w, h, t) {
    const g = ctx.createRadialGradient(w * 0.4, h * 0.5, 50, w * 0.4, h * 0.5, w * 0.8);
    g.addColorStop(0, '#0A1A33'); g.addColorStop(1, '#02040C');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (!stars) { const r = rng(9); stars = Array.from({ length: 220 }, () => [r() * w, r() * h, r()]); }
    for (const [x, y, s] of stars) { ctx.fillStyle = `rgba(160,230,255,${0.15 + 0.35 * s * (0.6 + 0.4 * Math.sin(t * 1.3 + s * 20))})`; ctx.fillRect(x, y, 1.6, 1.6); }
  },
  graticule: { step: 15, color: 'rgba(60,200,255,0.13)', width: 1 },
  land(ctx, path, px, coast) {
    ctx.fillStyle = 'rgba(40,190,255,0.08)'; ctx.fill(path);
    ctx.strokeStyle = 'rgba(90,216,255,0.6)'; ctx.lineWidth = 1 * px; ctx.stroke(coast);
  },
  region(ctx, d, a, px, kind, o = d) {
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(255,79,216,0.22)'; ctx.fill(d);
    ctx.save(); ctx.shadowColor = '#FF4FD8'; ctx.shadowBlur = 12; ctx.strokeStyle = '#FF7BE3'; ctx.lineWidth = 1.6 * px; ctx.stroke(o); ctx.restore();
    ctx.globalAlpha = 1;
  },
  route(ctx, l, p, px, t, current) {
    ctx.save(); ctx.shadowColor = '#00E5FF'; ctx.shadowBlur = 14;
    routeStroke(ctx, l, p, px, current ? '#7FF3FF' : 'rgba(0,229,255,0.7)', current ? 3 : 2.2);
    ctx.restore();
  },
  ring(ctx, [x, y], q, px) {
    ctx.strokeStyle = `rgba(255,79,216,${1 - q})`; ctx.lineWidth = 2 * px;
    for (let k = 0; k < 2; k++) { const r = (6 + 40 * Math.min(1, q + k * 0.2)) * px; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
  },
  pin(ctx, x, y, px, on) {
    ctx.globalAlpha = on; ctx.strokeStyle = '#9AF0FF'; ctx.lineWidth = 1.6 * px;
    ctx.beginPath(); ctx.moveTo(x, y - 9 * px); ctx.lineTo(x + 9 * px, y); ctx.lineTo(x, y + 9 * px); ctx.lineTo(x - 9 * px, y); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#E6FBFF'; ctx.fillRect(x - 2 * px, y - 2 * px, 4 * px, 4 * px); ctx.globalAlpha = 1;
  },
  plane(ctx, a, t) {
    ctx.rotate(a);
    const flick = 0.75 + 0.25 * Math.sin(t * 40);
    const ex = ctx.createLinearGradient(-14, 0, -90, 0);
    ex.addColorStop(0, `rgba(120,245,255,${0.9 * flick})`); ex.addColorStop(0.3, 'rgba(255,79,216,0.5)'); ex.addColorStop(1, 'rgba(255,79,216,0)');
    ctx.fillStyle = ex; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-90 * flick, 0); ctx.lineTo(-12, 4); ctx.fill();
    ctx.save(); ctx.shadowColor = '#00E5FF'; ctx.shadowBlur = 16;
    const jet = new Path2D('M36 0 L-6 -7 L-18 -22 L-22 -22 L-16 -5 L-20 -4 L-20 4 L-16 5 L-22 22 L-18 22 L-6 7 Z');
    ctx.fillStyle = '#DDF8FF'; ctx.fill(jet); ctx.restore();
    ctx.strokeStyle = '#00B8E6'; ctx.lineWidth = 1.2; ctx.stroke(new Path2D('M30 0 L-16 0'));
    ctx.fillStyle = '#FF4FD8'; ctx.fillRect(12, -1.5, 8, 3);
  },
  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(4,14,34,0.72)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(90,216,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.save(); ctx.strokeStyle = '#5BD8FF'; ctx.lineWidth = 3; ctx.shadowColor = '#00E5FF'; ctx.shadowBlur = 10;
    const c = 26;
    ctx.beginPath();
    ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
    ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
    ctx.moveTo(x + w, y + h - c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - c, y + h);
    ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
    ctx.stroke(); ctx.restore();
  },
  tick(ctx, x, y, size, p) {
    ctx.save(); ctx.globalAlpha *= Math.min(1, p * 2); ctx.shadowColor = '#FF4FD8'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#FF4FD8'; ctx.beginPath(); ctx.moveTo(x, y - size * 0.26); ctx.lineTo(x + size * 0.26, y); ctx.lineTo(x, y + size * 0.26); ctx.lineTo(x - size * 0.26, y); ctx.fill();
    ctx.restore();
  },
  textFx(ctx) { ctx.shadowColor = '#00E5FF'; ctx.shadowBlur = 18; },
  overlay(ctx, w, h) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.5, w / 2, h / 2, h * 1.1);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  },
};

export const THEMES = [glass, pixel, retro, hyper];
export const FONT_FAMILIES = ['Inter', 'Silkscreen', 'VT323', 'Limelight', 'Josefin Sans', 'Orbitron', 'Rajdhani'];
