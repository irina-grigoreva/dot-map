# Dot Map

An interactive world map of dots with selectable points, glowing routes and a detail card.

![Dot Map preview](preview.gif)

| Dark | Light |
|---|---|
| ![Dark theme](preview.png) | ![Light theme](preview-light.png) |

![d3-geo](https://img.shields.io/badge/d3--geo-0b1d3a?style=flat-square) ![Canvas 2D](https://img.shields.io/badge/Canvas%202D-0b1d3a?style=flat-square) ![Vue 3](https://img.shields.io/badge/Vue%203-0b1d3a?style=flat-square) ![MIT](https://img.shields.io/badge/MIT-eef84b?style=flat-square)

**[Live demo →](https://irina-grigoreva.github.io/dot-map/)**

A world map made of evenly staggered dots. Points (offices or regions) can be selected by hover, focus or tap; glowing beams travel along curved routes, a cursor-following light brightens the dots, and a card shows the selected point. On phones a list of buttons replaces the points.

## Features

- Land dots are built from real country shapes, so coasts stay crisp
- Selectable points; offices carry a standing ring and a pulse
- Routes light up once a point is chosen
- Everything is data: edit `places` and `routes` in `src/DotMap.vue`
- Dark and light themes: the `theme` prop swaps every colour, including the canvas glow; the demo has a switch that remembers the choice and follows the system setting
- Phone layout with a tappable list

## Quick start

```bash
npm install
npm run dev      # demo at http://localhost:5173
npm run build    # type-check + production build
```

## Usage

Copy `src/DotMap.vue` (and `src/worldMap.ts`) into a Vue 3 project.

```vue
<script setup lang="ts">
import Scene from './DotMap.vue'
</script>

<template>
  <!-- the scene fills its parent: give the parent a size -->
  <div style="position: relative; height: 70vh">
    <Scene :paused="false" theme="dark" />
  </div>
</template>
```

Install `d3-geo`, `topojson-client` and `world-atlas` (plus `@types/d3-geo` and `@types/topojson-client`), and turn on `resolveJsonModule`. The component uses the CSS variables `--on-dark`, `--on-dark-2`, `--ease-out` and `--dur-arrow`, defined in `src/App.vue`. The addresses in the sample data are placeholders.

To add a theme switch, keep the theme in a `ref` and pass it to the `theme` prop; `src/App.vue` has a complete accessible toggle (a `role="switch"` button) with saved choice and system default. Light colours are CSS variables (`--gm-*`) on `.gm--light` in `src/DotMap.vue`, so you can re-tint the map in a few lines.

## Options

| Option | Type | Description |
|---|---|---|
| `paused` | `boolean` | Holds the animation |
| `theme` | `'dark' \| 'light'` | Colours for a dark (default) or a light background |

## Accessibility and performance

- Draws only while on screen and while the tab is visible
- One still frame for `prefers-reduced-motion`
- Points are buttons with labels, focusable by keyboard

## Browser support

Current Chrome, Edge, Firefox and Safari. Needs Canvas 2D only.

## Project structure

- `src/DotMap.vue`: the component
- `src/worldMap.ts`: projection, routes and beams
- `src/App.vue`: demo page
- `index.html`, `vite.config.ts`, `tsconfig.json`: demo setup

## License

[MIT](LICENSE) © Irina Grigoreva. Map data comes from `world-atlas` (ISC licence).

More work: [irina-grigoreva.dev](https://irina-grigoreva.dev)
