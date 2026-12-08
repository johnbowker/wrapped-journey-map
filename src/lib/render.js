// Draws one frame of the journey at time t. Every style shares this layout; the style decides how each part looks.
import { seg, eo, WW } from './journey.js';

export const W = 1920;
export const H = 1080;

const fmt = (n) => Math.round(n).toLocaleString('en-NZ');
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// The part of a leg flown so far, as a polyline (or several, where it crosses the map's edge).
export function tracePartial(ctx, l, p) {
  const target = p * l.len;
  ctx.beginPath();
  for (let a = 0; a < l.parts.length; a++) {
    const pts = l.parts[a], c = l.cum[a];
    if (c[0] > target) break;
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) {
      if (c[k] <= target) { ctx.lineTo(pts[k][0], pts[k][1]); continue; }
      const s = (target - c[k - 1]) / ((c[k] - c[k - 1]) || 1);
      ctx.lineTo(pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * s, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * s);
      break;
    }
  }
}

function drawWorld(ctx, J, S, t, cam, us, opts) {
  const z = cam.z * us;
  const px = 1 / z; // map units per pixel of the target canvas
  ctx.save();
  ctx.setTransform(z, 0, 0, z, (cam.ax - cam.cx * cam.z) * us, (cam.ay - cam.cy * cam.z) * us);
  // The world wraps: draw a copy either side wherever the view reaches past the map's edge.
  const left = cam.cx - cam.ax / cam.z, right = cam.cx + (W - cam.ax) / cam.z;
  const copies = [];
  for (let k = Math.floor(left / WW); k <= Math.floor(right / WW); k++) copies.push(k);
  const each = (fn) => { for (const k of copies) { ctx.save(); ctx.translate(k * WW, 0); fn(); ctx.restore(); } };
  each(() => {
    S.ocean?.(ctx, J, px, t);
    if (S.graticule) {
      ctx.strokeStyle = S.graticule.color; ctx.lineWidth = S.graticule.width * px;
      ctx.setLineDash(S.graticule.dash ? S.graticule.dash.map((d) => d * px) : []);
      ctx.stroke(J.graticule(S.graticule.step)); ctx.setLineDash([]);
    }
  });
  each(() => { if (S.shallow) { ctx.strokeStyle = S.shallow.color; ctx.lineWidth = S.shallow.width * px; ctx.lineJoin = 'round'; ctx.stroke(J.coastPath); } });
  each(() => S.land(ctx, J.landPath, px, J.coastPath));
  each(() => {
    for (const r of J.regions) {
      if (!r.d || (r.kind === 'state' && !opts.showStates)) continue;
      const a = r.at < 0 ? 1 : eo(seg(t, r.at, r.at + 1));
      if (a > 0) S.region(ctx, r.d, a, px, r.kind, r.o);
    }
  });
  const cur = J.legAt(t);
  each(() => {
    for (const l of J.legs) {
      const p = opts.full ? 1 : J.prog(l, t);
      if (p > 0) S.route(ctx, l, p, px, t, cur === l.i && !opts.full);
    }
    for (const l of J.legs) {
      const q = seg(t, l.t1, l.t1 + 1.1);
      if (!opts.full && q > 0 && q < 1) S.ring?.(ctx, l.parts.at(-1).at(-1), q, px);
    }
    for (const pin of J.pins) {
      const on = pin.at < 0 ? 1 : eo(seg(t, pin.at - 0.1, pin.at + 0.3));
      if (on > 0) S.pin(ctx, pin.p[0], pin.p[1], px, on);
    }
  });
  if (!opts.noPlane) {
    const fade = 1 - seg(t, J.END + 0.2, J.END + 0.9);
    if (fade > 0) {
      const pl = J.planeAt(t);
      each(() => {
        ctx.save(); ctx.globalAlpha = fade; ctx.translate(pl.x, pl.y); ctx.scale(px, px);
        S.plane(ctx, pl.a, t, us);
        ctx.restore();
      });
    }
  }
  ctx.restore();
}

function fitFont(ctx, text, font, size, maxW) {
  let s = size;
  ctx.font = font(s);
  while (ctx.measureText(text).width > maxW && s > 18) { s -= 2; ctx.font = font(s); }
  return s;
}

