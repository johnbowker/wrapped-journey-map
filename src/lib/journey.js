// Turns a list of flights into a timeline: where the map cuts, each route's great-circle line,
// when each leg flies, which countries and US states light up, and where the camera looks.
import { geoEquirectangular, geoPath, geoInterpolate, geoDistance } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import land50 from 'world-atlas/land-50m.json';
import countries50 from 'world-atlas/countries-50m.json';
import states10 from 'us-atlas/states-10m.json';
import { countries, US_STATES } from './airports.js';

export const WW = 3600; // the world, in map units: 10 per degree
export const WH = 1800;
export const EARTH_KM = 40075;
const R_KM = 6371;

export const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const soft = (x) => x * x * x * (x * (x * 6 - 15) + 10);
export const eo = (x) => 1 - (1 - x) * (1 - x);
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

export const kmBetween = (a, b) => Math.round(geoDistance([a.lon, a.lat], [b.lon, b.lat]) * R_KM);

// Picks the meridian to cut the map at: the one fewest routes cross, as far from every airport as it can be.
function chooseCut(legs) {
  const paths = legs.map((l) => { const f = geoInterpolate([l.from.lon, l.from.lat], [l.to.lon, l.to.lat]); return Array.from({ length: 41 }, (_, i) => f(i / 40)[0]); });
  const lons = legs.flatMap((l) => [l.from.lon, l.to.lon]);
  let best = null;
  for (let c = -180; c < 180; c += 2.5) {
    let cross = 0;
    for (const p of paths) for (let i = 1; i < p.length; i++) {
      const a = wrap(p[i - 1] - c), b = wrap(p[i] - c);
      if (Math.sign(a) !== Math.sign(b) && Math.abs(a - b) < 90) cross++;
    }
    const margin = Math.min(...lons.map((x) => Math.abs(wrap(x - c))));
    const score = cross * 1e4 - margin;
    if (!best || score < best.score) best = { c, score };
  }
  return wrap(best.c + 180); // the centre of the map
}

let shapeCache = null;
function topo() {
  if (shapeCache) return shapeCache;
  const num2iso = {};
  for (const [iso, v] of Object.entries(countries)) if (v.num) num2iso[v.num] = iso;
  const nameToPostal = Object.fromEntries(Object.entries(US_STATES).map(([k, v]) => [v, k]));
  shapeCache = {
    land: feature(land50, land50.objects.land),
    landLines: mesh(land50, land50.objects.land),
    // Outlines come from each shape's own boundary arcs, so the map's cut edge is never outlined.
    countries: countries50.objects.countries.geometries.map((g) => ({ iso: num2iso[g.id], f: feature(countries50, g), line: mesh(countries50, g) })).filter((x) => x.iso),
    states: states10.objects.states.geometries.map((g) => ({ postal: nameToPostal[g.properties.name], f: feature(states10, g), line: mesh(states10, g) })).filter((x) => x.postal),
  };
  return shapeCache;
}

