// Builds src/data/airports.json and src/data/countries.json.
// Airports come from OurAirports (public domain): https://ourairports.com/data/
// Usage: node scripts/build-data.mjs [path/to/airports.csv]   (downloads the CSV when no path is given)
import fs from 'node:fs';
import Papa from 'papaparse';
import countries from 'i18n-iso-countries';
import en from 'i18n-iso-countries/langs/en.json' with { type: 'json' };

countries.registerLocale(en);
const SRC = 'https://davidmegginson.github.io/ourairports-data/airports.csv';
const file = process.argv[2];
const text = file ? fs.readFileSync(file, 'utf8') : await (await fetch(SRC)).text();
const rows = Papa.parse(text, { header: true, skipEmptyLines: true }).data;

const SIZE = { large_airport: 3, medium_airport: 2, small_airport: 1 };
const out = [];
for (const r of rows) {
  const iata = (r.iata_code || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(iata) || !SIZE[r.type]) continue;
  if (r.scheduled_service !== 'yes' && r.type !== 'large_airport') continue;
  const icao = (r.icao_code || r.gps_code || '').trim().toUpperCase();
  out.push([iata, /^[A-Z]{4}$/.test(icao) ? icao : '', r.name, r.municipality || '', r.iso_country, r.iso_region,
    +(+r.latitude_deg).toFixed(4), +(+r.longitude_deg).toFixed(4), SIZE[r.type]]);
}
// One row per IATA code: keep the larger airport if a code repeats.
const best = new Map();
for (const a of out) { const b = best.get(a[0]); if (!b || a[8] > b[8]) best.set(a[0], a); }
const airports = [...best.values()].sort((a, b) => a[0].localeCompare(b[0]));
fs.writeFileSync('src/data/airports.json', JSON.stringify({
  fields: ['iata', 'icao', 'name', 'city', 'country', 'region', 'lat', 'lon', 'size'],
  source: 'OurAirports (public domain), ' + new Date().toISOString().slice(0, 10),
  rows: airports,
}));

// Country names and ISO numeric codes (world-atlas shapes are keyed by ISO 3166 numeric).
const SHORT = { US: 'United States', GB: 'United Kingdom', RU: 'Russia', KR: 'South Korea', KP: 'North Korea', IR: 'Iran',
  VN: 'Vietnam', LA: 'Laos', SY: 'Syria', TZ: 'Tanzania', BO: 'Bolivia', VE: 'Venezuela', MD: 'Moldova', TW: 'Taiwan',
  CZ: 'Czechia', BN: 'Brunei', FM: 'Micronesia', PS: 'Palestine', CD: 'DR Congo', CG: 'Congo', MK: 'North Macedonia',
  AE: 'United Arab Emirates', VA: 'Vatican City', CI: "Côte d'Ivoire", XK: 'Kosovo' };
const list = {};
for (const iso2 of new Set(airports.map((a) => a[4]))) {
  list[iso2] = { name: SHORT[iso2] || countries.getName(iso2, 'en') || iso2, num: countries.alpha2ToNumeric(iso2) || null };
}
fs.writeFileSync('src/data/countries.json', JSON.stringify(list));
console.log('airports', airports.length, 'countries', Object.keys(list).length, 'bytes', fs.statSync('src/data/airports.json').size);
