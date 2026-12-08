<script setup>
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue';
import { drawFrame, W, H } from '../lib/render.js';
import { frameEncoderConfig, encodeFrames, realtimeType, startRealtime } from '../lib/record.js';
import { FONT_FAMILIES } from '../themes/index.js';

const props = defineProps({ journey: Object, theme: Object, options: Object, fileStem: { type: String, default: 'journey-map' } });

const FPS = 30;
const canvas = ref(null);
const t = ref(0);
const playing = ref(true);
const ready = ref(false);
const exporting = ref(false);
const progress = ref(0);
const exportError = ref('');
const encoderConfig = ref(null);
const fallbackType = realtimeType();
let raf = 0, last = 0, rec = null, cancelled = false;

const total = computed(() => props.journey?.TOTAL || 1);
const canExport = computed(() => !!encoderConfig.value || !!fallbackType);
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function drawAt(time) {
  if (!ready.value || !props.journey || !canvas.value) return;
  drawFrame(canvas.value.getContext('2d'), props.journey, props.theme, time, props.options);
}

function loop(now) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
  last = now;
  // While the frame-by-frame export runs, it does the drawing; the loop stays out of its way.
  if (!(exporting.value && !rec)) {
    if (playing.value && props.journey) {
      t.value += dt;
      if (t.value >= total.value) {
        if (rec) finishRealtime();
        else t.value = total.value;
        playing.value = false;
      }
    }
    drawAt(t.value);
  }
  raf = requestAnimationFrame(loop);
}

async function loadFonts() {
  const weights = { Inter: [500, 600, 700], 'Josefin Sans': [600, 700], Orbitron: [500, 800], Rajdhani: [600, 700] };
  await Promise.all(FONT_FAMILIES.flatMap((f) => (weights[f] || [400]).map((w) => document.fonts.load(`${w} 40px "${f}"`))));
  ready.value = true;
}

onMounted(async () => {
  loadFonts();
  raf = requestAnimationFrame(loop);
  encoderConfig.value = await frameEncoderConfig(W, H, FPS);
});
onBeforeUnmount(() => { cancelled = true; cancelAnimationFrame(raf); });
watch(() => props.journey, () => { if (!exporting.value) { t.value = 0; playing.value = true; } });

function togglePlay() {
  if (t.value >= total.value) t.value = 0;
  playing.value = !playing.value;
}
function restart() { t.value = 0; playing.value = true; }

function download(blob, ext) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${props.fileStem}-${props.theme.id}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

async function startExport() {
  exportError.value = '';
  progress.value = 0;
  cancelled = false;
  playing.value = false;
  exporting.value = true;
  try {
    if (encoderConfig.value) {
      const blob = await encodeFrames(canvas.value, {
        duration: total.value, fps: FPS, config: encoderConfig.value,
        drawAt: (time) => { t.value = time; drawAt(time); },
        onProgress: (p) => { progress.value = p; },
        isCancelled: () => cancelled,
      });
      if (blob) download(blob, 'mp4');
      exporting.value = false;
    } else {
      t.value = 0;
      drawAt(0);
      rec = startRealtime(canvas.value, FPS);
      playing.value = true;
    }
  } catch (e) {
    exportError.value = `The export stopped: ${e.message}`;
    exporting.value = false;
  }
}
async function finishRealtime() {
  const r = rec;
  rec = null;
  exporting.value = false;
  download(await r.stop(), r.ext);
}
async function cancelExport() {
  cancelled = true;
  if (rec) { const r = rec; rec = null; await r.stop(); }
  exporting.value = false;
  playing.value = false;
}
</script>

<template>
  <div class="player">
    <div class="screen">
      <canvas ref="canvas" :width="W" :height="H" aria-label="Animated journey map" />
      <div v-if="!ready" class="loading">Loading fonts…</div>
    </div>
    <div class="controls">
      <button class="icon" :disabled="exporting" @click="togglePlay" :aria-label="playing ? 'Pause' : 'Play'">
        <svg v-if="playing" viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
        <svg v-else viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
      </button>
      <button class="icon" :disabled="exporting" @click="restart" aria-label="Restart">
        <svg viewBox="0 0 24 24"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" /></svg>
      </button>
      <input class="scrub" type="range" min="0" :max="total" step="0.01" v-model.number="t" :disabled="exporting" @input="playing = false" aria-label="Position in the animation" />
      <span class="time">{{ fmtTime(t) }} / {{ fmtTime(total) }}</span>
      <button v-if="!exporting" class="primary" :disabled="!ready || !canExport" @click="startExport">Export video</button>
      <button v-else class="danger" @click="cancelExport">Cancel</button>
    </div>
    <div v-if="exporting" class="bar"><span :style="{ width: `${Math.round((rec ? t / total : progress) * 100)}%` }"></span></div>
    <p v-if="exporting && !rec" class="note">Encoding {{ Math.round(progress * 100) }}%. The MP4 downloads when it's done.</p>
    <p v-else-if="exporting" class="note">Recording {{ Math.round((t / total) * 100) }}%. Keep this tab open and in view until it finishes; the video downloads by itself.</p>
    <p v-else-if="exportError" class="note error">{{ exportError }}</p>
    <p v-else-if="!canExport" class="note">This browser can't make video files. Try a recent Chrome, Edge, Firefox or Safari.</p>
    <p v-else-if="encoderConfig" class="note">Exports a 1920×1080 MP4 at 30 fps ({{ fmtTime(total) }}), encoded frame by frame in your browser.</p>
    <p v-else class="note">Exports a 1920×1080 {{ fallbackType.startsWith('video/mp4') ? 'MP4' : 'WebM' }}, recorded in real time ({{ fmtTime(total) }}).</p>
  </div>
</template>

<style scoped>
.player { display: flex; flex-direction: column; gap: 12px; }
.screen { position: relative; border-radius: 14px; overflow: hidden; background: #000; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45); aspect-ratio: 16 / 9; }
canvas { display: block; width: 100%; height: 100%; }
.loading { position: absolute; inset: 0; display: grid; place-items: center; color: #cbd5e1; font: 500 15px Inter, system-ui; }
.controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.scrub { flex: 1; min-width: 160px; accent-color: var(--accent); }
.time { font: 500 13px/1 Inter, system-ui; color: var(--muted); font-variant-numeric: tabular-nums; min-width: 86px; }
.icon { width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel); display: grid; place-items: center; cursor: pointer; }
.icon:disabled { opacity: 0.5; cursor: not-allowed; }
.icon svg { width: 20px; height: 20px; fill: var(--text); }
.bar { height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
.bar span { display: block; height: 100%; background: var(--accent); transition: width 0.2s; }
.note { margin: 0; font: 400 13px/1.45 Inter, system-ui; color: var(--muted); }
.note.error { color: #fca5a5; }
</style>