function drawUI(ctx, J, S, t, opts) {
  const F = S.fonts;
  // Title card
  const ti = 1 - eo(seg(t, J.titleDur - 0.7, J.titleDur));
  if (ti > 0) {
    const title = opts.title || 'My year in the air';
    const sub = `${J.legs.length} flights · ${J.countryCount} ${J.countryCount === 1 ? 'country' : 'countries'}`;
    ctx.save(); ctx.globalAlpha = ti;
    ctx.font = F.title(96);
    const tw = Math.min(1200, Math.max(ctx.measureText(title).width, 700) + 140);
    const x = (W - tw) / 2 - 120, y = 230 + (1 - eo(seg(t, -0.4, 0.5))) * 20;
    S.panel(ctx, x, y, tw, 250, t, 'title');
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = S.color.muted; ctx.font = F.kicker(28); ctx.fillText(S.kicker('A journey map'), x + tw / 2, y + 68);
    const ts = fitFont(ctx, title, F.title, 96, tw - 80);
    ctx.fillStyle = S.color.ink; ctx.font = F.title(ts); S.textFx?.(ctx, 'title'); ctx.fillText(title, x + tw / 2, y + 160);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = S.color.muted; ctx.font = F.body(38); ctx.fillText(sub, x + tw / 2, y + 215);
    ctx.restore();
  }

  // Countries list
  const list = J.visitedList();
  const lc = eo(seg(t, 0.4, 1.2));
  if (lc > 0) {
    const rowsN = list.length + (opts.showStates && list.some((c) => c.states.length) ? 1 : 0);
    const size = Math.max(22, Math.min(36, Math.floor(820 / Math.max(1, rowsN) / 1.45)));
    const lh = Math.round(size * 1.45);
    const pw = 430, px = W - 60 - pw, py = 60;
    ctx.save(); ctx.globalAlpha = lc;
    let ph = 92;
    for (const c of list) { ph += lh; if (opts.showStates && c.states.length) ph += stateLines(ctx, F, c.states, size, pw - 90).length * Math.round(size * 0.95); }
    S.panel(ctx, px + (1 - lc) * 30, py, pw, Math.min(H - 120, ph + 18), t, 'list');
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = S.color.muted; ctx.font = F.kicker(24); ctx.fillText(S.kicker('Countries visited'), px + 32, py + 48);
    let y = py + 92 + lh / 2;
    for (const c of list) {
      const a = c.at < 0 ? 1 : eo(seg(t, c.at + 0.15, c.at + 0.85));
      if (a > 0) {
        ctx.save(); ctx.globalAlpha = lc * a; ctx.translate((1 - a) * 24, 0);
        S.tick(ctx, px + 46, y, size, c.at < 0 ? 1 : seg(t, c.at + 0.35, c.at + 0.9));
        ctx.fillStyle = S.color.ink; ctx.font = F.body(fitFont(ctx, c.name, F.body, size, pw - 104)); ctx.fillText(c.name, px + 78, y);
        ctx.restore();
      }
      y += lh;
      if (opts.showStates && c.states.length) {
        const lines = stateLines(ctx, F, c.states, size, pw - 90);
        for (const line of lines) {
          let x = px + 78;
          for (const s of line) {
            const sa = s.at < 0 ? 1 : eo(seg(t, s.at + 0.15, s.at + 0.85));
            if (sa > 0) { ctx.globalAlpha = lc * sa; ctx.fillStyle = S.color.accent2 || S.color.muted; ctx.font = F.body(Math.round(size * 0.72)); ctx.fillText(s.name, x, y - lh * 0.2); }
            ctx.font = F.body(Math.round(size * 0.72)); x += ctx.measureText(s.name).width + 16;
          }
          y += Math.round(size * 0.95);
        }
        ctx.globalAlpha = lc;
      }
    }
    ctx.restore();
  }

  // The leg card and odometer
  const cardIn = eo(seg(t, J.titleDur - 0.4, J.titleDur + 0.3)) * (1 - seg(t, J.END + 0.6, J.END + 1.2));
  if (cardIn > 0) {
    const cx = 70, cw = 820, ch = 210, cy = H - 70 - ch;
    ctx.save(); ctx.globalAlpha = cardIn;
    S.panel(ctx, cx, cy + (1 - cardIn) * 20, cw, ch, t, 'leg');
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    J.legs.forEach((l, i) => {
      const a0 = l.t0 - 0.35, b0 = i < J.legs.length - 1 ? J.legs[i + 1].t0 - 0.35 : J.END + 2;
      const a = eo(seg(t, a0, a0 + 0.35)) * (1 - seg(t, b0 - 0.2, b0));
      if (a <= 0) return;
      ctx.save(); ctx.globalAlpha = cardIn * a; ctx.translate((1 - a) * 22, 0);
      ctx.fillStyle = S.color.muted; ctx.font = F.kicker(24);
      ctx.fillText(S.kicker(`Flight ${i + 1} of ${J.legs.length}${l.date ? ' · ' + fmtDate(l.date) : ''}`), cx + 36, cy + 52);
      const label = `${l.from.label} → ${l.to.label}`;
      const s = fitFont(ctx, label, F.leg, 64, cw - 72);
      ctx.fillStyle = S.color.ink; ctx.font = F.leg(s); ctx.fillText(label, cx + 36, cy + 124);
      ctx.restore();
    });
    ctx.fillStyle = S.color.accent; ctx.font = F.number(38);
    ctx.fillText(`${fmt(Math.round(J.kmAt(t) / 10) * 10)} km flown`, cx + 36, cy + 182);
    ctx.restore();
  }

  // The tally
  const ta = eo(seg(t, J.END + 0.9, J.END + 1.6));
  if (ta > 0) {
    const cx = 70, cw = 900, ch = 290, cy = H - 70 - ch;
    ctx.save(); ctx.globalAlpha = ta;
    S.panel(ctx, cx, cy + (1 - ta) * 20, cw, ch, t, 'tally');
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = S.color.muted; ctx.font = F.kicker(26); ctx.fillText(S.kicker(opts.tallyLabel || 'In the air'), cx + 40, cy + 62);
    const count = Math.round(J.TOTAL_KM * (0.5 + 0.5 * eo(seg(t, J.END + 0.9, J.END + 2.4))) / 10) * 10;
    ctx.fillStyle = S.color.ink; ctx.font = F.title(120); S.textFx?.(ctx, 'tally'); ctx.fillText(`${fmt(count)} km`, cx + 38, cy + 180);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = S.color.muted; ctx.font = F.body(36);
    ctx.fillText(`${J.legs.length} flights · ${J.countryCount} countries · ${J.laps.toFixed(1)}× around the Earth`, cx + 40, cy + 246);
    ctx.restore();
  }
}

