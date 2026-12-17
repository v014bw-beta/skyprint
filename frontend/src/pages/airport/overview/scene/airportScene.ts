/**
 * 인천공항 3D 지도 (three.js). React 와는 아래 콜백·메서드로만 주고받는다.
 *  - 터미널을 누르면 지붕이 비치고 층판이 솟아오르며 카메라가 날아간다 → onPanel('T1')
 *  - 층 위에 마우스를 올리면 그 층을 강조 → onFloorMark('3F')
 *  - 터미널 위에 올리면 개요 카드도 강조 → onHoverTerminal('T1')
 * 캔버스는 이 모듈이 만들어 container 에 붙이고 dispose 때 뗀다 (StrictMode 의 두 번 마운트에도 안전).
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Geo, Polygon } from '../../../../data/icn'
import type { DesignPrefs } from './design'
import { configureStroke, createInk, strokes, type InkMesh } from './ink'
import { isoTerminal3D, type IsoTerminal } from './isoTerminal'
import { TERMINALS, shapeFrom, type TerminalId } from './terminals'

type TermKey = 'T1' | 'T2' | 'CA'

export interface SceneCallbacks {
  onPanel(k: 'T1' | 'T2' | null): void
  onHoverTerminal(k: TermKey | null): void
  onFloorMark(f: string | null): void
  onConcourse(): void
  /** 툴팁에 넣을 터미널 요약 (평균·최장 대기) */
  describe(k: 'T1' | 'T2'): { avg: number; max: number; stamp: string } | null
}

export interface AirportScene {
  preview(k: TermKey | null): void
  openTerm(id: TerminalId): Promise<void>
  closeTerm(): Promise<void>
  setFloor(f: string | null): void
  readonly floor: string | null
  applyDesign(p: DesignPrefs): void
  dispose(): void
}

