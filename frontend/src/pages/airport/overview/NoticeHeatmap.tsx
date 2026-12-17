import { useState } from 'react'
import type { PassengerNotice } from '../../../data/icn'
import { fmt, hourRange } from './model'

/** 0 → 최대값을 연한 회청색 → 공항 청록 한 색 명도로 */
function tone(t: number) {
  const from = [0xe3, 0xed, 0xf1]
  const to = [0x08, 0x76, 0x6f]
  const c = from.map((f, i) => Math.round(f + (to[i] - f) * t))
  return `rgb(${c.join(',')})`
}

interface Props {
  notice: PassengerNotice
  activeFloor: string | null
}

/**
 * 시간대별 여객 예고 — 구역(행) × 시간(열) 히트맵.
 * 출국장 묶음은 3F, 입국장 묶음은 1F 와 연결되어, 지도·위 섹션에서 그 층을 고르면 묶음이 강조된다.
 * (시안 HTML 에는 자리만 있고 그리는 코드가 없어, 같은 CSS·자료로 채웠다)
 */
export default function NoticeHeatmap({ notice, activeFloor }: Props) {
  const groups = [
    { title: '출국장', floor: '3F', rows: notice.departures, name: (k: string) => `출국장 ${k}` },
    { title: '입국장', floor: '1F', rows: notice.arrivals, name: (k: string) => `입국장 ${k}` },
  ]
  const max = Math.max(1, ...groups.flatMap((g) => Object.values(g.rows).flat()))
  const [read, setRead] = useState('칸을 고르면 구역·시간별 예고 인원이 나옵니다.')

  return (
    <section>
      <div className="row">
        <h2>시간대별 여객 예고</h2>
        <small>2026.12.05 · 명/시간</small>
      </div>
      <div className="row">
        <small>한국 시각 · 구역별</small>
        <small>
          0　<i className="legend-ramp" />　{fmt(max)}
        </small>
      </div>
      <div className="matrix">
        {groups.map((g) => (
          <div key={g.title} className={activeFloor === g.floor ? 'group active' : 'group'}>
            <div className="row">
              <b>{g.title}</b>
              <small>{g.floor}</small>
            </div>
            <div className="grid">
              <span />
              {Array.from({ length: 24 }, (_, h) => (
                <small key={h}>{h % 3 === 0 ? h : ''}</small>
              ))}
              {Object.entries(g.rows).map(([zone, hours]) => [
                <small key={`${zone}-name`}>{zone}</small>,
                ...hours.map((n, h) => {
                  const text = `${g.name(zone)} · ${hourRange(h)} · ${fmt(n)}명`
                  return (
                    <button
                      key={`${zone}-${h}`}
                      type="button"
                      aria-label={text}
                      style={{ background: tone(n / max) }}
                      onMouseEnter={() => setRead(text)}
                      onFocus={() => setRead(text)}
                      onClick={() => setRead(text)}
                    />
                  )
                }),
              ])}
            </div>
          </div>
        ))}
      </div>
      <output aria-live="polite">{read}</output>
    </section>
  )
}
