/**
 * 터미널 하나의 층들을 지도 위 3D 묶음으로 — 지붕에서 층판이 차례로 솟아오르고(open) 다시 가라앉는다(close).
 * 층판 윗면에는 평면도를 캔버스로 그려 붙인다 (일반지역 띠, 직원 구역 빗금, 출국장 경계선, 탑승구).
 */
import * as THREE from 'three'
import type { DesignPrefs } from './design'
import { configureStroke, strokes, type InkMesh } from './ink'
import { TERMINALS, inPoly, mean, offsetLine, type FloorInfo, type Pt, type TerminalId, type TerminalShape } from './terminals'

const C = { slab: '#f6f6f6', side: 0xd0d0d0, edge: 0x363636, zone: '#999999', hatch: '#999999', hall: '#252525', gate: '#494949', post: 0x949494 }
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeIn = (t: number) => t * t * t
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const ringArea = (r: Pt[]) => {
  let a = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1])
  return a / 2
}

type InkFn = (points: number[], color: THREE.ColorRepresentation, width: number, opacity: number, add?: boolean) => InkMesh

interface Options {
  roof?: number // 층판이 솟아오르기 시작하는 지붕 높이(m)
  base?: number // 열렸을 때 가장 낮은 층 높이(m)
  gap?: number // 층 사이 간격(m)
}

interface Plate {
  f: FloorInfo
  i: number
  g: THREE.Group
  stroke: InkMesh
  mats: THREE.Material[]
  y: number
}

export type IsoTerminal = ReturnType<typeof isoTerminal3D>

