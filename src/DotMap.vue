<script setup lang="ts">
// World map drawn as a dot matrix, with selectable points, glowing routes and a detail card. Edit `places` and `routes`.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { createWorldMap, type Route } from './worldMap'

const props = withDefaults(defineProps<{ paused: boolean; theme?: 'dark' | 'light' }>(), { theme: 'dark' })
const directions = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
const coverage = { note: 'Coverage', lines: ['Customers and partners in this region'], action: 'View region', href: '#' }

// Offices carry a standing ring and a name; other points are regions. Replace the sample data with your own.
const places = [
  { id: 'houston', name: 'Houston', at: [-95.4, 29.8], note: 'Headquarters', office: true, lines: ['Houston, TX'], action: 'Get directions', href: directions('Houston, TX') },
  { id: 'newYork', name: 'New York', at: [-74, 40.7], note: 'Office', office: true, lines: ['New York, NY'], action: 'Get directions', href: directions('New York, NY') },
  { id: 'mexico', name: 'Mexico', at: [-99.1, 19.4], ...coverage },
  { id: 'southAmerica', name: 'South America', at: [-43, -23], ...coverage },
  { id: 'europe', name: 'Europe', at: [4.5, 52], ...coverage },
  { id: 'japan', name: 'Japan', at: [139.7, 35.7], ...coverage },
  { id: 'asia', name: 'Southeast Asia', at: [106.8, -6.2], ...coverage },
  { id: 'australia', name: 'Australia', at: [149, -33], ...coverage },
]
const route = (from: string, to: string, offset: number, bend = -1): Route => ({ from, to, offset, bend, duration: 5.6, gap: 10 })
const routes = [
  route('europe', 'asia', 0), route('houston', 'europe', 2.5), route('newYork', 'europe', 8, 1), route('houston', 'mexico', 5, 1),
  route('houston', 'southAmerica', 10, 1), route('japan', 'asia', 7, 1), route('australia', 'asia', 12, 1), route('houston', 'japan', 13.5),
]

const stage = ref<HTMLElement | null>(null)
const dots = ref('')
const layers = ref<{ d: string; o: number }[]>([])
const shown = ref(false)
let seen: IntersectionObserver | undefined

// Land as evenly staggered dots: a dot exists where its centre falls on land, so coasts stay crisp.
// Size and opacity vary a little from dot to dot and the coast is brighter, which gives the field depth.
const hash = (x: number, y: number) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v) }
const TIERS = [0.42, 0.62, 0.82, 1]
function dotMatrix(land: string) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1000, height: 600 })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fill(new Path2D(land))
  const alpha = ctx.getImageData(0, 0, 1000, 600).data
  const onLand = (x: number, y: number) => x >= 0 && y >= 0 && x < 1000 && y < 600 && alpha[(Math.round(y) * 1000 + Math.round(x)) * 4 + 3] > 120
  const wide = window.innerWidth > 640
  const step = wide ? 5.4 : 6.6, row = step * 0.866, base = wide ? 1.2 : 2
  const tiers = TIERS.map(() => '')
  let all = ''
  for (let y = row, i = 0; y < 600; y += row, i++) {
    for (let x = i % 2 ? step : step / 2; x < 1000; x += step) {
      if (!onLand(x, y)) continue
      const n = hash(x, y)
      const coast = !onLand(x + step, y) || !onLand(x - step, y) || !onLand(x, y + step) || !onLand(x, y - step)
      const r = base * (0.8 + 0.45 * hash(y, x + 3.7)) * (coast ? 1.15 : 1)
      const tier = Math.min(3, Math.floor(Math.pow(n, 0.8) * 4) + (coast ? 1 : 0))
      const d = `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(r * 2).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-r * 2).toFixed(2)} 0`
      tiers[tier] += d
      all += d
    }
  }
  return { all, layers: tiers.map((d, k) => ({ d, o: TIERS[k] })) }
}
const selected = ref('houston')
const cardFlash = ref(false)
let cardFlashTimer: ReturnType<typeof setTimeout> | undefined
// routes light up only once the visitor picks a point, so the resting map stays quiet
const touched = ref(false)
const positions = ref<Record<string, [number, number]>>({})
const current = computed(() => places.find((p) => p.id === selected.value)!)
const spot = (id: string) => ({ left: `${positions.value[id]?.[0] ?? 0}%`, top: `${positions.value[id]?.[1] ?? 0}%` })
const external = computed(() => current.value.href.startsWith('http'))

