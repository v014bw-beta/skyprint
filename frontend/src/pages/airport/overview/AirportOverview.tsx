import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { feedStamps, getFeedSnapshot, openRows, subscribeFeed } from '../../../api/airportFeed'
import { geo } from '../../../data/icn'
import DesignPanel from './DesignPanel'
import HomeView from './HomeView'
import InfoDialog, { type DialogContent } from './InfoDialog'
import MapPane from './MapPane'
import { TERM_NAMES, termStats, type TermKey } from './model'
import { createAirportScene, type AirportScene } from './scene/airportScene'
import { loadPrefs, type DesignPrefs } from './scene/design'
import TerminalView from './TerminalView'
import './overview.css'

/**
 * 공항 개요 (SKYPRINT · ICN) — 왼쪽 패널 + 오른쪽 3D 지도.
 * 개요에서 터미널 카드나 지도 위 터미널을 누르면 층 모형이 솟아오르고 왼쪽은 터미널 상세로 바뀐다.
 */
export default function AirportOverview() {
  const { state: feed, status } = useSyncExternalStore(subscribeFeed, getFeedSnapshot)
  const stats = useMemo(() => openRows(feed).map(termStats), [feed])
  const stamps = feedStamps(feed)

  const [clock, setClock] = useState(6)
  const [panel, setPanel] = useState<TermKey | null>(null)
  const [activeFloor, setActiveFloor] = useState<string | null>(null)
  const [hoverTerm, setHoverTerm] = useState<string | null>(null)
  const [designOpen, setDesignOpen] = useState(false)
  const [prefs, setPrefs] = useState<DesignPrefs>(loadPrefs)
  const [dialog, setDialog] = useState<DialogContent | null>(null)
  const [webglError, setWebglError] = useState(false)

  const mapRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLDivElement>(null)
  const asideRef = useRef<HTMLElement>(null)
  const sceneRef = useRef<AirportScene | null>(null)
  const homeScroll = useRef(0)
  // 지도 툴팁은 최신 통계를 읽어야 하므로 ref 로 넘긴다
  const live = useRef({ stats, feed })
  useEffect(() => {
    live.current = { stats, feed }
  }, [stats, feed])

  const openBox = useCallback((title: string, body: ReactNode) => setDialog({ title, body }), [])

  const panelRef = useRef<TermKey | null>(null)
  const showPanel = useCallback((k: TermKey | null) => {
    const aside = asideRef.current
    if (aside && !panelRef.current && k) homeScroll.current = aside.scrollTop // 개요로 돌아올 때 스크롤 위치 복원
    panelRef.current = k
    setPanel(k)
    if (!k) setActiveFloor(null)
    requestAnimationFrame(() => {
      if (aside) aside.scrollTop = k ? 0 : homeScroll.current
    })
  }, [])

  const concourse = useCallback(() => {
    const n = Object.keys(geo.gates).filter((g) => +g >= 101 && +g <= 199).length
    openBox(TERM_NAMES.CA, (
      <>
        <p>탑승동 · 지도에 표시된 게이트 {n}개</p>
        <p>출국장 대기 관측 대상이 아닙니다.</p>
      </>
    ))
  }, [openBox])

  // 3D 지도 만들기 (한 번)
  useEffect(() => {
    const container = mapRef.current
    const hint = hintRef.current
    if (!container || !hint) return
    let scene: AirportScene
    try {
      scene = createAirportScene(container, hint, geo, prefs, {
        onPanel: showPanel,
        onHoverTerminal: setHoverTerm,
        onFloorMark: setActiveFloor,
        onConcourse: concourse,
        describe: (k) => {
          const i = k === 'T2' ? 1 : 0
          const s = live.current.stats[i]
          return s ? { avg: s.avg, max: s.max[1], stamp: live.current.feed[i].stamp } : null
        },
      })
    } catch (e) {
      console.error(e)
      setWebglError(true)
      return
    }
    sceneRef.current = scene
    return () => {
      sceneRef.current = null
      scene.dispose()
    }
    // prefs 는 처음 값만 쓰고, 이후 변경은 applyDesign 으로 반영
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPanel, concourse])

  useEffect(() => {
    sceneRef.current?.applyDesign(prefs)
  }, [prefs])

  const openTerminal = (k: TermKey) => {
    if (sceneRef.current) void sceneRef.current.openTerm(`ICN-${k}`)
    else showPanel(k) // 3D 가 안 될 때는 패널만 바꾼다
  }
  const closeTerminal = useCallback(() => {
    if (sceneRef.current) void sceneRef.current.closeTerm()
    else showPanel(null)
  }, [showPanel])

  const focusFloor = (f: string) => {
    setActiveFloor(f)
    sceneRef.current?.setFloor(f)
  }

  const hoverCard = (k: TermKey | null) => {
    setHoverTerm(k)
    sceneRef.current?.preview(k)
  }

  // Esc: 디자인 패널이 열려 있으면 그것만 닫고, 아니면 터미널에서 나온다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || dialog) return
      if (designOpen) setDesignOpen(false)
      else closeTerminal()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [designOpen, dialog, closeTerminal])

  return (
    <div className={panel ? 'sp in-terminal' : 'sp'}>
      <header className="sp-header">
        <b>◩ SKYPRINT</b>
        <span>
          여행자　　 항공사　　 <b className="current-role">공항</b>
        </span>
        <button
          type="button"
          onClick={() =>
            openBox('자료 기준', (
              <>
                <p>2026년 12월 5일 인천공항공사 승객예고와 터미널별 GitHub 출국장 관측을 사용한 시안입니다. 평균은 관측된 구역의 단순 평균입니다.</p>
                <p>날씨와 위험은 예시입니다. 시간당 8,000명은 가정한 용량입니다.</p>
                <p>층별 외곽과 대합실 위치는 설명용 근사치입니다.</p>
              </>
            ))
          }
        >
          저장 자료 · 시연 모드　ⓘ
        </button>
      </header>
      <main className="sp-main">
        <aside ref={asideRef}>
          {panel ? (
            <TerminalView term={panel} feed={feed} status={status} activeFloor={activeFloor} onFloor={focusFloor} onSwitch={openTerminal} />
          ) : (
            <HomeView
              clock={clock}
              onClock={setClock}
              stats={stats}
              stamps={stamps}
              status={status}
              hoverTerm={hoverTerm}
              onCardHover={hoverCard}
              onCardOpen={openTerminal}
              openBox={openBox}
            />
          )}
        </aside>
        <MapPane
          ref={mapRef}
          clock={clock}
          webglError={webglError}
          designOpen={designOpen}
          hintRef={hintRef}
          onDesign={() => setDesignOpen((o) => !o)}
          onBack={closeTerminal}
          onAi={() =>
            openBox('공항 요약 · 시연', (
              <>
                <p>출국 피크는 07–08시, 8,493명입니다.</p>
                <p>별도 관측에서 가장 긴 대기는 {stats.map((s, i) => `T${i + 1} ${s.max[0]} ${s.max[1]}분`).join(' / ')}입니다.</p>
                <small>저장 자료 요약 · AI 서비스 미연결</small>
              </>
            ))
          }
        />
      </main>
      <DesignPanel open={designOpen} prefs={prefs} onChange={setPrefs} onClose={() => setDesignOpen(false)} />
      <InfoDialog content={dialog} onClose={() => setDialog(null)} />
    </div>
  )
}