export function isoTerminal3D(id: TerminalId, sh: TerminalShape, ink: InkFn, getPrefs: () => DesignPrefs, opt: Options = {}) {
  const T = TERMINALS[id]
  const F = T.floors
  const n = F.length
  const roof = opt.roof ?? 30
  const base = opt.base ?? 70
  const thick = 5
  const group = new THREE.Group()
  group.name = `iso3d-${id}`
  const disposables: { dispose(): void }[] = []
  const own = <O extends { dispose(): void }>(o: O) => (disposables.push(o), o)
  const P = (p: Pt, h: number) => new THREE.Vector3(p[0], h, -p[1])

  // ---------------------------------------------------------------- 층판에 붙일 평면도
  const all = [...sh.rings.flat(), ...(sh.gtc ? sh.gtc.flat() : [])]
  const x0 = Math.min(...all.map((p) => p[0])) - 10
  const x1 = Math.max(...all.map((p) => p[0])) + 10
  const y0 = Math.min(...all.map((p) => p[1])) - 10
  const y1 = Math.max(...all.map((p) => p[1])) + 10
  const W = x1 - x0
  const H = y1 - y0
  const gap = opt.gap ?? Math.max(70, Math.round(Math.max(W, H) * 0.13))
  const levelY = (i: number) => base + i * gap
  const px = Math.min(2048 / W, 2048 / H, 2) // 미터당 픽셀 (긴 변 ≤ 2048px)
  const cw = Math.ceil(W * px)
  const ch = Math.ceil(H * px)
  const toPx = ([x, y]: Pt): Pt => [(x - x0) * px, (y1 - y) * px]
  const pathOf = (g: CanvasRenderingContext2D, rings: Pt[][]) => {
    g.beginPath()
    for (const R of rings)
      R.forEach((p, j) => {
        const [a, b] = toPx(p)
        if (j) g.lineTo(a, b)
        else g.moveTo(a, b)
      })
    g.closePath()
  }
  const linePath = (g: CanvasRenderingContext2D, L: Pt[]) => {
    g.beginPath()
    L.forEach((p, j) => {
      const [a, b] = toPx(p)
      if (j) g.lineTo(a, b)
      else g.moveTo(a, b)
    })
  }
  const band = [...offsetLine(sh.hall, -8), ...offsetLine(sh.hall, 150).reverse()] // 출국장 경계선 육지 쪽의 일반지역 띠

  function paintPlate(f: FloorInfo) {
    const cv = document.createElement('canvas')
    cv.width = cw
    cv.height = ch
    const g = cv.getContext('2d')!
    g.fillStyle = C.slab
    pathOf(g, sh.rings)
    g.fill('evenodd')
    if (f.zone === 'gtc' && sh.gtc) {
      pathOf(g, sh.gtc)
      g.fill('evenodd')
      g.fillStyle = C.zone
      g.globalAlpha = 0.85
      pathOf(g, sh.gtc)
      g.fill('evenodd')
      g.globalAlpha = 1
    }
    if (f.zone === 'land' || f.zone === 'gtc') {
      g.save()
      pathOf(g, sh.rings)
      g.clip('evenodd')
      g.fillStyle = C.zone
      g.globalAlpha = 0.85
      linePath(g, band)
      g.closePath()
      g.fill()
      g.restore()
    }
    if (f.zone === 'staff') {
      // 빗금: 통로·사무 구역
      g.save()
      pathOf(g, sh.rings)
      g.clip('evenodd')
      g.strokeStyle = C.hatch
      g.lineWidth = Math.max(1, 1.4 * px)
      g.globalAlpha = 0.7
      const step = 9 * px
      g.beginPath()
      for (let k = -ch; k < cw + ch; k += step) {
        g.moveTo(k, 0)
        g.lineTo(k - ch * 0.7, ch)
      }
      g.stroke()
      g.restore()
    }
    if (f.halls) {
      // 출국장 경계선(보안검색 라인)
      g.strokeStyle = C.hall
      g.lineWidth = 2.4 * px
      g.setLineDash([7 * px, 5 * px])
      linePath(g, sh.hall)
      g.stroke()
      g.setLineDash([])
    }
    if (f.id === '3F') {
      g.fillStyle = C.gate
      for (const q of sh.gates) {
        const [a, b] = toPx(q.p)
        g.beginPath()
        g.arc(a, b, 3.2 * px, 0, Math.PI * 2)
        g.fill()
      }
    }
    g.strokeStyle = '#616161'
    g.lineWidth = 1.6 * px
    pathOf(g, sh.rings)
    g.stroke()
    if (f.zone === 'gtc' && sh.gtc) {
      pathOf(g, sh.gtc)
      g.stroke()
    }
    const tx = own(new THREE.CanvasTexture(cv))
    tx.colorSpace = THREE.SRGBColorSpace
    tx.anisotropy = 8
    return tx
  }

  // ---------------------------------------------------------------- 층판
  const shapesOf = (rings: Pt[][]) => {
    const outer: { R: Pt[] }[] = []
    const holes: { R: Pt[]; host: Pt[] }[] = []
    for (const R of rings) {
      const host = rings.find((Q) => Q !== R && Math.abs(ringArea(Q)) > Math.abs(ringArea(R)) && inPoly(Q, ...R[0]))
      if (host) holes.push({ R, host })
      else outer.push({ R })
    }
    return outer.map(({ R }) => {
      const s = new THREE.Shape(R.map(([x, y]) => new THREE.Vector2(x, y)))
      for (const h of holes) if (h.host === R) s.holes.push(new THREE.Path(h.R.map(([x, y]) => new THREE.Vector2(x, y))))
      return s
    })
  }
  function slabGeo(rings: Pt[][]) {
    const geo = new THREE.ExtrudeGeometry(shapesOf(rings), { depth: thick, bevelEnabled: false, curveSegments: 1 })
    const pos = geo.attributes.position
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - x0) / W, (pos.getY(i) - y0) / H)
    geo.rotateX(-Math.PI / 2) // 평면 (x, y) 를 위로 돌출 → (x, z, −y)
    return own(geo)
  }
  const sideMat = own(new THREE.MeshStandardMaterial({ color: C.side, roughness: 0.85, transparent: true }))
  const mainGeo = slabGeo(sh.rings)
  const gtcGeo = sh.gtc ? slabGeo(sh.gtc) : null
  const prefs0 = getPrefs()
  const plates: Plate[] = F.map((f, i) => {
    const g = new THREE.Group()
    g.name = f.id
    g.userData.floor = f.id
    const cap = own(new THREE.MeshStandardMaterial({ map: paintPlate(f), roughness: 0.9, transparent: true }))
    const side = own(sideMat.clone())
    const mats = [cap, side]
    const add = (geo: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(geo, mats)
      m.userData.floor = f.id
      m.castShadow = m.receiveShadow = true
      g.add(m)
    }
    add(mainGeo)
    if (f.zone === 'gtc' && gtcGeo) add(gtcGeo)
    const edgeMat = own(new THREE.LineBasicMaterial({ color: C.edge, transparent: true }))
    const outlines = [...sh.rings, ...(f.zone === 'gtc' && sh.gtc ? sh.gtc : [])]
    const stroke = ink(strokes(outlines.map((r) => r.flat()), thick + 0.5, true), prefs0.floor[1], prefs0.floor[0], 1, false)
    own(stroke.geometry)
    own(stroke.material)
    stroke.renderOrder = 4
    g.add(stroke)
    group.add(g)
    return { f, i, g, stroke, mats: [cap, side, edgeMat], y: levelY(i) }
  })

  // ---------------------------------------------------------------- 모서리 기둥 (점선, 땅에서 맨 위 층까지)
  const corners = (() => {
    const pts = sh.rings.flat()
    const c = mean(pts)
    const far = (d: Pt) => pts.reduce((b, p) => ((p[0] - c[0]) * d[0] + (p[1] - c[1]) * d[1] > (b[0] - c[0]) * d[0] + (b[1] - c[1]) * d[1] ? p : b))
    return [far([1, 0]), far([-1, 0]), far([0, 1]), far([0, -1])]
  })()
  const postMat = own(new THREE.LineDashedMaterial({ color: C.post, dashSize: 6, gapSize: 5, transparent: true, opacity: 0 }))
  for (const p of corners) {
    const l = new THREE.Line(own(new THREE.BufferGeometry().setFromPoints([P(p, 0), P(p, levelY(n - 1))])), postMat)
    l.computeLineDistances()
    group.add(l)
  }

  const viewTh = Math.atan2(sh.land[1], sh.land[0]) - 0.6

  // ---------------------------------------------------------------- 상태: 여는 중 · 닫는 중 · 강조한 층
  let t0 = 0
  let from = 0
  let to = 0
  let done: (() => void) | null = null
  let focus: string | null = null
  const DUR = 900
  const STAG = 110
  let k = 0 // 0 닫힘 … 1 열림

  function place(now: number) {
    const prefs = getPrefs()
    const span = DUR + STAG * (n - 1)
    const e = clamp((now - t0) / span, 0, 1)
    const opening = to > from
    k = from + (to - from) * e
    for (const pl of plates) {
      const local = clamp((now - t0 - STAG * (opening ? pl.i : n - 1 - pl.i)) / DUR, 0, 1)
      const u = opening ? easeOut(local) : 1 - easeIn(local)
      const s = from + (to - from) * (opening ? u : 1 - u)
      pl.g.position.y = roof - thick + (pl.y - roof + thick) * s
      const lit = !focus || focus === pl.f.id
      const a = s * (lit ? 1 : prefs.dim / 100)
      for (const m of pl.mats) {
        m.opacity = m === pl.mats[0] ? a : (m as THREE.LineBasicMaterial).isLineBasicMaterial ? (lit ? a : s * 0.46) : a * 0.95
        m.depthWrite = a > 0.6
      }
      pl.stroke.visible = prefs.floor[0] > 0
      pl.stroke.material.uniforms.alphaInk.value = lit ? a : s * Math.min(1, (prefs.dim / 100) * 1.6)
      pl.g.visible = s > 0.01
    }
    postMat.opacity = 0.55 * k
    if (e >= 1 && done) {
      const d = done
      done = null
      d()
    }
  }
  const go = (target: number) =>
    new Promise<void>((res) => {
      from = k
      to = target
      t0 = performance.now()
      done = res
    })

  return {
    group,
    id,
    restyle() {
      for (const pl of plates) configureStroke(pl.stroke, getPrefs().floor)
    },
    /** 마우스를 올린 층만 강조 색으로 */
    tint(name: string | null) {
      const prefs = getPrefs()
      for (const pl of plates) {
        const over = pl.f.id === name
        pl.stroke.material.uniforms.tone.value.set(over ? prefs.accent : prefs.floor[1])
        ;(pl.mats[0] as THREE.MeshStandardMaterial).color.set(over ? prefs.hover : 0xffffff)
      }
    },
    open: () => go(1),
    close: () => go(0),
    update: (now: number) => place(now),
    /** 한 층만 밝히고 나머지는 흐리게. null 이면 모두 밝게. */
    setFloor(f: string | null) {
      focus = F.some((x) => x.id === f) ? f : null
      place(performance.now())
      return focus
    },
    get floor() {
      return focus
    },
    /** 광선 아래의 층 id */
    pick(ray: THREE.Raycaster): string | null {
      const hit = ray
        .intersectObjects(plates.map((p) => p.g), true)
        .find((h) => (h.object as THREE.Mesh).isMesh && h.object.userData.floor && ((h.object as THREE.Mesh).material as THREE.Material[])[0]?.opacity !== 0)
      return hit?.object.userData.floor || null
    },
    /** 카메라가 볼 위치: 중심, 크기, 시선 (육지 쪽에서 조금 돌려 38° 위) */
    frame() {
      const center = new THREE.Vector3((x0 + x1) / 2, (roof + levelY(n - 1)) / 2, -(y0 + y1) / 2)
      const el = (38 * Math.PI) / 180
      const view = new THREE.Vector3(Math.cos(viewTh) * Math.cos(el), Math.sin(el), -Math.sin(viewTh) * Math.cos(el))
      return { center, radius: Math.hypot(W, H, levelY(n - 1)) / 2, view }
    },
    dispose() {
      group.parent?.remove(group)
      for (const d of disposables) d.dispose()
    },
  }
}
