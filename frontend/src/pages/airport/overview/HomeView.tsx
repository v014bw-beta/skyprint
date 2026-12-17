import type { ReactNode } from 'react'
import { CLOCK_OPTIONS, fmt, level, type TermKey, type TermStats } from './model'
import DepartureChart from './DepartureChart'

interface Props {
  clock: number
  onClock: (v: number) => void
  stats: TermStats[]
  stamps: string
  status: string
  hoverTerm: string | null
  onCardHover: (k: TermKey | null) => void
  onCardOpen: (k: TermKey) => void
  openBox: (title: string, body: ReactNode) => void
}

/** 공항 개요: 예상 여객 · 운영 리스크 · 터미널별 출국장 혼잡도 · 시간대별 예상 출국 여객 */
export default function HomeView({ clock, onClock, stats, stamps, status, hoverTerm, onCardHover, onCardOpen, openBox }: Props) {
  const clockLabel = CLOCK_OPTIONS.find((o) => o.value === clock)?.label ?? ''
  const risky = clock < 9
  return (
    <div className="home">
      <div className="row">
        <h1>
          인천국제공항 <small>ICN</small>
        </h1>
        <label>
          12.05 · KST{' '}
          <select value={clock} onChange={(e) => onClock(Number(e.target.value))}>
            {CLOCK_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
      </div>

      <section>
        <div className="pair">
          <div>
            <h2>예상 총여객</h2>
            <strong>196,984</strong> 명<br />
            <small>전일 예고 대비 +2.8%</small>
          </div>
          <div>
            <h2>출국 피크</h2>
            <strong className="peak">07:00–08:00</strong>
            <small>8,493명 / 시간</small>
          </div>
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          출국 98,464명 <span>입국 98,520명</span>
        </div>
        <div className="bar" />
      </section>

      <section>
        <div className="row">
          <h2>
            운영 리스크　<small>{clockLabel} 기준 · 향후 6시간</small>
          </h2>
          <button
            type="button"
            className="extra"
            disabled={clock >= 8}
            onClick={() => openBox('추가 위험', <p>07–08시 출국 예고 8,493명 · 가정 용량보다 493명 초과</p>)}
          >
            {clock < 8 ? '주의　+1건' : clock < 9 ? '주의' : '정상'}
          </button>
        </div>
        <div className={risky ? 'alert' : 'alert calm'}>
          {risky ? (
            <>
              <div className="row">
                <b>
                  출발 지연 위험 <small>(안개)</small>
                </b>
                <span>06:00–09:00</span>
              </div>
              예상 시정 600m · T1과 T2 출발편 영향 예상
            </>
          ) : (
            <>
              <div className="row">
                <b>특이사항 없음</b>
                <span>12:00–18:00</span>
              </div>
              기상 및 수요 위험 없음
            </>
          )}
        </div>
        <small>내일 오전　05–08시 눈 예보 · 제방빙 준비 필요</small>
      </section>

      <section>
        <div className="row">
          <h2>터미널별 출국장 혼잡도</h2>
          <small>{stamps}</small>
          <small className="sync-status">{status}</small>
        </div>
        <div className="pair">
          {stats.map(({ avg, max }, i) => {
            const k: TermKey = i ? 'T2' : 'T1'
            return (
              <button
                key={k}
                type="button"
                className={hoverTerm === k ? 'term on' : 'term'}
                onClick={() => onCardOpen(k)}
                onMouseEnter={() => onCardHover(k)}
                onFocus={() => onCardHover(k)}
                onMouseLeave={() => onCardHover(null)}
                onBlur={() => onCardHover(null)}
              >
                <div className="row">
                  <b>{k}</b>
                  <span className={avg >= 30 ? 'tag hot' : 'tag'}>{level(avg)}</span>
                </div>
                <div className="row">
                  평균 대기<strong>{avg}분</strong>
                </div>
                <div className="row muted">
                  최장 · {max[0]}
                  <b className={max[1] >= 30 ? 'hot' : undefined}>{fmt(max[1])}분</b>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <DepartureChart clock={clock} />
    </div>
  )
}
