import type { Hall, HallHour } from '../../api/airport'
import { SCALE_MAX, SCALE_MIN, congestionColor, hasQueue, inkOn } from './theme'

interface Props {
  halls: Hall[]
  atHour: Map<string, HallHour>
  selectedHall: string | null
  onSelectHall: (id: string | null) => void
}

/** 출국장 1행 히트맵 — 칸 진하기(투명도) = 현재 시각 혼잡지수 */
export default function HallTable({ halls, atHour, selectedHall, onSelectHall }: Props) {
  const mid = (SCALE_MIN + SCALE_MAX) / 2
  return (
    <div className="heat">
      <table className="hall-table">
        <tbody>
          <tr>
            {halls.map((h) => {
              const d = atHour.get(h.id)
              const ci = d?.congestion_index ?? 0
              const fill = congestionColor(ci)
              const sel = h.id === selectedHall
              return (
                <td
                  key={h.id}
                  style={{ background: fill, color: inkOn(fill) }}
                  className={sel ? 'selected' : undefined}
                  onClick={() => onSelectHall(sel ? null : h.id)}
                  title={`${h.name}\n예상 승객 ${d?.expected_pax ?? 0}명 / 처리량 ${Math.round(h.capacity)}명·시\n혼잡지수 ${ci.toFixed(2)} · 대기 ${d?.queue_pax ?? 0}명`}
                >
                  <span className="cell-name">{h.name.replace(/^T\d /, '')}</span>
                  <b>{hasQueue(d) ? '▲ ' : ''}{ci.toFixed(2)}</b>
                  <span>{(d?.expected_pax ?? 0).toLocaleString()}명</span>
                </td>
              )
            })}
          </tr>
        </tbody>
      </table>
      <div className="heat-legend" aria-hidden="true">
        <span>한산</span>
        <div className="heat-ramp">
          <div className="heat-bar" />
          <div className="heat-ticks">
            <span>≤{SCALE_MIN.toFixed(1)}</span>
            <span>{mid.toFixed(2)}</span>
            <span>≥{SCALE_MAX.toFixed(1)}</span>
          </div>
        </div>
        <span>혼잡</span>
        <small>혼잡지수 (예상 승객 ÷ 처리량)</small>
      </div>
    </div>
  )
}