function stateLines(ctx, F, states, size, maxW) {
  ctx.font = F.body(Math.round(size * 0.72));
  const lines = [[]];
  let w = 0;
  for (const s of states) {
    const sw = ctx.measureText(s.name).width + 16;
    if (w + sw > maxW && lines.at(-1).length) { lines.push([]); w = 0; }
    lines.at(-1).push(s); w += sw;
  }
  return lines;
}

let buffer = null;
export function drawFrame(ctx, J, S, t, opts = {}) {
  const cam = J.camAt(t);
  const o = { showStates: opts.showStates !== false, full: t > J.END + 0.6, noPlane: false, ...opts };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (S.pixel) {
    const s = S.pixel.scale, bw = W / s, bh = H / s;
    if (!buffer || buffer.width !== bw) { buffer = document.createElement('canvas'); buffer.width = bw; buffer.height = bh; }
    const b = buffer.getContext('2d', { willReadFrequently: true });
    b.setTransform(1, 0, 0, 1, 0, 0);
    S.background(b, bw, bh, t);
    drawWorld(b, J, S, t, cam, 1 / s, o);
    S.pixel.quantize?.(b, bw, bh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buffer, 0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
  } else {
    S.background(ctx, W, H, t);
    drawWorld(ctx, J, S, t, cam, 1, o);
  }
  S.overlay?.(ctx, W, H, t);
  drawUI(ctx, J, S, t, o);
  S.finish?.(ctx, W, H, t);
}
