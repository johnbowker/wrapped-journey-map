// Reads a travel-history file into rows of { fromRaw, toRaw, date }.
// Handles any CSV with from/to columns (OpenFlights, Flighty and most flight-log exports use these),
// calendar files (.ics) such as a TripIt feed, and plain text lines like "Auckland to Dubai".
import Papa from 'papaparse';

const clean = (h) => String(h || '').toLowerCase().replace(/[^a-z]/g, '');

const FROM = ['from', 'origin', 'departure', 'departureairport', 'depairport', 'dep', 'fromairport', 'origincode',
  'departureiata', 'fromiata', 'departurecode', 'originairport', 'source', 'fromcode', 'departureairportcode',
  'departureairportiata', 'originiata'];
const TO = ['to', 'destination', 'dest', 'arrival', 'arrivalairport', 'arrairport', 'arr', 'toairport', 'destinationcode',
  'arrivaliata', 'toiata', 'arrivalcode', 'destinationairport', 'tocode', 'arrivalairportcode', 'arrivalairportiata',
  'destinationiata'];
const DATE = ['date', 'departuredate', 'flightdate', 'depdate', 'day', 'scheduleddeparture', 'departuretime',
  'gatedeparturescheduled', 'takeoffscheduled', 'datetime', 'start date', 'localdeparturetime'];
const SKIP = /terminal|gate|time|city|country|lat|lon|timezone|tz|name/;

function pickColumn(headers, exact, hint) {
  const cleaned = headers.map(clean);
  for (const want of exact) { const i = cleaned.indexOf(clean(want)); if (i >= 0) return headers[i]; }
  const i = cleaned.findIndex((h) => hint.test(h) && !SKIP.test(h));
  return i >= 0 ? headers[i] : null;
}

export function parseTravelFile(text, filename = '') {
  const name = filename.toLowerCase();
  if (/BEGIN:VCALENDAR/i.test(text) || name.endsWith('.ics')) return parseIcs(text);
  const parsed = Papa.parse(text.trim(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  const headers = parsed.meta.fields || [];
  const fromCol = pickColumn(headers, FROM, /^(from|origin|depart)/);
  const toCol = pickColumn(headers, TO, /^(to|dest|arriv)/);
  if (fromCol && toCol) {
    const dateCol = pickColumn(headers, DATE, /date/);
    const rows = parsed.data
      .map((r) => ({ fromRaw: (r[fromCol] || '').trim(), toRaw: (r[toCol] || '').trim(), date: parseDate(dateCol ? r[dateCol] : '') }))
      .filter((r) => r.fromRaw || r.toRaw);
    return { format: guessFormat(headers), rows, columns: { from: fromCol, to: toCol, date: dateCol } };
  }
  return parseLines(text);
}

function guessFormat(headers) {
  const h = headers.map(clean).join(',');
  if (h.includes('fromoid') || (h.startsWith('date,from,to') && h.includes('registration'))) return 'OpenFlights export';
  if (h.includes('flighty') || (h.includes('depterminal') && h.includes('arrterminal'))) return 'Flighty export';
  return 'CSV';
}

// A list with no header: "AKL,DXB,2026-03-01" or "Auckland to Dubai" per line.
function parseLines(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const s = line.trim();
    if (!s) continue;
    let m = s.match(/^(.+?)\s+(?:to|→|->|–|—|-)\s+(.+?)(?:[,;]\s*(.+))?$/i);
    if (!m) { const parts = s.split(/[,;\t]/).map((x) => x.trim()); if (parts.length >= 2) m = [s, parts[0], parts[1], parts[2]]; }
    if (m) rows.push({ fromRaw: m[1].trim(), toRaw: m[2].replace(/[.]$/, '').trim(), date: parseDate(m[3]) });
  }
  return { format: rows.length ? 'List' : 'Unrecognised', rows };
}

// Calendar files: one VEVENT per flight. TripIt and airline calendars put the route in the summary
// ("AKL to DXB", "NZ 1 Auckland to Los Angeles", "Flight to Dubai (DXB)") or in the description.
function parseIcs(text) {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const events = unfolded.split(/BEGIN:VEVENT/i).slice(1).map((block) => {
    const get = (k) => { const m = block.match(new RegExp('^' + k + '(?:;[^:\\n]*)?:(.*)$', 'im')); return m ? m[1].replace(/\\n/g, '\n').replace(/\\,/g, ',').trim() : ''; };
    return { summary: get('SUMMARY'), description: get('DESCRIPTION'), location: get('LOCATION'), start: get('DTSTART') };
  });
  const rows = [];
  const seen = new Set();
  for (const e of events) {
    const route = routeFrom(e.summary) || routeFrom(e.description);
    if (!route) continue;
    const date = parseDate(e.start);
    const key = route[0] + route[1] + (date || '');
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ fromRaw: route[0], toRaw: route[1], date });
  }
  return { format: 'Calendar (.ics)', rows };
}

function routeFrom(s) {
  if (!s) return null;
  let m = s.match(/\b([A-Z]{3})\s*(?:to|→|->|–|—|-)\s*([A-Z]{3})\b/);
  if (m) return [m[1], m[2]];
  m = s.match(/\(([A-Z]{3})\)[^()]*?\(([A-Z]{3})\)/);
  if (m) return [m[1], m[2]];
  m = s.match(/(?:flight|✈)[^:]*?(?:from\s+)?([A-Za-z .'-]+?)\s+to\s+([A-Za-z .'-]+?)(?:\s*$|\s*[,(])/i);
  if (m) return [m[1].replace(/^\s*[A-Z0-9]{2}\s*\d+\s*/, '').trim(), m[2].trim()];
  return null;
}

export function parseDate(v) {
  if (!v) return null;
  const s = String(v).trim();
  let m = s.match(/^(\d{4})(\d{2})(\d{2})(?:T|$)/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/); // day first, as most of the world writes it
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(s);
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}
