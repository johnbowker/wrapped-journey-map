<script setup>
import { ref, computed, shallowRef, watch } from 'vue';
import JourneyPlayer from './components/JourneyPlayer.vue';
import { parseTravelFile } from './lib/parse.js';
import { resolveAirport, airportCount } from './lib/airports.js';
import { buildJourney, kmBetween } from './lib/journey.js';
import { THEMES } from './themes/index.js';

const rows = ref([]);
const format = ref('');
const fileName = ref('');
const dragging = ref(false);
const themeId = ref('glass');
const speed = ref(1);
const showStates = ref(true);
const titleText = ref('');
const showAll = ref(false);
const parseError = ref('');
let nextId = 1;

const theme = computed(() => THEMES.find((x) => x.id === themeId.value));
const matched = computed(() => rows.value.filter((r) => r.from && r.to));
const unmatched = computed(() => rows.value.filter((r) => !r.from || !r.to));
const years = computed(() => [...new Set(rows.value.map((r) => r.date?.slice(0, 4)).filter(Boolean))].sort());
const defaultTitle = computed(() => (years.value.length === 1 ? `My ${years.value[0]} in the air` : 'My journey'));
const tallyLabel = computed(() => (years.value.length === 1 ? `${years.value[0]} in the air` : years.value.length ? `${years.value[0]}–${years.value.at(-1)} in the air` : 'In the air'));

const journey = shallowRef(null);
watch([matched, speed], () => {
  journey.value = matched.value.length ? buildJourney(matched.value.map((r) => ({ from: r.from, to: r.to, date: r.date })), { speed: speed.value }) : null;
}, { deep: true });

