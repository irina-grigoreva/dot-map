<script setup lang="ts">
import Scene from './DotMap.vue'
</script>

<template>
  <main class="stage">
    <div class="wrap"><Scene :paused="false" /></div>
    <div class="hud"><h1>Dot Map</h1><p>d3-geo + Canvas 2D &middot; hover or tap a point</p></div>
  </main>
</template>

<style>
:root { --on-dark: #eaf3fc; --on-dark-2: #b9cde2; --ease-out: cubic-bezier(.22, 1, .36, 1); --dur-arrow: .25s }
html, body { margin: 0; height: 100%; background: #041328; color: #e8f1fb; font-family: system-ui, sans-serif }
.stage { min-height: 100vh; display: grid; place-items: center; background: radial-gradient(120% 90% at 50% 40%, #0a2142 0%, #041328 60%) }
.wrap { width: min(1180px, 94vw) }
.hud { position: fixed; left: 32px; top: 28px; pointer-events: none }
.hud h1 { margin: 0; font-size: clamp(20px, 2.2vw, 34px); font-weight: 600 }
.hud p { margin: 6px 0 0; opacity: .6; font-size: 14px }
</style>
