// World map with gold routes: land as dots (drawn by the component), glowing beams travelling along curved routes.
// Drawn only while on screen and the tab is visible; static for reduced motion.
import { geoGraticule, geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import countriesTopology from 'world-atlas/countries-110m.json'

type Point = [number, number]
export type Route = { from: string; to: string; duration: number; gap: number; offset: number; bend: number }

const W = 1000, H = 600

const hubs: Record<string, Point> = {
  us: [-95, 29], europe: [4.5, 52], middleEast: [51.5, 25.3], asia: [103.8, 1.35], japan: [139.7, 35.7], australia: [130.8, -12.4], southAmerica: [-43, -23],
  alaska: [-150, 64], canada: [-106, 56], greenland: [-42, 72], nordics: [18, 66], russia: [92, 61], siberia: [130, 63],
}
const definitions: Route[] = [
  { from: 'us', to: 'europe', duration: 5.4, gap: 12.6, offset: 0, bend: -1 },
  { from: 'us', to: 'asia', duration: 6.8, gap: 11.2, offset: 1.5, bend: -1 },
  { from: 'europe', to: 'asia', duration: 5.9, gap: 12.1, offset: 3, bend: -1 },
  { from: 'middleEast', to: 'asia', duration: 5.1, gap: 12.9, offset: 4.5, bend: 1 },
  { from: 'australia', to: 'asia', duration: 5.8, gap: 12.2, offset: 6, bend: 1 },
  { from: 'southAmerica', to: 'europe', duration: 6.4, gap: 11.6, offset: 7.5, bend: 1 },
  { from: 'alaska', to: 'canada', duration: 4.6, gap: 13.4, offset: 9, bend: -1 },
  { from: 'canada', to: 'greenland', duration: 4.8, gap: 13.2, offset: 10.5, bend: -1 },
  { from: 'greenland', to: 'nordics', duration: 5.2, gap: 12.8, offset: 12, bend: -1 },
  { from: 'nordics', to: 'russia', duration: 5.6, gap: 12.4, offset: 13.5, bend: -1 },
  { from: 'russia', to: 'siberia', duration: 4.9, gap: 13.1, offset: 15, bend: -1 },
  { from: 'siberia', to: 'japan', duration: 5.4, gap: 12.6, offset: 16.5, bend: -1 },
]

// Pass your own points and routes, highlight one of them and pause the motion.
export type MapOptions = {
  hubs?: Record<string, Point>
  routes?: Route[]
  routeAlpha?: number
  glowScale?: number
  active?: () => string
  paused?: () => boolean
  /** Colours for a dark or a light background; default dark. Call `redraw()` after it changes. */
  theme?: () => 'dark' | 'light'
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

export function createWorldMap(stage: HTMLElement, options: MapOptions = {}) {
  const places = options.hubs ?? hubs
  const source = (countriesTopology as any).objects.countries
  const geometries = source.geometries.filter((g: any) => String(g.id).padStart(3, '0') !== '010') // no Antarctica
  const topology = { ...(countriesTopology as any), objects: { countries: { ...source, geometries } } }
  const countries = feature(topology as never, topology.objects.countries) as any
  const projection = geoNaturalEarth1().fitExtent([[10, 40], [990, 580]], countries)
  const path = geoPath(projection)

  const svg = stage.querySelector<SVGSVGElement>('svg')!
  svg.querySelector('.grat')?.setAttribute('d', path(geoGraticule().extent([[-180, -62], [180, 84]]).step([30, 20])()) || '')
  svg.querySelectorAll('.land').forEach((node) => node.setAttribute('d', path(countries) || ''))

  const projected = (name: string) => projection(places[name]) as Point
  const curve = (a: Point, b: Point, t: number, bend: number): Point => {
    const lift = Math.min(130, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.32)
    const c: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + bend * lift]
    const u = 1 - t
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]
  }
  const routes = (options.routes ?? definitions).map((r) => {
    const a = projected(r.from), b = projected(r.to)
    return { ...r, fired: false, points: Array.from({ length: 97 }, (_, i) => curve(a, b, i / 96, r.bend)) }
  })
  type Prepared = (typeof routes)[number]
  const along = (route: Prepared, progress: number): Point => {
    const pos = Math.max(0, Math.min(1, progress)) * (route.points.length - 1)
    const i = Math.floor(pos), j = Math.min(i + 1, route.points.length - 1), k = pos - i
    const a = route.points[i], b = route.points[j]
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  }

  const canvas = stage.querySelector('canvas')!
  const ctx = canvas.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let dpr = 1, cw = 0, ch = 0, raf = 0, time = 0, last = 0, inView = true

  // Same "meet" fit as the SVG, so routes and land stay registered at every size.
  const toCanvas = (p: Point): Point => {
    const s = Math.min(cw / W, ch / H)
    return [(cw - W * s) / 2 + p[0] * s, (ch - H * s) / 2 + p[1] * s]
  }

  // gold on a dark ground, deeper amber on a light one
  const palette = () => options.theme?.() === 'light'
    ? { beam: '190,122,18', glowA: '150,92,6', glowB: '204,140,34', glowC: '204,140,34', route: '166,116,38', core: '#8a5a0c' }
    : { beam: '244,198,110', glowA: '255,248,229', glowB: '244,198,110', glowC: '255,194,92', route: '214,174,104', core: '#fff3d6' }

  function drawBeam(route: Prepared, progress: number, intensity: number) {
    const step = 0.0075
    for (let i = 32; i >= 0; i--) {
      const fade = 1 - i / 32, head = Math.max(0, progress - i * step), tail = Math.max(0, head - step)
      const a = toCanvas(along(route, tail)), b = toCanvas(along(route, head))
      ctx.strokeStyle = `rgba(${palette().beam},${(Math.pow(fade, 1.45) * 0.9 * intensity).toFixed(3)})`
      ctx.lineWidth = 0.6 + fade * 2
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke()
    }
    glow(toCanvas(along(route, progress)), 10 + intensity * 10, intensity)
  }
  function glow(p: Point, radius: number, energy: number) {
    radius *= options.glowScale ?? 1
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], radius)
    const c = palette()
    g.addColorStop(0, `rgba(${c.glowA},${(0.95 * energy).toFixed(3)})`)
    g.addColorStop(0.2, `rgba(${c.glowB},${(0.7 * energy).toFixed(3)})`)
    g.addColorStop(1, `rgba(${c.glowC},0)`)
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(p[0], p[1], radius, 0, Math.PI * 2); ctx.fill()
  }

  function renderPlain() {
    if (!cw || !ch) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, cw, ch)
    ctx.lineCap = 'round'
    const active = options.active?.()
    for (const route of routes) {
      const lit = !!active && (route.from === active || route.to === active)
      const light = options.theme?.() === 'light'
      ctx.strokeStyle = `rgba(${palette().route},${lit ? 0.85 : (options.routeAlpha ?? 0.34) * (light ? 2 : 1)})`
      ctx.lineWidth = lit ? 1.1 : 0.9
      ctx.beginPath()
      route.points.forEach((point, i) => { const p = toCanvas(point); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]) })
      ctx.stroke()
    }
    const energy: Record<string, number> = {}
    if (!reduced) {
      for (const route of routes) {
        const local = (time + route.offset) % (route.duration + route.gap)
        if (local < route.duration) {
          const progress = local / route.duration
          drawBeam(route, progress, Math.pow(Math.max(0, Math.sin(Math.PI * progress)), 0.42))
        }
        const start = route.duration * 0.82, end = route.duration + 1.35
        if (local > start && local < end) energy[route.to] = Math.max(energy[route.to] || 0, Math.sin(Math.PI * (local - start) / (end - start)))
      }
    }
    for (const name of Object.keys(places)) {
      const p = toCanvas(projected(name))
      const e = Math.max(energy[name] || 0, name === active ? 0.8 : 0)
      glow(p, 8 + e * 20, 0.35 + e * 0.65)
      ctx.fillStyle = palette().core
      ctx.beginPath(); ctx.arc(p[0], p[1], 1.7 + e * 1.4, 0, Math.PI * 2); ctx.fill()
    }
  }

  const render = renderPlain

  function frame(now: number) {
    raf = 0
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.04))
    time += dt
    last = now
    render()
    sync()
  }
  function sync() {
    const should = !reduced && inView && !document.hidden && !options.paused?.()
    if (should && !raf) { if (!last) last = performance.now(); raf = requestAnimationFrame(frame) }
    else if (!should && raf) { cancelAnimationFrame(raf); raf = 0; last = 0 }
  }
  function resize() {
    const rect = canvas.getBoundingClientRect()
    cw = rect.width; ch = rect.height
    dpr = Math.min(devicePixelRatio || 1, 1.75)
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr)
    render()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const io = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync() })
  io.observe(stage)
  const onVisibility = () => sync()
  document.addEventListener('visibilitychange', onVisibility)

  resize()
  sync()

  const stop = () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    io.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
  }
  return Object.assign(stop, {
    // call after `active` or `paused` changes
    redraw: () => { render(); sync() },
    // each point as a percentage of the 1000 × 600 drawing, for HTML controls laid over it
    positions: Object.fromEntries(Object.keys(places).map((name) => { const [x, y] = projected(name); return [name, [x / W * 100, y / H * 100] as Point] })),
  })
}