const options = computed(() => ({ title: titleText.value || defaultTitle.value, tallyLabel: tallyLabel.value, showStates: showStates.value }));
const fileStem = computed(() => (titleText.value || defaultTitle.value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'journey-map');

function load(text, name) {
  parseError.value = '';
  const res = parseTravelFile(text, name);
  if (!res.rows.length) { parseError.value = `Couldn't find any flights in ${name}. It needs a "from" and "to" column, or calendar events like "AKL to DXB".`; return; }
  let list = res.rows.map((r) => ({ id: nextId++, ...r, from: resolveAirport(r.fromRaw), to: resolveAirport(r.toRaw), fixFrom: '', fixTo: '' }));
  if (list.every((r) => r.date)) list = list.map((r, i) => [r, i]).sort((a, b) => a[0].date.localeCompare(b[0].date) || a[1] - b[1]).map((x) => x[0]);
  rows.value = list;
  format.value = res.format;
  fileName.value = name;
  showAll.value = false;
}

async function onFiles(files) {
  const f = files?.[0];
  if (!f) return;
  load(await f.text(), f.name);
}
async function loadSample() {
  const res = await fetch(import.meta.env.BASE_URL + 'samples/sample-flights.csv');
  load(await res.text(), 'sample-flights.csv');
}
function fix(r, side) {
  const a = resolveAirport(side === 'from' ? r.fixFrom : r.fixTo);
  if (a) r[side] = a;
}
function remove(r) { rows.value = rows.value.filter((x) => x !== r); }
function clearAll() { rows.value = []; format.value = ''; fileName.value = ''; titleText.value = ''; }

const visibleRows = computed(() => (showAll.value ? matched.value : matched.value.slice(0, 8)));
const totalKm = computed(() => matched.value.reduce((s, r) => s + kmBetween(r.from, r.to), 0));
</script>

<template>
  <div class="app">
    <header class="top">
      <div class="brand">
        <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" /><path d="M6 20 Q16 4 26 14" /><circle class="dot" cx="26" cy="14" r="3" /></svg>
        <div>
          <h1>Journey Map</h1>
          <p>Turn your flight history into an animated map.</p>
        </div>
      </div>
      <a class="fork" href="https://github.com/johnbowker/flight-journey-wrapped-map/fork" target="_blank" rel="noopener">
        <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="4" cy="3" r="1.75" /><circle cx="12" cy="3" r="1.75" /><circle cx="8" cy="13" r="1.75" /><path d="M4 4.75v1.5a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-1.5M8 8.25v3" /></svg>
        Fork this project
      </a>
    </header>

    <main class="layout">
      <aside class="side">
        <section class="card">
          <h2>1. Your flights</h2>
          <label class="drop" :class="{ on: dragging }" @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="dragging = false; onFiles($event.dataTransfer.files)">
            <input type="file" accept=".csv,.ics,.txt,text/csv,text/calendar" @change="onFiles($event.target.files)" />
            <strong>{{ fileName || 'Drop a file here, or click to choose' }}</strong>
            <span v-if="format">{{ format }} · {{ rows.length }} {{ rows.length === 1 ? 'flight' : 'flights' }}</span>
            <span v-else>CSV with from and to columns, or a calendar (.ics) export</span>
          </label>
          <div class="row-actions">
            <button class="link" @click="loadSample">Try a sample</button>
            <button v-if="rows.length" class="link" @click="clearAll">Clear</button>
          </div>
          <p v-if="parseError" class="error">{{ parseError }}</p>
          <details class="help">
            <summary>Which files work?</summary>
            <ul>
              <li><b>CSV</b> with a from and to column (codes like AKL or names like Auckland) and an optional date column.</li>
              <li><b>Flight log exports</b> from apps such as Flighty or OpenFlights, which export CSV with From and To columns.</li>
              <li><b>Calendar files (.ics)</b>, such as a TripIt calendar feed, where each flight's title reads like "AKL to DXB".</li>
            </ul>
            <p>Matches against {{ airportCount.toLocaleString() }} airports with scheduled flights. Nothing leaves your browser.</p>
          </details>
        </section>

        <section v-if="rows.length" class="card">
          <h2>2. Check the matches</h2>
          <p class="sum"><b>{{ matched.length }}</b> flights · <b>{{ Math.round(totalKm).toLocaleString('en-NZ') }}</b> km<span v-if="unmatched.length"> · <b class="warn">{{ unmatched.length }}</b> to fix</span></p>
          <div v-for="r in unmatched" :key="r.id" class="fixrow">
            <div class="fixlabel">{{ r.date || 'No date' }}: {{ r.fromRaw || '?' }} → {{ r.toRaw || '?' }}</div>
            <div class="fixinputs">
              <input v-if="!r.from" v-model="r.fixFrom" :placeholder="`From (e.g. AKL)`" @change="fix(r, 'from')" />
              <span v-else class="ok">{{ r.from.iata }}</span>
              <input v-if="!r.to" v-model="r.fixTo" :placeholder="`To (e.g. LHR)`" @change="fix(r, 'to')" />
              <span v-else class="ok">{{ r.to.iata }}</span>
              <button class="x" @click="remove(r)" aria-label="Remove this flight">×</button>
            </div>
          </div>
          <table class="legs">
            <tbody>
              <tr v-for="r in visibleRows" :key="r.id">
                <td class="d">{{ r.date ? r.date.slice(5) : '' }}</td>
                <td><span class="code">{{ r.from.iata }}</span> {{ r.from.label }}</td>
                <td class="arrow">→</td>
                <td><span class="code">{{ r.to.iata }}</span> {{ r.to.label }}</td>
                <td><button class="x" @click="remove(r)" aria-label="Remove this flight">×</button></td>
              </tr>
            </tbody>
          </table>
          <button v-if="matched.length > 8" class="link" @click="showAll = !showAll">{{ showAll ? 'Show fewer' : `Show all ${matched.length}` }}</button>
        </section>

        <section class="card">
          <h2>{{ rows.length ? '3.' : '2.' }} Style</h2>
          <div class="styles">
            <button v-for="th in THEMES" :key="th.id" class="style" :class="[th.id, { active: themeId === th.id }]" @click="themeId = th.id">
              <span class="swatch" aria-hidden="true"></span>
              <span class="name">{{ th.name }}</span>
              <span class="blurb">{{ th.blurb }}</span>
            </button>
          </div>
          <label class="field">Title
            <input v-model="titleText" :placeholder="defaultTitle" maxlength="48" />
          </label>
          <label class="field">Speed <span class="val">{{ speed.toFixed(2).replace(/0$/, '') }}×</span>
            <input type="range" min="0.5" max="2" step="0.25" v-model.number="speed" />
          </label>
          <label class="check"><input type="checkbox" v-model="showStates" /> Light up US states too</label>
        </section>
      </aside>

      <section class="stage">
        <JourneyPlayer v-if="journey" :journey="journey" :theme="theme" :options="options" :file-stem="fileStem" />
        <div v-else class="empty">
          <div>
            <h2>Your map appears here</h2>
            <p>Add a CSV or calendar file of your flights, or try the sample to see each style.</p>
            <button class="primary" @click="loadSample">Try a sample</button>
          </div>
        </div>
      </section>
    </main>
    <footer class="foot">Airport data from <a href="https://ourairports.com/data/" target="_blank" rel="noopener">OurAirports</a> (public domain). Map shapes from Natural Earth via world-atlas and us-atlas.</footer>
  </div>
</template>
