/** 날씨 카드 — 시안용 예시 데이터 (선택한 시각 기준 현재와 향후 6시간) */
type Sky = '흐림' | '맑음' | '안개' | '비'
const WEATHER: Sky[] = ['흐림', '흐림', '흐림', '흐림', '흐림', '안개', '안개', '안개', '안개', '흐림', '흐림', '맑음', '맑음', '맑음', '맑음', '흐림', '흐림', '비', '비', '비', '비', '흐림', '흐림', '흐림']
const TEMP = [6, 6, 6, 6, 6, 6, 6, 7, 7, 8, 9, 10, 11, 11, 12, 12, 11, 10, 9, 9, 8, 8, 7, 7]

const CLOUD = <path d="M-6 5a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.6 3.6 0 0 1 1 7Z" />
const GLYPH: Record<Sky, React.ReactNode> = {
  흐림: CLOUD,
  맑음: (
    <>
      <circle r="4" />
      <path d="M0 -7v-2 M0 7v2 M7 0h2 M-7 0h-2 M5 5l1.5 1.5 M-5 -5l-1.5 -1.5 M5 -5l1.5 -1.5 M-5 5l-1.5 1.5" />
    </>
  ),
  안개: <path d="M-9 -5h14 M-5 0h14 M-9 5H5" />,
  비: (
    <>
      <g transform="translate(0 -3)">{CLOUD}</g>
      <path d="M-4 5l-1 3 M1 5l-1 3 M6 5l-1 3" />
    </>
  ),
}

const Icon = ({ w }: { w: Sky }) => (
  <svg aria-hidden="true" viewBox="-12 -12 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
    {GLYPH[w]}
  </svg>
)

export default function WeatherCard({ clock }: { clock: number }) {
  const t = Math.floor(clock)
  const w = WEATHER[t]
  return (
    <section className="weather" aria-label="날씨 시안 · 예시 데이터">
      <div className="current">
        <div className="wx-local">
          <Icon w={w} />
          <b>{TEMP[t]}°</b> {w}
        </div>
        <div className="wx-obs">
          시정 {w === '안개' ? '600m' : '10km 이상'}　풍속 {t < 8 ? 3 : 5}m/s
        </div>
      </div>
      <div className="wx-hours" aria-label="향후 6시간 예보">
        {Array.from({ length: 6 }, (_, i) => t + i + 1).map((j) => (
          <div key={j} title={WEATHER[j]}>
            <small>{j}시</small>
            <Icon w={WEATHER[j]} />
            <b>{TEMP[j]}°</b>
          </div>
        ))}
      </div>
    </section>
  )
}
