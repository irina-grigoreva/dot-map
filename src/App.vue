<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import Scene from './DotMap.vue'

type Theme = 'dark' | 'light'
const KEY = 'dot-map-theme'

// A saved choice wins; otherwise follow the system setting.
const theme = ref<Theme>('dark')
onMounted(() => {
  const saved = localStorage.getItem(KEY)
  theme.value = saved === 'light' || saved === 'dark'
    ? saved
    : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
})
watch(theme, (value) => {
  localStorage.setItem(KEY, value)
  document.documentElement.style.colorScheme = value
  document.documentElement.style.background = value === 'light' ? '#ffffff' : ''
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', value === 'light' ? '#ffffff' : '#061226')
})
const toggle = () => { theme.value = theme.value === 'dark' ? 'light' : 'dark' }
</script>

<template>
  <main class="stage" :class="{ 'stage--light': theme === 'light' }">
    <div class="wrap"><Scene :paused="false" :theme="theme" /></div>
    <div class="hud"><h1>Dot Map</h1><p>d3-geo + Canvas 2D &middot; hover or tap a point</p></div>

    <button
      class="theme"
      type="button"
      role="switch"
      :aria-checked="theme === 'light'"
      :aria-label="theme === 'light' ? 'Switch to the dark map' : 'Switch to the light map'"
      @click="toggle"
    >
      <span class="theme__thumb" aria-hidden="true">
        <svg v-if="theme === 'light'" viewBox="0 0 16 16"><circle cx="8" cy="8" r="3" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" /></svg>
        <svg v-else viewBox="0 0 16 16"><path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1Z" /></svg>
      </span>
      <span class="theme__label">{{ theme === 'light' ? 'Light' : 'Dark' }}</span>
    </button>
  </main>
</template>

<style>
:root {
  --on-dark: #eaf3fc; --on-dark-2: #b9cde2; --ease-out: cubic-bezier(.22, 1, .36, 1); --dur-arrow: .25s;
  color-scheme: dark;
}
html, body { margin: 0; height: 100%; background: #041328; color: #e8f1fb; font-family: system-ui, sans-serif }
.stage { min-height: 100vh; display: grid; place-items: center; background: radial-gradient(120% 90% at 50% 40%, #0a2142 0%, #041328 60%); transition: background .5s ease, color .5s ease }
.stage--light { background: #ffffff; color: #0a1f3d }
.wrap { width: min(1180px, 94vw) }
.hud { position: fixed; left: 32px; top: 28px; pointer-events: none }
.hud h1 { margin: 0; font-size: clamp(20px, 2.2vw, 34px); font-weight: 600 }
.hud p { margin: 6px 0 0; opacity: .6; font-size: 14px }

.theme {
  position: fixed; top: 24px; right: 32px; display: inline-flex; align-items: center; gap: 10px;
  height: 44px; padding: 0 16px 0 6px; border: 1px solid rgba(165, 196, 222, .28); border-radius: 999px;
  background: rgba(7, 27, 52, .55); color: #e8f1fb; font: inherit; font-size: 14px; cursor: pointer;
  backdrop-filter: blur(8px); transition: background .3s ease, border-color .3s ease, color .3s ease;
}
.theme:hover { border-color: rgba(240, 200, 126, .7) }
.theme:focus-visible { outline: 2px solid #f0c87e; outline-offset: 2px }
.theme__thumb { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: #f0c87e; color: #041328 }
.theme__thumb svg { width: 18px; height: 18px; fill: currentColor; stroke: currentColor; stroke-width: 1.3; stroke-linecap: round }
.stage--light .theme { border-color: rgba(18, 40, 70, .25); background: rgba(255, 255, 255, .75); color: #0a1f3d }
.stage--light .theme__thumb { background: #0a1f3d; color: #f0c87e }
.stage--light .theme:hover { border-color: #a8721a }
.stage--light .theme:focus-visible { outline-color: #0a1f3d }

@media (max-width: 640px) {
  .hud { left: 16px; top: 76px }
  .theme { top: 16px; right: 16px }
}
@media (prefers-reduced-motion: reduce) {
  .stage, .theme { transition: none }
}
</style>
