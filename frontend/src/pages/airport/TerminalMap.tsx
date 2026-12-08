import type { Hall, HallHour } from '../../api/airport'
import { AIRPORT, HIGHLIGHT, INK, INK_MUTED, congestionColor, hasQueue, inkOn } from './theme'

/*
 * T1 출국 동선 모식도 — 아래(육측)에서 위(에어사이드)로 흐른다.
 *   진입(철도·버스·자가용) → 3층 출발층 도로 → 체크인 카운터 → 출국장(보안검색·출국심사) → 면세구역·탑승구
 * 카운터·출국장 위치는 대략적인 배치다(실측 아님).
 */

const W = 1200
const HALL_W = 150
const HALL_X0 = 140 // 첫 출국장 중심
const HALL_GAP = 184
const Y = {
  airside: 10,
  airsideH: 46,
  hall: 86,
  hallH: 72,
  counter: 238,
  counterH: 30,
  building: 70,
  buildingBottom: 292,
  road: 306,
  roadH: 26,
  entry: 360,
}
// 출국장 n 앞의 카운터 두 줄 (I 는 없음)
const COUNTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M']

const ENTRIES = [
  { x: 220, title: '공항버스 · 리무진', sub: '출발층 도로 하차' },
  { x: 600, title: '공항철도 · 자기부상', sub: '교통센터 → 연결통로 → 3층' },
  { x: 980, title: '택시 · 자가용', sub: '출발층 도로 하차 · 단기주차장' },
]

interface Props {
  halls: Hall[]
  atHour: Map<string, HallHour>
  selectedHall: string | null
  onSelectHall: (id: string | null) => void
}

const hallCenter = (i: number) => HALL_X0 + i * HALL_GAP

