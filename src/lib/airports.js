// Airport lookup: IATA and ICAO codes, city names, common nicknames, US states and countries.
import data from '../data/airports.json';
import countries from '../data/countries.json';

export const US_STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  PR: 'Puerto Rico',
};

// Names people use that don't match an airport's city field, mapped to the airport they usually mean.
const ALIASES = {
  bali: 'DPS', 'san fran': 'SFO', sf: 'SFO', nyc: 'JFK', 'new york': 'JFK', 'new york city': 'JFK', la: 'LAX',
  london: 'LHR', paris: 'CDG', tokyo: 'HND', osaka: 'KIX', seoul: 'ICN', beijing: 'PEK', shanghai: 'PVG',
  washington: 'IAD', 'washington dc': 'DCA', dc: 'DCA', chicago: 'ORD', hawaii: 'HNL', moscow: 'SVO', rome: 'FCO',
  milan: 'MXP', 'rio': 'GIG', 'rio de janeiro': 'GIG', 'sao paulo': 'GRU', 'buenos aires': 'EZE', toronto: 'YYZ',
  montreal: 'YUL', stockholm: 'ARN', oslo: 'OSL', jakarta: 'CGK', bangkok: 'BKK', delhi: 'DEL', 'new delhi': 'DEL',
  mumbai: 'BOM', istanbul: 'IST', houston: 'IAH', dallas: 'DFW', vegas: 'LAS', 'las vegas': 'LAS', philly: 'PHL',
  fiji: 'NAN', 'gold coast': 'OOL', 'kuala lumpur': 'KUL', 'ho chi minh city': 'SGN', saigon: 'SGN', manila: 'MNL',
  edinburgh: 'EDI', glasgow: 'GLA', manchester: 'MAN', berlin: 'BER', frankfurt: 'FRA', munich: 'MUC',
  'mexico city': 'MEX', 'cape town': 'CPT', johannesburg: 'JNB', nairobi: 'NBO', cairo: 'CAI', doha: 'DOH',
  'abu dhabi': 'AUH', 'hong kong': 'HKG', singapore: 'SIN', taipei: 'TPE', orlando: 'MCO', miami: 'MIA',
  boston: 'BOS', seattle: 'SEA', denver: 'DEN', atlanta: 'ATL', detroit: 'DTW', minneapolis: 'MSP',
  'san diego': 'SAN', 'salt lake city': 'SLC', vancouver: 'YVR', calgary: 'YYC', sydney: 'SYD', perth: 'PER',
  brisbane: 'BNE', adelaide: 'ADL', melbourne: 'MEL', amman: 'AMM', barcelona: 'BCN', birmingham: 'BHX',
  colombo: 'CMB', dakar: 'DSS', tehran: 'IKA', portland: 'PDX', santiago: 'SCL', tenerife: 'TFS', valencia: 'VLC', queenstown: 'ZQN', christchurch: 'CHC', wellington: 'WLG', auckland: 'AKL',
};

// Display names for airports whose city field reads oddly on screen.
const CITY_FIX = { DPS: 'Bali', EDI: 'Edinburgh', PVD: 'Providence', NRT: 'Tokyo', HND: 'Tokyo', KIX: 'Osaka',
  ICN: 'Seoul', CGK: 'Jakarta', IAD: 'Washington', DCA: 'Washington', EWR: 'Newark', GIG: 'Rio de Janeiro',
  GRU: 'São Paulo', EZE: 'Buenos Aires', MXP: 'Milan', FCO: 'Rome', CDG: 'Paris', ORY: 'Paris', SVO: 'Moscow',
  LGW: 'London', STN: 'London', LTN: 'London', LCY: 'London', NAN: 'Nadi', OOL: 'Gold Coast', ZQN: 'Queenstown' };

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

const byIata = new Map();
const byIcao = new Map();
const byCity = new Map();
const byRegion = new Map();
const byCountry = new Map();
const better = (map, key, a) => { const b = map.get(key); if (!b || a.size > b.size) map.set(key, a); };

for (const r of data.rows) {
  const a = { iata: r[0], icao: r[1], name: r[2], city: r[3], country: r[4], region: r[5], lat: r[6], lon: r[7], size: r[8] };
  a.label = CITY_FIX[a.iata] || cleanCity(a.city) || a.name;
  a.countryName = countries[a.country]?.name || a.country;
  a.state = a.country === 'US' ? a.region.slice(3) : null;
  byIata.set(a.iata, a);
  if (a.icao) byIcao.set(a.icao, a);
  for (const part of a.city.split(/[/,]/)) if (part.trim()) better(byCity, norm(part), a);
  better(byRegion, a.region, a);
  better(byCountry, a.country, a);
}
const stateByName = new Map(Object.entries(US_STATES).map(([k, v]) => [norm(v), 'US-' + k]));
const countryByName = new Map(Object.entries(countries).map(([k, v]) => [norm(v.name), k]));

function cleanCity(c) {
  if (!c) return '';
  let s = c.split('/')[0].replace(/\s*\(.*?\)\s*/g, ' ');
  if (s.includes(',')) s = s.split(',').pop();
  return s.trim();
}

// Turns whatever a person or an app wrote ("AKL", "Auckland (AKL)", "NZAA", "San Fran") into an airport, or null.
export function resolveAirport(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const paren = s.match(/\(([A-Za-z]{3,4})\)/);
  if (paren) { const a = code(paren[1]); if (a) return a; }
  if (/^[A-Za-z]{3,4}$/.test(s)) { const a = code(s); if (a) return a; }
  const lead = s.match(/^([A-Z]{3})\b/);
  if (lead && byIata.has(lead[1])) return byIata.get(lead[1]);
  const n = norm(s);
  if (ALIASES[n]) return withLabel(byIata.get(ALIASES[n]), s);
  if (byCity.has(n)) return withLabel(byCity.get(n), s);
  if (stateByName.has(n)) return withLabel(byRegion.get(stateByName.get(n)), s);
  if (countryByName.has(n)) return withLabel(byCountry.get(countryByName.get(n)), s);
  // "Auckland, New Zealand" or "Dubai Intl": try the first word group.
  const first = norm(s.split(/[,(-]/)[0]);
  if (first && first !== n) {
    const a = resolveAirport(first);
    return a ? withLabel(a, s.split(/[,(-]/)[0].trim()) : null;
  }
  return null;
}

function code(c) {
  const u = c.toUpperCase();
  return u.length === 3 ? byIata.get(u) || null : byIcao.get(u) || null;
}

// Keeps the person's own place name ("Bali", "Rhode Island") as the label shown on screen.
function withLabel(a, raw) {
  if (!a) return null;
  const label = raw.trim().replace(/\s+/g, ' ');
  return { ...a, label: label.length > 2 && !/^[A-Z]{3,4}$/.test(label) ? titleCase(label) : a.label };
}
const titleCase = (s) => (s === s.toLowerCase() || s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : s);

export const airportCount = byIata.size;
export const airportSource = data.source;
export { countries };