export function createAirportScene(container: HTMLElement, hintEl: HTMLElement, geo: Geo, initialPrefs: DesignPrefs, cb: SceneCallbacks): AirportScene {
  let prefs = initialPrefs
  const getPrefs = () => prefs

  const cv = document.createElement('canvas')
  cv.className = 'map-canvas'
  cv.setAttribute('aria-label', '인천공항 3D')
  container.prepend(cv)

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xeeeeee)
  scene.fog = new THREE.Fog(0xeeeeee, 6000, 14000)
  const camera = new THREE.PerspectiveCamera(34, 1, 5, 30000)
  const controls = new OrbitControls(camera, cv)
  controls.enableDamping = true
  controls.maxPolarAngle = 1.35
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc3c3c3, 1.6))
  const sun = new THREE.DirectionalLight(0xffffff, 1.6)
  sun.position.set(-1500, 2500, 1200)
  scene.add(sun)

  const { ink, viewport } = createInk(scene)

  // ---------------------------------------------------------------- 바탕 지도
  const vec = (flat: number[]) => {
    const P: THREE.Vector2[] = []
    for (let i = 0; i + 1 < flat.length; i += 2) P.push(new THREE.Vector2(flat[i], flat[i + 1]))
    return P
  }
  function flatPolys(polys: Polygon[], color: number, y: number) {
    const shapes = polys.map((rs) => {
      const s = new THREE.Shape(vec(rs[0]))
      for (const h of rs.slice(1)) s.holes.push(new THREE.Path(vec(h)))
      return s
    })
    const g = new THREE.ShapeGeometry(shapes)
    g.rotateX(-Math.PI / 2)
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -y, polygonOffsetUnits: -y }))
    m.position.y = y * 0.01
    scene.add(m)
    return m
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xbfd8ea }))
  ground.position.y = -1
  scene.add(ground)
  const surfaces: Record<'sea' | 'land' | 'field' | 'grass' | 'apron' | 'runway', THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>> = {
    sea: ground,
    land: flatPolys(geo.land, 0xf3f3f3, 1),
    field: flatPolys(geo.aerodrome, 0xe6e6e6, 2),
    grass: flatPolys(geo.grass, 0xdcdcdc, 3),
    apron: flatPolys(geo.apron, 0xd3d3d3, 4),
    runway: flatPolys(geo.runwayArea, 0x838383, 5),
  }
  function extrude(rings: number[][], h: number, color: number) {
    const shapes = rings.map((r) => new THREE.Shape(vec(r)))
    const g = new THREE.ExtrudeGeometry(shapes, { depth: h, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }))
    scene.add(m)
    return m
  }
  const blocks = geo.buildings.map((b) => extrude(b.p, b.h || 12, 0xe2e2e2))

  const edges: Record<'site' | 'green' | 'taxi' | 'road' | 'building', InkMesh> = {
    site: ink(strokes([...geo.land, ...geo.aerodrome, ...geo.apron, ...geo.runwayArea].flat(), 1.1, true), 0x808080, 1.45, 0.86),
    green: ink(strokes(geo.grass.flat(), 1.1, true), 0x909090, 1.15, 0.74),
    taxi: ink(strokes(geo.taxi, 1.2), 0x878787, 1.1, 0.73),
    road: ink(strokes([...geo.road, ...geo.motorway], 1.2), 0x898989, 1.05, 0.7),
    building: ink(geo.buildings.flatMap((b) => strokes(b.p, (b.h || 12) + 0.6, true)), 0x595959, 1.4, 0.91),
  }
  const borders: Record<string, InkMesh> = {}
  const termMesh: Record<string, THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshStandardMaterial>> = {}
  for (const [k, t] of Object.entries(geo.terminals)) {
    borders[k] = ink(strokes(t.p, 30.5, true), 0x323232, 2.25, 1)
    borders[k].renderOrder = 2
    const m = extrude(t.p, 30, 0xfafafa)
    m.userData.key = k
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), new THREE.LineBasicMaterial({ color: 0x383838 })))
    termMesh[k] = m
  }
  const termEdge = (k: string) => termMesh[k].children[0] as THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>

  // ---------------------------------------------------------------- 터미널을 누르면 층 모형이 솟아오른다
  let iso: IsoTerminal | null = null
  let busyOpen = false
  const home = { pos: new THREE.Vector3(2600, 5200, 6200), tgt: new THREE.Vector3(0, 0, -300) }
  camera.position.copy(home.pos)
  controls.target.copy(home.tgt)
  let fly: { p0: THREE.Vector3; t0: THREE.Vector3; p1: THREE.Vector3; t1: THREE.Vector3; s: number; ms: number } | null = null
  const flyTo = (pos: THREE.Vector3, tgt: THREE.Vector3, ms = 1200) => {
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt, s: performance.now(), ms }
  }
  function setRoof(term: string | null, a: number) {
    for (const [k, m] of Object.entries(termMesh)) {
      const on = term !== null && `ICN-${k}` === term
      m.material.transparent = true
      borders[k].material.uniforms.alphaInk.value = on ? 0.24 : 1
      m.material.opacity = on ? a : 1
      m.material.depthWrite = !on || a > 0.9
      termEdge(k).material.transparent = true
      termEdge(k).material.opacity = on ? Math.max(a, 0.25) : 1
    }
  }

  async function openTerm(id: TerminalId) {
    if (busyOpen) return
    clearHint()
    preview(null)
    busyOpen = true
    if (iso) {
      const old = iso
      await old.close()
      iso = null
      old.dispose()
    }
    iso = isoTerminal3D(id, shapeFrom(id, geo), ink, getPrefs, { roof: 30, base: 80 })
    scene.add(iso.group)
    setRoof(id, 0.18)
    void iso.open()
    const { center, radius, view } = iso.frame()
    flyTo(center.clone().add(view.multiplyScalar(radius * 2.9)), center.clone())
    cb.onPanel(TERMINALS[id].key)
    busyOpen = false
  }
  function toggleFloor(f: string) {
    if (!iso) return
    cb.onFloorMark(iso.setFloor(iso.floor === f ? null : f))
  }
  async function closeTerm() {
    if (!iso || busyOpen) return
    clearHint()
    busyOpen = true
    const i = iso
    await i.close()
    iso = null
    i.dispose()
    setRoof(null, 1)
    cb.onPanel(null)
    flyTo(home.pos.clone(), home.tgt.clone())
    busyOpen = false
  }

  // ---------------------------------------------------------------- 호버 · 클릭
  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  let down: [number, number] | null = null
  const aim = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect()
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(mouse, camera)
  }
  const hitTerminal = () => ray.intersectObjects(Object.values(termMesh), false)[0]?.object.userData.key as TermKey | undefined

  let hovering: string | null = null
  function preview(k: TermKey | null) {
    for (const [name, m] of Object.entries(termMesh)) {
      m.material.color.set(name === k ? prefs.hover : prefs.roof)
      const line = name === k ? prefs.accent : prefs.terminal[1]
      borders[name].material.uniforms.tone.value.set(line)
      termEdge(name).material.color.set(line)
    }
  }
  function clearHint() {
    hintEl.hidden = true
    cv.classList.toggle('hover', false)
    if (!hovering) return
    hovering = null
    preview(null)
    cb.onHoverTerminal(null)
    if (iso) {
      iso.tint(null)
      cb.onFloorMark(iso.floor)
    }
  }
  function hint(e: PointerEvent) {
    if (down || busyOpen || fly || e.buttons || e.pointerType === 'touch') return
    aim(e)
    const f = iso?.pick(ray) ?? null
    const k = f ? undefined : hitTerminal()
    if (!f && (!k || iso?.id === `ICN-${k}`)) return clearHint()
    if (hovering !== (f || k)) {
      clearHint()
      hovering = f || k || null
      cv.classList.toggle('hover', true)
      let title = ''
      let body = ''
      if (f && iso) {
        iso.tint(f)
        cb.onFloorMark(f)
        title = `${f}　${TERMINALS[iso.id].floors.find((row) => row.id === f)!.title}`
        if (f === '3F') {
          const s = cb.describe(TERMINALS[iso.id].key)
          if (s) body = `평균 ${s.avg}분 · 최장 ${s.max}분`
        }
      } else if (k) {
        preview(k)
        cb.onHoverTerminal(k)
        title = k === 'CA' ? '탑승동' : TERMINALS[`ICN-${k}`].name
        const s = k === 'CA' ? null : cb.describe(k)
        if (s) body = `출국장 평균 ${s.avg}분 · 최장 ${s.max}분<br><small>${s.stamp} KST 관측</small>`
      }
      hintEl.innerHTML = `<b>${title}</b>${body ? `<div>${body}</div>` : ''}`
      hintEl.hidden = false
    }
    const r = cv.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    hintEl.style.left = `${Math.max(6, Math.min(r.width - hintEl.offsetWidth - 6, x + 16))}px`
    hintEl.style.top = `${Math.max(6, y + hintEl.offsetHeight + 24 > r.height ? y - hintEl.offsetHeight - 12 : y + 16)}px`
  }
  const onDown = (e: PointerEvent) => {
    clearHint()
    down = [e.clientX, e.clientY]
  }
  const onUp = (e: PointerEvent) => {
    const start = down
    down = null
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5 || fly) return // 끌기는 회전
    aim(e)
    const f = iso?.pick(ray)
    if (f) return toggleFloor(f)
    const k = hitTerminal()
    if (k === 'CA') return cb.onConcourse()
    if (k && iso?.id !== `ICN-${k}`) void openTerm(`ICN-${k}`)
  }
  const onCancel = () => {
    down = null
    clearHint()
  }
  cv.addEventListener('pointerdown', onDown)
  cv.addEventListener('pointerup', onUp)
  cv.addEventListener('pointermove', hint)
  cv.addEventListener('pointercancel', onCancel)
  cv.addEventListener('pointerleave', clearHint)
  controls.addEventListener('start', clearHint)

  // ---------------------------------------------------------------- 크기 · 그리기
  function resize() {
    const w = cv.clientWidth
    const h = cv.clientHeight
    viewport.set(Math.max(1, w), Math.max(1, h))
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(cv)
  resize()
  const smooth = (x: number) => x * x * (3 - 2 * x)
  renderer.setAnimationLoop((now: number) => {
    if (fly) {
      const u = Math.min(1, (now - fly.s) / fly.ms)
      const s = smooth(u)
      camera.position.lerpVectors(fly.p0, fly.p1, s)
      controls.target.lerpVectors(fly.t0, fly.t1, s)
      if (u >= 1) fly = null
    }
    iso?.update(now)
    controls.update()
    renderer.render(scene, camera)
  })

  function applyDesign(next: DesignPrefs) {
    prefs = next
    for (const [key, m] of Object.entries(surfaces)) m.material.color.set(prefs[key as keyof typeof surfaces])
    for (const b of blocks) b.material.color.set(prefs.wall)
    for (const [key, line] of Object.entries(edges)) configureStroke(line, prefs[key as keyof typeof edges])
    for (const [key, m] of Object.entries(termMesh)) {
      configureStroke(borders[key], prefs.terminal)
      m.children[0].visible = prefs.terminal[0] > 0
    }
    preview(null)
    iso?.restyle()
  }
  applyDesign(prefs)

  return {
    preview,
    openTerm,
    closeTerm,
    setFloor: (f) => {
      iso?.setFloor(f)
    },
    get floor() {
      return iso?.floor ?? null
    },
    applyDesign,
    dispose() {
      renderer.setAnimationLoop(null)
      ro.disconnect()
      controls.dispose()
      iso?.dispose()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        for (const mat of mats) mat.dispose()
      })
      renderer.dispose()
      cv.remove()
    },
  }
}
