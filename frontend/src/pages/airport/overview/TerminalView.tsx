import type { KeyboardEvent } from 'react'
import type { FeedState } from '../../../api/airportFeed'
import { FEED_REPO } from '../../../api/airportFeed'
import { passengerNotice } from '../../../data/icn'
import { GRADE_LABEL, GRADE_TONE, fmt, grade, hh, type TermKey } from './model'
import NoticeHeatmap from './NoticeHeatmap'

interface Props {
  term: TermKey
  feed: FeedState
  status: string
  activeFloor: string | null
  onFloor: (f: string) => void
  onSwitch: (k: TermKey) => void
}

/** 터미널 안: 3F 출국장 혼잡도 · 1F 입국장 현황 · 시간대별 여객 예고 */
export default function TerminalView({ term, feed, status, activeFloor, onFloor, onSwitch }: Props) {
  const i = term === 'T2' ? 1 : 0
  const all = feed[i].data
  const r = all.filter((a) => a[3] === 'open' && Number.isFinite(a[1]))
  const avg = Math.round(r.reduce((n, a) => n + a[1], 0) / Math.max(1, r.length))
  const m = r.reduce((a, b) => (a[1] > b[1] ? a : b), r[0] ?? ['—', 0, 0, 'unknown'])
  const count = r.reduce((s, a) => s + a[2], 0)
  const closed = all.filter((a) => a[3] === 'inactive').map((a) => a[0])
  const unknown = all.filter((a) => a[3] === 'unknown').map((a) => a[0])
  const scale = Math.max(40, m[1])

  // 입국장: 같은 편이 여러 번 수집되면 게이트가 있는 쪽 하나만
  const unique = new Map<string, (typeof feed)[2]['data']['flights'][number]>()
  for (const f of feed[2].data.flights) {
    if (f.term !== term) continue
    const id = [f.term, f.fn, f.from, f.sta].join('|')
    if (!unique.has(id) || (!unique.get(id)!.gate && f.gate)) unique.set(id, f)
  }
  const flights = [...unique.values()]
  const groups: Record<string, { ko: number; other: number; total: number }> = {}
  for (const f of flights) {
    const g = (groups[f.hall] ??= { ko: 0, other: 0, total: 0 })
    g.ko += f.korean
    g.other += f.foreigner
    g.total += f.pax
  }
  const halls = Object.keys(groups).sort()
  const totalPax = flights.reduce((s, f) => s + f.pax, 0)
  const scaleMax = Math.max(1, ...halls.map((h) => groups[h].total))

  const notice = passengerNotice[i]
  const arrivals = Object.values(notice.arrivals)
  const hourly = Array.from({ length: 24 }, (_, h) => arrivals.reduce((n, a) => n + a[h], 0))
  const peak = Math.max(...hourly)
  const ph = hourly.indexOf(peak)

  const floorProps = (f: string) => ({
    tabIndex: 0,
    'data-f': f,
    className: activeFloor === f ? 'active' : undefined,
    onMouseEnter: () => onFloor(f),
    onFocus: () => onFloor(f),
    onClick: () => onFloor(f),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onFloor(f)
      }
    },
  })

  return (
    <div className="inside">
      <nav>
        <h1>제{i + 1}여객터미널</h1>
        <div>
          {(['T1', 'T2'] as const).map((k) => (
            <button key={k} type="button" aria-current={k === term ? 'page' : undefined} onClick={() => k !== term && onSwitch(k)}>
              {k}
            </button>
          ))}{' '}
        </div>
      </nav>

      <section {...floorProps('3F')}>
        <div className="row">
          <h2>3F　출국장 혼잡도</h2>
          <small>{feed[i].stamp} KST · 관측</small>
          <small className="sync-status">{status}</small>
        </div>
        <div className="row metrics">
          <div>
            <small>평균 대기</small>
            <strong>{avg}</strong> 분
          </div>
          <div>
            <small>최장 · {m[0]}</small>
            <strong className={m[1] >= 30 ? 'hot' : undefined}>{m[1]}</strong> 분
          </div>
          <div>
            <small>총 대기인원</small>
            <strong>{fmt(count)}</strong> 명
          </div>
        </div>
        <div className="queue">
          <table aria-label="출국장 구역별 대기 현황">
            <thead>
              <tr>
                <th>구역</th>
                <th>대기인원</th>
                <th style={{ width: '40%' }}>대기시간</th>
                <th>혼잡도</th>
              </tr>
            </thead>
            <tbody>
              {r.map(([label, n, people]) => {
                const g = grade(n)
                return (
                  <tr key={label} className={g === 3 ? 'critical' : undefined} style={{ ['--tone' as string]: GRADE_TONE[g] }}>
                    <th scope="row">{label}</th>
                    <td>{fmt(people)}명</td>
                    <td>
                      <span className="wait">
                        <span className="track">
                          <i style={{ width: `${(100 * n) / scale}%` }} />
                        </span>
                        <b>{n}분</b>
                      </span>
                    </td>
                    <td className="grade">{GRADE_LABEL[g]}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="status">
            <b>
              운영 {r.length} / {all.length}구역
            </b>
            <span>
              {[closed.length ? `미운영 ${closed.join(' · ')}` : '', unknown.length ? `운영 미확인 ${unknown.join(' · ')}` : '']
                .filter(Boolean)
                .join(' / ') || '전 구역 운영'}
            </span>
          </div>
        </div>
      </section>

      <section {...floorProps('1F')}>
        <div className="row">
          <h2>1F　입국장 현황</h2>
          <small>
            <a href={`https://github.com/${FEED_REPO}/blob/main/data/mart/arrival_hall.json`} target="_blank" rel="noopener">
              {feed[2].stamp} KST · 팀 수집 ↗
            </a>
          </small>
        </div>
        <div className="row">
          <span>
            도착편 집계　<strong>{fmt(totalPax)}</strong> 명
          </span>
          <small>조회 시각 전후 2시간 · {flights.length}편</small>
        </div>
        <table>
          <thead>
            <tr>
              <th>입국장</th>
              <th style={{ width: '30%' }}>인원 분포</th>
              <th style={{ color: '#106a66' }}>내국인</th>
              <th style={{ color: '#375db4' }}>외국인</th>
              <th>합계</th>
            </tr>
          </thead>
          <tbody>
            {halls.map((h) => {
              const g = groups[h]
              return (
                <tr key={h}>
                  <th scope="row">{h}</th>
                  <td>
                    <span className="split">
                      <i style={{ background: '#13847a', width: `${(100 * g.ko) / scaleMax}%` }} />
                      <i style={{ background: '#547acd', width: `${(100 * g.other) / scaleMax}%` }} />
                    </span>
                  </td>
                  <td>{fmt(g.ko)}</td>
                  <td>{fmt(g.other)}</td>
                  <td>
                    <b>{fmt(g.total)}명</b>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <small style={{ display: 'block', marginTop: 6 }}>수집된 도착편의 인원 합계입니다. 현재 입국심사 대기인원은 확인되지 않았습니다.</small>
        <div className="row arrival">
          <div>
            <small>12.05 입국 예고</small>
            <br />
            <strong>{fmt(hourly.reduce((a, b) => a + b, 0))}</strong> 명
          </div>
          <div>
            <small>
              입국 피크 예고 · {hh(ph)}–{hh(ph + 1)}
            </small>
            <br />
            <b>{fmt(peak)}명 / 시간</b>
          </div>
        </div>
      </section>

      <NoticeHeatmap notice={notice} activeFloor={activeFloor} />

      <small>인천국제공항공사 · 대기시간은 관측 구역의 단순 평균입니다. 예고와 관측은 기준일이 다릅니다.</small>
    </div>
  )
}