export default function TerminalMap({ halls, atHour, selectedHall, onSelectHall }: Props) {
  const maxPax = Math.max(1, ...halls.map((h) => atHour.get(h.id)?.expected_pax ?? 0))
  const toggle = (id: string) => onSelectHall(selectedHall === id ? null : id)

  return (
    <svg
      viewBox={`0 0 ${W} 430`}
      className="terminal-map"
      role="group"
      aria-label="인천공항 제1여객터미널 출국 동선과 출국장 혼잡도 모식도"
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill={INK_MUTED} />
        </marker>
      </defs>

      {/* 에어사이드 */}
      <rect x={20} y={Y.airside} width={W - 40} height={Y.airsideH} rx={10} className="zone airside" />
      <text x={36} y={Y.airside + 29} className="zone-label">에어사이드 · 면세구역 · 탑승구 1–50</text>
      <text x={W - 36} y={Y.airside + 29} textAnchor="end" className="zone-sub">탑승동(101–132)행 셔틀트레인 →</text>

      {/* 여객터미널 3층 */}
      <rect x={20} y={Y.building} width={W - 40} height={Y.buildingBottom - Y.building} rx={14} className="building" />
      <text x={36} y={Y.counter + Y.counterH + 18} className="zone-sub">3층 출발층 · 체크인 카운터 A–M</text>

      {/* 체크인 카운터 */}
      {COUNTERS.map((c, k) => {
        const i = Math.floor(k / 2)
        const cx = hallCenter(i) + (k % 2 === 0 ? -42 : 42)
        return (
          <g key={c}>
            <rect x={cx - 34} y={Y.counter} width={68} height={Y.counterH} rx={5} className="counter" />
            <text x={cx} y={Y.counter + 20} textAnchor="middle" className="counter-label">{c}</text>
          </g>
        )
      })}

      {/* 카운터 → 출국장 유입 (폭 ∝ 예상 승객) */}
      {halls.map((h, i) => {
        const d = atHour.get(h.id)
        const pax = d?.expected_pax ?? 0
        const cx = hallCenter(i)
        const top = 10 + (pax / maxPax) * 46
        const bottom = top * 1.7
        const y1 = Y.counter - 4
        const y0 = Y.hall + Y.hallH + 4
        const sel = selectedHall === h.id
        return (
          <g key={`in-${h.id}`} className="inflow" onClick={() => toggle(h.id)}>
            <path
              d={`M${cx - bottom / 2} ${y1} L${cx - top / 2} ${y0} L${cx + top / 2} ${y0} L${cx + bottom / 2} ${y1} Z`}
              fill={AIRPORT}
              fillOpacity={sel ? 0.45 : 0.22}
              stroke={sel ? HIGHLIGHT : 'none'}
              strokeWidth={1.5}
            />
            <text x={cx} y={(y0 + y1) / 2 + 5} textAnchor="middle" className="inflow-label">
              {pax.toLocaleString()}명/시
            </text>
          </g>
        )
      })}

      {/* 출국장 → 에어사이드 */}
      {halls.map((h, i) => (
        <line
          key={`out-${h.id}`}
          x1={hallCenter(i)}
          y1={Y.hall - 2}
          x2={hallCenter(i)}
          y2={Y.airside + Y.airsideH + 4}
          stroke={INK_MUTED}
          strokeWidth={1.5}
          markerEnd="url(#arrow)"
        />
      ))}

      {/* 출국장 */}
      {halls.map((h, i) => {
        const d = atHour.get(h.id)
        const ci = d?.congestion_index ?? 0
        const fill = congestionColor(ci)
        const ink = inkOn(fill)
        const queued = hasQueue(d)
        const sel = selectedHall === h.id
        const x = hallCenter(i) - HALL_W / 2
        return (
          <g
            key={h.id}
            className="hall"
            role="button"
            tabIndex={0}
            aria-pressed={sel}
            aria-label={`${h.name}: 예상 ${d?.expected_pax ?? 0}명, 혼잡지수 ${ci.toFixed(2)}${queued ? `, 대기 ${d?.queue_pax}명` : ''}`}
            onClick={() => toggle(h.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') toggle(h.id)
            }}
          >
            <title>{`${h.name}\n예상 승객 ${d?.expected_pax ?? 0}명 / 처리량 ${Math.round(h.capacity)}명·시\n혼잡지수 ${ci.toFixed(2)} · 대기 ${d?.queue_pax ?? 0}명`}</title>
            <rect
              x={x}
              y={Y.hall}
              width={HALL_W}
              height={Y.hallH}
              rx={8}
              fill={fill}
              stroke={sel ? HIGHLIGHT : '#fff'}
              strokeWidth={sel ? 3.5 : 2}
            />
            <text x={x + HALL_W / 2} y={Y.hall + 30} textAnchor="middle" fill={ink} className="hall-name">
              {queued ? '▲ ' : ''}출국장 {i + 1}
            </text>
            <text x={x + HALL_W / 2} y={Y.hall + 54} textAnchor="middle" fill={ink} className="hall-value">
              {ci.toFixed(2)}
            </text>
          </g>
        )
      })}

      {/* 출발층 도로 */}
      <rect x={20} y={Y.road} width={W - 40} height={Y.roadH} rx={6} className="road" />
      <text x={36} y={Y.road + 18} className="road-label">3층 출발층 도로 (커브사이드)</text>

      {/* 진입 경로 */}
      {ENTRIES.map((e) => (
        <g key={e.title}>
          <line
            x1={e.x}
            y1={Y.entry - 4}
            x2={e.x}
            y2={Y.buildingBottom + 2}
            stroke={INK_MUTED}
            strokeWidth={2}
            strokeDasharray={e.title.startsWith('공항철도') ? '6 4' : undefined}
            markerEnd="url(#arrow)"
          />
          <text x={e.x} y={Y.entry + 20} textAnchor="middle" className="entry-title" fill={INK}>{e.title}</text>
          <text x={e.x} y={Y.entry + 42} textAnchor="middle" className="entry-sub">{e.sub}</text>
        </g>
      ))}
      <text x={W - 24} y={424} textAnchor="end" className="map-note">
        출국장 = 보안검색·출국심사 · 띠 폭 = 시간당 예상 유입 · 모식도(카운터·출국장 배치는 대략적)
      </text>
    </svg>
  )
}