export function buildJourney(legsIn, opts = {}) {
  const legsSrc = legsIn.filter((l) => l.from && l.to && l.from.iata !== l.to.iata);
  if (!legsSrc.length) return null;
  const speed = opts.speed || 1;
  const center = chooseCut(legsSrc);
  const proj = geoEquirectangular().rotate([-center, 0]).scale(WW / (2 * Math.PI)).translate([WW / 2, WH / 2]).precision(0.3);
  const path = geoPath(proj).digits(1);
  const xy = (a) => proj([a.lon, a.lat]);
  const T = topo();

  // Each leg: a great-circle line, split where it crosses the cut, and its length on screen.
  const titleDur = 3.4;
  let natural = 0;
  const legs = legsSrc.map((l, i) => {
    const km = kmBetween(l.from, l.to);
    const f = geoInterpolate([l.from.lon, l.from.lat], [l.to.lon, l.to.lat]);
    const n = Math.max(12, Math.round(km / 120));
    const pts = Array.from({ length: n + 1 }, (_, k) => proj(f(k / n)));
    const parts = [[pts[0]]];
    for (let k = 1; k < pts.length; k++) {
      if (Math.abs(pts[k][0] - pts[k - 1][0]) > WW / 2) parts.push([]);
      parts[parts.length - 1].push(pts[k]);
    }
    let len = 0;
    const cum = parts.map((p) => p.map((q, k) => (k ? (len += Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1])) : len)));
    const dur = 1.0 + 0.1 * Math.sqrt(km / 100);
    natural += dur + 0.45;
    return { i, from: l.from, to: l.to, date: l.date, km, parts, cum, len, dur };
  });

  // Long histories play faster so the film stays watchable (under about two and a half minutes at 1x).
  const squeeze = Math.min(1, 150 / natural) / speed;
  let clock = titleDur, run = 0;
  for (const l of legs) { l.dur *= squeeze; l.t0 = clock; l.t1 = clock + l.dur; l.before = run; clock = l.t1 + 0.45 * squeeze; run += l.km; }
  const END = legs[legs.length - 1].t1;
  const TOTAL_KM = run;
  const TOTAL = END + 6;

  // Trips start and end at home, the first flight's origin.
  const home = legs[0].from;
  const isHome = (a) => a.iata === home.iata || (a.label === home.label && a.country === home.country);
  const trips = [];
  let cur = [];
  for (const l of legs) { cur.push(l); if (isHome(l.to)) { trips.push(cur); cur = []; } }
  if (cur.length) trips.push(cur);

  // When each country and US state is first reached.
  const litCountry = new Map([[home.country, -1]]);
  const litState = new Map(home.state ? [[home.state, -1]] : []);
  const cityAt = new Map([[home.iata, -1]]);
  for (const l of legs) {
    if (!litCountry.has(l.from.country)) litCountry.set(l.from.country, l.t0);
    if (l.from.state && !litState.has(l.from.state)) litState.set(l.from.state, l.t0);
    if (!litCountry.has(l.to.country)) litCountry.set(l.to.country, l.t1);
    if (l.to.state && !litState.has(l.to.state)) litState.set(l.to.state, l.t1);
    if (!cityAt.has(l.from.iata)) cityAt.set(l.from.iata, l.t0);
    if (!cityAt.has(l.to.iata)) cityAt.set(l.to.iata, l.t1);
  }
  const airports = new Map(legs.flatMap((l) => [[l.from.iata, l.from], [l.to.iata, l.to]]));
  const pins = [...cityAt].map(([iata, at]) => { const a = airports.get(iata); return { a, at, p: xy(a) }; });

  // Shapes, as Path2D in map units.
  const regions = [];
  for (const [iso, at] of litCountry) {
    const c = T.countries.find((x) => x.iso === iso);
    regions.push({ kind: 'country', key: iso, at, name: countries[iso]?.name || iso, d: c ? new Path2D(path(c.f)) : null, o: c ? new Path2D(path(c.line)) : null });
  }
  for (const [postal, at] of litState) {
    const s = T.states.find((x) => x.postal === postal);
    regions.push({ kind: 'state', key: postal, at, name: US_STATES[postal] || postal, d: s ? new Path2D(path(s.f)) : null, o: s ? new Path2D(path(s.line)) : null });
  }
  const landPath = new Path2D(path(T.land));
  const coastPath = new Path2D(path(T.landLines));
  const sphere = new Path2D(path({ type: 'Sphere' }));
  const graticule = (step) => {
    let s = '';
    for (let x = 0; x <= WW + 0.1; x += step * 10) s += `M${x} 0V${WH}`;
    for (let y = 0; y <= WH + 0.1; y += step * 10) s += `M0 ${y}H${WW}`;
    return new Path2D(s);
  };

  // Camera: the whole world at the start and end, each trip framed while it flies.
  const VIEW = { ax: 720, ay: 540, w: 1300, h: 760 };
  const WORLD = { cx: WW / 2, cy: 800, z: Math.min(1360 / WW, 920 / 1400), ax: VIEW.ax, ay: 540 };
  const fit = (pts) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const pad = Math.max(60, 0.16 * Math.max(x1 - x0, y1 - y0));
    const z = Math.min(3.4, VIEW.w / (x1 - x0 + 2 * pad), VIEW.h / (y1 - y0 + 2 * pad));
    return z < WORLD.z * 1.2 ? WORLD : { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, z, ax: VIEW.ax, ay: 500 };
  };
  // A trip that crosses the map's edge is framed as one piece: its points are unwrapped so the line runs on.
  const unwrapTrip = (tr) => {
    const out = [];
    let shift = 0, lastX = null;
    for (const l of tr) for (const part of l.parts) {
      if (lastX !== null) shift += Math.round((lastX - (part[0][0] + shift)) / WW) * WW;
      for (const q of part) out.push([q[0] + shift, q[1]]);
      lastX = part.at(-1)[0] + shift;
    }
    return out;
  };
  const tripFrames = trips.map((tr) => ({ t0: tr[0].t0, f: fit(unwrapTrip(tr)) }));
  const mix = (a, b, p) => ({ cx: a.cx + (b.cx - a.cx) * p, cy: a.cy + (b.cy - a.cy) * p, z: Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * p), ax: a.ax + (b.ax - a.ax) * p, ay: a.ay + (b.ay - a.ay) * p });
  const camAt = (t) => {
    let f = WORLD;
    for (const tr of tripFrames) { const p = soft(seg(t, tr.t0 - 1.1, tr.t0 + 1.5)); if (p > 0) f = mix(f, tr.f, p); }
    const p = soft(seg(t, END + 0.2, END + 2.4));
    return p > 0 ? mix(f, WORLD, p) : f;
  };

  const prog = (l, t) => (1 - Math.cos(Math.PI * seg(t, l.t0, l.t1))) / 2;
  const along = (l, p) => {
    const target = p * l.len;
    for (let a = 0; a < l.parts.length; a++) {
      const pts = l.parts[a], c = l.cum[a];
      if (target > c[c.length - 1] && a < l.parts.length - 1) continue;
      let k = 1;
      while (k < pts.length - 1 && c[k] < target) k++;
      if (pts.length < 2) return [pts[0][0], pts[0][1], 0];
      const s = Math.min(1, Math.max(0, (target - c[k - 1]) / ((c[k] - c[k - 1]) || 1)));
      const A = pts[k - 1], B = pts[k];
      return [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, Math.atan2(B[1] - A[1], B[0] - A[0])];
    }
    const last = l.parts[l.parts.length - 1];
    return [last[last.length - 1][0], last[last.length - 1][1], 0];
  };
  const legAt = (t) => { let c = -1; legs.forEach((l, i) => { if (t >= l.t0 - 0.25) c = i; }); return c; };
  const kmAt = (t) => legs.reduce((s, l) => s + l.km * prog(l, t), 0);
  const planeAt = (t) => {
    const i = legAt(t);
    if (i < 0) { const p = along(legs[0], 0.001); return { x: p[0], y: p[1], a: p[2], leg: null }; }
    const l = legs[i];
    const p = along(l, Math.min(0.9995, Math.max(0.0005, prog(l, t))));
    return { x: p[0], y: p[1], a: p[2], leg: l };
  };

  const countryCount = litCountry.size;
  return {
    legs, trips, END, TOTAL, TOTAL_KM, titleDur, home, pins, regions, landPath, coastPath, sphere, graticule, camAt, prog, along, legAt, kmAt, planeAt,
    countryCount, laps: TOTAL_KM / EARTH_KM, WORLD, VIEW,
    // The countries list, in the order they were reached, with US states under the United States.
    visitedList: () => {
      const states = regions.filter((r) => r.kind === 'state').sort((a, b) => a.at - b.at);
      return regions.filter((r) => r.kind === 'country').sort((a, b) => a.at - b.at).map((r) => ({ ...r, states: r.key === 'US' ? states : [] }));
    },
  };
}
