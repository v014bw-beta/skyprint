import { useEffect, useMemo, useState } from 'react'
import { fetchDepartureCrowd } from '../../api/airport'
import type { DepartureCrowd, HallHour } from '../../api/airport'
import HallTable from './HallTable'
import QueueBars from './QueueBars'
import TerminalMap from './TerminalMap'
import { TERMINAL, hourLabel } from './theme'
import './airport.css'

const SOURCE_LABEL = {
  live: { text: '라이브', cls: 'badge live' },
  snapshot: { text: '스냅샷', cls: 'badge snapshot' },
  sample: { text: '가상 샘플 데이터', cls: 'badge sample' },
} as const

const REFRESH_MS = 5 * 60 * 1000

const kstHour = () =>
  Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Seoul' }).format(new Date()))

export default function AirportPage() {
  const [capacityScale, setCapacityScale] = useState(1)
  const [data, setData] = useState<DepartureCrowd | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hour, setHour] = useState(kstHour)
  const [selectedHall, setSelectedHall] = useState<string | null>(null)

  // 실시간: 오늘 데이터만, 5분마다 다시 받고 현재 시각(KST)을 갱신
  useEffect(() => {
    let alive = true
    const load = () => {
      setHour(kstHour())
      fetchDepartureCrowd(0, capacityScale)
        .then((d) => {
          if (!alive) return
          setData(d)
          setError(null)
        })
        .catch((e: Error) => alive && setError(e.message))
    }
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [capacityScale])

  const atHour = useMemo(() => {
    const m = new Map<string, HallHour>()
    data?.hours.filter((d) => d.hour === hour).forEach((d) => m.set(d.hall_id, d))
    return m
  }, [data, hour])

  if (error) return <main className="airport"><p className="error">데이터를 불러오지 못했습니다: {error}</p></main>
  if (!data) return <main className="airport"><p className="loading">불러오는 중…</p></main>

  const src = SOURCE_LABEL[data.source]
  const halls = data.halls.filter((h) => h.terminal === TERMINAL)
  const shared = { halls, atHour, selectedHall, onSelectHall: setSelectedHall }

  return (
    <main className="airport">
      <header className="airport-header">
        <div>
          <p className="role-tag">공항</p>
          <h1>
            인천국제공항 제1여객터미널 출국장 혼잡도 <span className="now">{hourLabel(hour)} 현재</span>
          </h1>
          <p className="caption">예상치이며 실제와 다를 수 있음 · 출처: 인천국제공항공사 승객예고(출·입국장별)</p>
        </div>
        <div className="controls">
          <span className="badge assumed" title="처리량은 공식 수치가 아닌 가정값">가정 처리량</span>
          <label className="scale">
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={capacityScale}
              onChange={(e) => setCapacityScale(Number(e.target.value))}
              aria-label="출국장 처리량 배율"
            />
            <b>{capacityScale.toFixed(1)}×</b>
          </label>
          <span className={src.cls} title={data.error ?? undefined}>{src.text}</span>
        </div>
      </header>

      <section className="card map-card">
        <h2>출국 동선 · 터미널 도면 <small>진할수록 처리량에 가까움 · 혼잡지수 = 예상 승객 ÷ 처리량 · ▲ = 대기 발생</small></h2>
        <TerminalMap {...shared} />
      </section>

      <section className="card table-card">
        <h2>출국장 혼잡도 히트맵 <small>진할수록 붐빔 · 칸 = 혼잡지수 / 예상 승객 · ▲ = 대기 발생</small></h2>
        <HallTable {...shared} />
      </section>

      <section className="card bar-card">
        <h2>출국장 대기인원 · 예상 대기시간 <small>대기인원 = 처리량을 넘어 밀린 승객 · 대기시간 = 대기인원 ÷ 처리량 × 60</small></h2>
        <div className="chart-fill">
          <QueueBars {...shared} />
        </div>
      </section>
    </main>
  )
}
