/**
 * 터미널 층 정보와, 지도 자료에서 층 모형의 평면 모양을 만드는 함수 (시안 isofloors 그대로).
 * 좌표는 geo.json 과 같은 평면 미터.
 */
import type { FlatRing, Geo } from '../../../../data/icn'

export type Pt = [number, number]
export type TerminalId = 'ICN-T1' | 'ICN-T2'

export interface FloorInfo {
  id: string
  title: string
  zone?: 'gtc' | 'land' | 'staff'
  halls?: number
  items: string[]
}

export interface TerminalInfo {
  key: 'T1' | 'T2'
  name: string
  gates: [number, number]
  floors: FloorInfo[]
}

/** 출국장 경계선(보안검색 라인)과 육지 쪽 기준점 */
const HALL: Record<'T1' | 'T2', Pt[]> = {
  T1: [[1215, -1108], [1125, -1123], [1050, -1142], [975, -1173], [906, -1216], [850, -1266], [806, -1328], [775, -1403], [760, -1480]],
  T2: [[-735, 780], [-585, 885], [-430, 994]],
}
const LANDSIDE: Record<'T1' | 'T2', Pt> = { T1: [1010, -1420], T2: [-760, 1010] }

export const TERMINALS: Record<TerminalId, TerminalInfo> = {
  'ICN-T1': {
    key: 'T1',
    name: '인천 제1여객터미널',
    gates: [1, 50],
    floors: [
      { id: 'B1', title: '교통센터 연결', zone: 'gtc', items: ['교통센터: 철도대합실·단기주차장', '푸드코트·전문식당가', '탑승동 셔틀트레인(면세지역)'] },
      { id: '1F', title: '도착층(입국장)', zone: 'land', items: ['입국장 A~F', '리무진버스·렌터카', '수하물 찾기·세관(면세지역)'] },
      { id: '2F', title: '도착 통로·환승', zone: 'staff', items: ['도착 승객 검역·입국심사', '환승 보안검색', '항공사 사무실(일반지역)'] },
      { id: '3F', title: '출발층(출국장)', zone: 'land', halls: 6, items: ['체크인 카운터 A~N(동편이 A)', '출국장 1~6 → 면세구역', '탑승구 1~50(탑승동은 셔틀트레인)'] },
      { id: '4F', title: '식당가·라운지', items: ['전문식당가(일반지역)', '라운지·환승호텔(면세지역)'] },
    ],
  },
  'ICN-T2': {
    key: 'T2',
    name: '인천 제2여객터미널',
    gates: [200, 299],
    floors: [
      { id: 'B1', title: '교통센터 연결', zone: 'gtc', items: ['교통센터: 버스터미널·철도대합실', '단기주차장·푸드코트', '전문식당가·약국'] },
      { id: '1F', title: '도착층(입국장)', zone: 'land', items: ['입국장 A·B', '수하물 찾기·세관(면세지역)'] },
      { id: '2F', title: '도착 통로·환승', zone: 'staff', items: ['도착 승객 검역·입국심사', '환승 보안검색', '정부종합행정센터'] },
      { id: '3F', title: '출발층(출국장)', zone: 'land', halls: 2, items: ['체크인 카운터 A~N(서편이 A)', '출국장 1·2 → 면세구역', '탑승구(200번대)'] },
      { id: '4F', title: '식당가·라운지', items: ['전문식당가(일반지역)', '라운지·환승호텔(면세지역)'] },
      { id: '5F', title: '전망대', items: ['인천공항 홍보전망대'] },
    ],
  },
}

export const ring = (flat: FlatRing): Pt[] => {
  const P: Pt[] = []
  for (let i = 0; i + 1 < flat.length; i += 2) P.push([flat[i], flat[i + 1]])
  return P
}
export const mean = (pts: Pt[]): Pt => {
  let x = 0
  let y = 0
  for (const [a, b] of pts) {
    x += a
    y += b
  }
  return [x / pts.length, y / pts.length]
}
const norm = ([x, y]: Pt): Pt => {
  const l = Math.hypot(x, y) || 1
  return [x / l, y / l]
}
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const inPoly = (r: Pt[], x: number, y: number) => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i]
    const [xj, yj] = r[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

/** 선을 따라 비율 f 지점의 위치와 그 지점의 방향 */
function along(L: Pt[], f: number): { p: Pt; d: Pt } {
  const seg: number[] = []
  let tot = 0
  for (let i = 1; i < L.length; i++) {
    const d = dist(L[i], L[i - 1])
    seg.push(d)
    tot += d
  }
  let s = Math.max(0, Math.min(1, f)) * tot
  for (let i = 0; i < seg.length; i++) {
    if (s <= seg[i] || i === seg.length - 1) {
      const t = seg[i] ? Math.min(1, s / seg[i]) : 0
      const a = L[i]
      const b = L[i + 1]
      return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d: norm([b[0] - a[0], b[1] - a[1]]) }
    }
    s -= seg[i]
  }
  return { p: L[0], d: [1, 0] }
}

/** 선을 옆으로 d 미터 평행 이동 (+ 는 진행 방향 왼쪽) */
export function offsetLine(L: Pt[], d: number): Pt[] {
  return L.map((p, i) => {
    const a = L[Math.max(0, i - 1)]
    const b = L[Math.min(L.length - 1, i + 1)]
    const [tx, ty] = norm([b[0] - a[0], b[1] - a[1]])
    return [p[0] - ty * d, p[1] + tx * d]
  })
}

export interface TerminalShape {
  rings: Pt[][]
  c: Pt
  land: Pt
  landPt: Pt
  /** 출국장 경계선, + 평행이동이 육지 쪽이 되도록 방향을 맞춘 것 */
  hall: Pt[]
  gtc: Pt[][] | null
  gates: { k: string; p: Pt }[]
}

/** 지도 자료에서 터미널 층 모형의 재료: 외곽 링, 육지 방향, 출국장 경계선, 앞의 교통센터, 탑승구 */
export function shapeFrom(id: TerminalId, G: Geo): TerminalShape {
  const T = TERMINALS[id]
  const gates = Object.entries(G.gates || {})
    .filter(([k]) => /^\d+$/.test(k) && +k >= T.gates[0] && +k <= T.gates[1])
    .map(([k, p]) => ({ k, p: p as Pt }))
  const rings = G.terminals[T.key].p.map(ring)
  const c = mean(rings.flat())
  const landPt = LANDSIDE[T.key]
  const b = G.buildings.find((b) => b.p.some((r) => inPoly(ring(r), ...landPt)))
  const gtc = b ? b.p.map(ring) : null
  const hall = HALL[T.key].slice()
  {
    const m = along(hall, 0.5)
    const q: Pt = [m.p[0] - m.d[1] * 10, m.p[1] + m.d[0] * 10]
    if (dist(q, landPt) > dist(m.p, landPt)) hall.reverse()
  }
  const { d } = along(hall, 0.5)
  return { rings, c, land: [-d[1], d[0]], landPt, hall, gtc, gates }
}