let map: ReturnType<typeof createWorldMap> | undefined
function select(id: string) {
  if (id === selected.value) return
  selected.value = id
  touched.value = true
  cardFlash.value = false
  clearTimeout(cardFlashTimer)
  cardFlashTimer = setTimeout(() => { cardFlash.value = true }, 10)
  setTimeout(() => { cardFlash.value = false }, 400)
}
function light(event: PointerEvent) {
  const box = stage.value!.getBoundingClientRect()
  stage.value!.style.setProperty('--mx', `${event.clientX - box.left}px`)
  stage.value!.style.setProperty('--my', `${event.clientY - box.top}px`)
}

onMounted(() => {
  if (!stage.value) return
  map = createWorldMap(stage.value, {
    hubs: Object.fromEntries(places.map((p) => [p.id, p.at as [number, number]])),
    routes,
    routeAlpha: 0.2,
    glowScale: 0.55,
    active: () => (touched.value ? selected.value : ''),
    paused: () => props.paused,
    theme: () => props.theme,
  })
  positions.value = map.positions
  const matrix = dotMatrix(stage.value.querySelector('.land')!.getAttribute('d')!)
  dots.value = matrix.all
  layers.value = matrix.layers
  seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { shown.value = true; seen?.disconnect() } }, { threshold: 0.25 })
  seen.observe(stage.value)
})
watch([selected, () => props.paused, () => props.theme], () => map?.redraw())
onUnmounted(() => { map?.(); seen?.disconnect() })
</script>

<template>
  <div class="gm" :class="{ 'is-shown': shown, 'gm--light': theme === 'light' }">
    <div class="gm__frame">
      <div ref="stage" class="gm__stage" @pointermove="light">
        <svg class="gm__land" viewBox="0 0 1000 600" aria-hidden="true">
          <defs>
            <linearGradient id="gm-tone" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="560">
              <stop offset="0" style="stop-color: var(--gm-a)" />
              <stop offset="0.55" style="stop-color: var(--gm-b)" />
              <stop offset="1" style="stop-color: var(--gm-c)" />
            </linearGradient>
            <!-- the graticule dissolves towards the top and bottom instead of ending in a hard line -->
            <linearGradient id="gm-fade-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0.06" stop-color="#fff" stop-opacity="0" />
              <stop offset="0.3" stop-color="#fff" stop-opacity="1" />
              <stop offset="0.7" stop-color="#fff" stop-opacity="1" />
              <stop offset="0.94" stop-color="#fff" stop-opacity="0" />
            </linearGradient>
            <mask id="gm-fade" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="600">
              <rect width="1000" height="600" fill="url(#gm-fade-grad)" />
            </mask>
          </defs>
          <path class="grat gm__grat" mask="url(#gm-fade)" />
          <path class="land gm__source" />
          <path v-for="(layer, k) in layers" :key="k" :d="layer.d" fill="url(#gm-tone)" :fill-opacity="layer.o" />
        </svg>
        <svg class="gm__lit" viewBox="0 0 1000 600" aria-hidden="true"><path :d="dots" style="fill: var(--gm-lit)" /></svg>
        <svg class="gm__sweep" viewBox="0 0 1000 600" aria-hidden="true"><path :d="dots" style="fill: var(--gm-sweep)" /></svg>
        <canvas aria-hidden="true"></canvas>

        <button
          v-for="place in places"
          :key="place.id"
          class="gm__point"
          :class="{ 'is-selected': place.id === selected, 'is-office': place.office }"
          :style="spot(place.id)"
          type="button"
          :aria-label="`${place.name}: ${place.note}`"
          :aria-pressed="place.id === selected"
          @pointerenter="select(place.id)"
          @focus="select(place.id)"
          @click="select(place.id)"
        >
          <i aria-hidden="true"></i>
          <span class="gm__tag" aria-hidden="true">{{ place.name }}</span>
        </button>
      </div>

      <!-- docked low between South America and Africa, below every point it would otherwise hide -->
      <a class="gm__card" :class="{ 'is-flashing': cardFlash }" :href="current.href" :target="external ? '_blank' : undefined" rel="noopener">
        <small>{{ current.note }}</small>
        <strong>{{ current.name }}</strong>
        <span v-for="line in current.lines" :key="line">{{ line }}</span>
        <em>{{ current.action }}<b aria-hidden="true">↗</b></em>
      </a>
    </div>

    <ul class="gm__list">
      <li v-for="place in places" :key="place.id">
        <button type="button" :aria-pressed="place.id === selected" @click="select(place.id)">{{ place.name }}</button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* dark colours by default; .gm--light swaps them */
