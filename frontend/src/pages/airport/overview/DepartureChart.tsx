import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { departureForecast } from '../../../data/icn'
import { CAPACITY, DAY, fmt, hourRange } from './model'

/** x: 시간 → svg 좌표, y: 명 → svg 좌표 (viewBox 0 -20 500 258) */
const x = (i: number) => 48 + 18 * i
const y = (n: number) => 204 - n * 0.018

/**
 * 시간대별 예상 출국 여객 (T1+T2 합계, 계단선).
 * 가정 용량(8,000명/시간)을 넘는 앞으로의 시간은 넘친 만큼 붉게, 현재 시각은 파란 세로선.
 * 마우스·터치로 끌거나 ←→ 키로 시간대를 고르면 아래에 T1·T2 내역이 나온다.
 */
export default function DepartureChart({ clock }: { clock: number }) {
  const [h, setH] = useState(7)
  const [active, setActive] = useState(false)
  const a = departureForecast[DAY * 2]
  const b = departureForecast[DAY * 2 + 1]
  const v = a.map((n, i) => n + b[i])
  const elapsed = clock // 시연: 선택한 시각 (12.05 0시부터 지난 시간)
  const today = elapsed >= 0 && elapsed < 24
  const warn = (n: number, i: number) => n > CAPACITY && i + 1 > elapsed
  const exceeded = v.some(warn)
  const excess = warn(v[h], h) ? v[h] - CAPACITY : 0
  const path = `M48 ${y(v[0])}${v.map((n, i) => ` H${x(i)} V${y(n)} h18`).join('')}`
  const tipX = x(h) > 270 ? x(h) - 134 : x(h) + 26
  const select = (i: number) => {
    setActive(true)
    setH(Math.min(23, Math.max(0, i)))
  }
  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    if (e.type === 'pointermove' && e.pointerType === 'touch' && !e.buttons) return
    const r = e.currentTarget.getBoundingClientRect()
    select(Math.floor((((e.clientX - r.left) * 500) / r.width - 48) / 18))
  }
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    select(h + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1))
  }
  const minutes = Math.floor(elapsed * 60)
  const pos = x(elapsed)
  const label = Math.max(74, Math.min(468, pos))

  return (
    <section className="chart">
      <div className="row">
        <h2>시간대별 예상 출국 여객</h2>
        <small>12.05 · T1 + T2 · 명/시간</small>
      </div>
      <svg
        viewBox="0 -20 500 258"
        tabIndex={0}
        role="slider"
        aria-label="출국 시간대"
        aria-valuemin={0}
        aria-valuemax={23}
        aria-valuenow={h}
        aria-valuetext={`${hourRange(h)} ${v[h]}명${excess > 0 ? ` ${excess}명 초과` : ''}`}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        onKeyDown={onKey}
      >
        {[0, 2000, 4000, 6000, 8000, 10000].map((n) => (
          <g key={n}>
            <path stroke="#dce6e7" d={`M48 ${y(n)}h432`} />
            <text x="42" y={y(n) + 4} textAnchor="end">{fmt(n)}</text>
          </g>
        ))}
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((i) => (
          <text key={i} x={x(i)} y="226" textAnchor="middle">{String(i).padStart(2, '0')}시</text>
        ))}
        <path fill="#d8eeeb" d={`${path} V204 H48 Z`} />
        <path stroke="#0f6e68" fill="none" strokeWidth="2.5" d={path} />
        {v.map((n, i) => (warn(n, i) ? <rect key={i} fill="#d65732" x={x(i)} width="18" y={y(n)} height={y(CAPACITY) - y(n)} /> : null))}
        <path stroke={exceeded ? '#b34221' : '#939fa6'} strokeDasharray="5 4" strokeWidth="1.5" d={`M48 ${y(CAPACITY)}h432`} />
        <text x="478" y="50" textAnchor="end" style={{ fill: '#63717a' }}>가정 용량 8,000명/시간</text>
        {today && (
          <g>
            <path stroke="#255dc1" strokeWidth="2" d={`M${pos} 7V204`} />
            <rect x={label - 27} y="-16" width="54" height="23" rx="6" fill="#255dc1" />
            <text x={label} y="0" textAnchor="middle" style={{ fill: 'white', fontWeight: 600 }}>
              {String(Math.floor(minutes / 60)).padStart(2, '0')}:{String(minutes % 60).padStart(2, '0')}
            </text>
          </g>
        )}
        {active && <path stroke="#43525e" strokeDasharray="3 3" d={`M${x(h) + 9} 24V204`} />}
        <circle cx={x(h) + 9} cy={y(v[h])} r="5" fill={excess > 0 ? '#b34221' : '#0f6e68'} stroke="white" strokeWidth="2" />
        {active && excess > 0 && (
          <g pointerEvents="none" transform={`translate(${tipX} 6)`}>
            <rect width="126" height="50" rx="8" fill="#16222c" />
            <text x="63" y="19" textAnchor="middle" style={{ fill: 'white' }}>{hourRange(h)}</text>
            <text x="63" y="39" textAnchor="middle" style={{ fill: '#ffab93', fontWeight: 700 }}>{fmt(excess)}명 초과</text>
          </g>
        )}
      </svg>
      <output>
        {hourRange(h)}　<strong>{fmt(v[h])}명</strong>　　T1　{fmt(a[h])}명　 ·　 T2　{fmt(b[h])}명
      </output>
    </section>
  )
}