.gm {
  --gm-a: #8fbbe4; --gm-b: #5885b3; --gm-c: #2f5179; --gm-lit: #e4f2ff; --gm-sweep: #e4f2ff; --gm-sweep-o: 0.5; --gm-grat: rgba(140, 190, 245, 0.22);
  --gm-pool: rgba(52, 112, 176, 0.2);
  --gm-gold: #f0c87e; --gm-gold-soft: rgba(240, 200, 126, 0.5); --gm-card-top: #d7ae68;
  --gm-tag: #dbe6f2; --gm-tag-bg: rgba(4, 19, 40, 0.72); --gm-tag-line: rgba(165, 196, 222, 0.2); --gm-halo: #041328; --gm-focus: #fff;
  --gm-card-bg: rgba(7, 27, 52, 0.94); --gm-card-line: rgba(165, 196, 222, 0.18); --gm-card-shadow: rgba(0, 6, 18, 0.4);
  --gm-card-text: var(--on-dark-2, #b9cde2); --gm-strong: var(--on-dark, #eaf3fc); --gm-list-line: rgba(165, 196, 222, 0.28);
  min-width: 0;
}
.gm--light {
  --gm-a: #26558f; --gm-b: #143a6c; --gm-c: #0a2142; --gm-lit: #2f6be0; --gm-sweep: #3f7cf0; --gm-sweep-o: 0.55; --gm-grat: rgba(10, 33, 66, 0.07);
  --gm-pool: transparent;
  --gm-gold: #a8721a; --gm-gold-soft: rgba(168, 114, 26, 0.5); --gm-card-top: #b07a1a;
  --gm-tag: #0a2142; --gm-tag-bg: rgba(255, 255, 255, 0.94); --gm-tag-line: rgba(10, 33, 66, 0.14); --gm-halo: #ffffff; --gm-focus: #0a1f3d;
  --gm-card-bg: #ffffff; --gm-card-line: rgba(10, 33, 66, 0.1); --gm-card-shadow: rgba(10, 33, 66, 0.22);
  --gm-card-text: #3b5473; --gm-strong: #0a1f3d; --gm-list-line: rgba(18, 40, 70, 0.28);
}
.gm__frame { position: relative; }
/* a faint pool of light behind the land gives the flat map some depth */
.gm__frame::before { content: ""; position: absolute; inset: -6% -4%; background: radial-gradient(ellipse 44% 46% at 48% 46%, var(--gm-pool), transparent 100%); pointer-events: none; }
/* the negative margin halves the empty bands the projection leaves above and below the land */
.gm__stage { --mx: -300px; --my: -300px; position: relative; aspect-ratio: 1000 / 600; margin-block: -3.5%; }
.gm__stage svg, .gm__stage canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; pointer-events: none; }
.gm__source { fill: none; }
.gm__grat { fill: none; stroke: var(--gm-grat); stroke-width: 0.6; vector-effect: non-scaling-stroke; }
/* a slow band of light travels over the land, left to right */
.gm__sweep {
  opacity: 0;
  -webkit-mask-image: linear-gradient(100deg, transparent 42%, #000 50%, transparent 58%);
  mask-image: linear-gradient(100deg, transparent 42%, #000 50%, transparent 58%);
  -webkit-mask-size: 300% 100%;
  mask-size: 300% 100%;
  animation: gm-sweep 11s linear infinite;
  transition: opacity 1.4s ease 0.8s;
}
.is-shown .gm__sweep { opacity: var(--gm-sweep-o); }
@keyframes gm-sweep { from { -webkit-mask-position: 100% 0; mask-position: 100% 0; } to { -webkit-mask-position: 0% 0; mask-position: 0% 0; } }
.gm__land, .gm__stage canvas, .gm__point { opacity: 0; transition: opacity 1.1s ease; }
.is-shown .gm__land, .is-shown canvas, .is-shown .gm__point { opacity: 1; }
.is-shown canvas, .is-shown .gm__point { transition-delay: 0.45s; }
.gm__lit {
  opacity: 0;
  transition: opacity 0.4s ease;
  -webkit-mask-image: radial-gradient(circle 110px at var(--mx) var(--my), #000, transparent);
  mask-image: radial-gradient(circle 110px at var(--mx) var(--my), #000, transparent);
}

.gm__point { position: absolute; width: 28px; height: 28px; margin: -14px 0 0 -14px; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: pointer; }
.gm__point i { position: absolute; inset: 7px; border: 1px solid transparent; border-radius: 50%; transition: inset 0.35s var(--ease-out), border-color 0.35s ease; }
/* offices carry a standing gold ring and their name; market points stay small */
.gm__point.is-office i { border-color: var(--gm-gold); }
.gm__point:hover i, .gm__point.is-selected i { inset: 3px; border-color: var(--gm-gold); }

/* pulse ring on selected office point */
.gm__point.is-office.is-selected::before {
  content: '';
  position: absolute;
  inset: 2px;
  border-radius: 50%;
  border: 1px solid var(--gm-gold-soft);
  animation: point-pulse 2.2s ease-out infinite;
}
@keyframes point-pulse {
  0% { transform: scale(1); opacity: 0.7; }
  70% { transform: scale(2.2); opacity: 0; }
  100% { transform: scale(2.2); opacity: 0; }
}
.gm__tag { position: absolute; left: 50%; bottom: calc(100% + 1px); transform: translateX(-50%); padding: 3px 8px; border: 1px solid var(--gm-tag-line); border-radius: 999px; background: var(--gm-tag-bg); color: var(--gm-tag); font-size: 10px; font-weight: 700; letter-spacing: 0.12em; line-height: 1.2; text-transform: uppercase; white-space: nowrap; opacity: 0; pointer-events: none; backdrop-filter: blur(4px); transition: opacity 0.3s ease; }
.gm__point.is-office .gm__tag, .gm__point:hover .gm__tag, .gm__point.is-selected .gm__tag { opacity: 1; }
.gm__point.is-selected .gm__tag { color: var(--gm-gold); }
.gm__point:focus-visible, .gm__card:focus-visible, .gm__list button:focus-visible { outline: 2px solid var(--gm-focus); outline-offset: 2px; }

.gm__card {
  position: absolute;
  z-index: 2;
  left: 45%;
  bottom: 7%;
  display: flex;
  flex-direction: column;
  width: 184px;
  padding: 12px 14px 11px;
  border: 1px solid var(--gm-card-line);
  border-radius: 8px;
  background: var(--gm-card-bg);
  box-shadow: 0 1px 2px var(--gm-card-shadow), 0 18px 36px -12px var(--gm-card-shadow);
  color: var(--gm-card-text);
  font-size: 11px;
  line-height: 1.45;
  text-decoration: none;
  transition: box-shadow 0.3s ease, border-color 0.3s ease;
}
/* a short gold line on the top edge instead of a full-width bar */
.gm__card::before { content: ""; position: absolute; top: -1px; left: 14px; width: 28px; height: 2px; border-radius: 0 0 2px 2px; background: var(--gm-card-top); }
.gm__card small { display: flex; align-items: center; gap: 6px; color: var(--gm-gold); font-size: 9px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; }
.gm__card small::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.gm__card strong { margin: 5px 0 2px; color: var(--gm-strong); font-size: 14px; font-weight: 600; letter-spacing: -0.01em; line-height: 1.25; }
.gm__card span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.gm__card em { display: flex; align-items: center; justify-content: space-between; margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--gm-card-line); color: var(--gm-strong); font-size: 11px; font-style: normal; font-weight: 600; }
.gm__card em b { display: grid; place-items: center; width: 20px; height: 20px; border: 1px solid var(--gm-card-line); border-radius: 50%; font-size: 10px; font-weight: 400; transition: transform var(--dur-arrow) var(--ease-out), background 0.25s ease, color 0.25s ease, border-color 0.25s ease; }
.gm__card:hover { border-color: var(--gm-gold-soft); }
.gm__card:hover em b { transform: translate(2px, -2px); border-color: var(--gm-gold); background: var(--gm-gold); color: var(--gm-card-bg); }

@keyframes card-flash { 0% { opacity: 0.5; transform: translateY(4px); } 100% { opacity: 1; transform: translateY(0); } }
.gm__card.is-flashing { animation: card-flash 0.3s ease forwards; }

.gm__list { display: none; }

@media (hover: hover) and (pointer: fine) {
  .gm__stage:hover .gm__lit { opacity: 0.75; }
}
@media (min-width: 641px) and (max-width: 1180px) {
  .gm__card { position: static; width: auto; margin-top: 20px; }
}
@media (max-width: 640px) {
  /* the points sit too close to tap on a phone: the list below selects them */
  .gm__stage { margin-block: 0; }
  .gm__point { display: none; }
  .gm__card { position: static; width: auto; margin-top: 14px; }
  .gm__list { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; }
  .gm__list button { min-height: 44px; padding: 0 14px; border: 1px solid var(--gm-list-line); border-radius: 4px; background: transparent; color: var(--gm-card-text); font: inherit; font-size: 13px; cursor: pointer; }
  .gm__list button[aria-pressed="true"] { border-color: var(--gm-gold); color: var(--gm-gold); }
}
@media (prefers-reduced-motion: reduce) {
  .gm__land, .gm__stage canvas, .gm__point, .gm__lit, .gm__point i, .gm__tag, .gm__card em b { transition: none; }
  .gm__sweep { animation: none; opacity: 0 !important; }
}
</style>
