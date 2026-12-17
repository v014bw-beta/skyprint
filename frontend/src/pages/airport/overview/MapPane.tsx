import { forwardRef } from 'react'
import WeatherCard from './WeatherCard'

interface Props {
  clock: number
  webglError: boolean
  designOpen: boolean
  hintRef: React.RefObject<HTMLDivElement | null>
  onDesign: () => void
  onBack: () => void
  onAi: () => void
}

/** 오른쪽 3D 지도 영역. 캔버스는 airportScene 이 이 div 안에 직접 붙인다. */
const MapPane = forwardRef<HTMLDivElement, Props>(function MapPane({ clock, webglError, designOpen, hintRef, onDesign, onBack, onAi }, ref) {
  return (
    <div className="map" ref={ref}>
      <button type="button" className="style-btn" aria-controls="sp-appearance" aria-expanded={designOpen} onClick={onDesign}>
        <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" strokeWidth="1.6" fill="white">
          <path d="M1 5h18M1 15h18" />
          <circle cx="7" cy="5" r="2.6" />
          <circle cx="13" cy="15" r="2.6" />
        </svg>
        디자인 설정
      </button>
      <div className="map-hint" role="tooltip" hidden ref={hintRef} />
      <div className="floor-bar">
        <button type="button" className="back" onClick={onBack}>
          ← 공항 개요
        </button>
      </div>
      {webglError && <p className="webgl-error">3D 지도를 불러오지 못했습니다. WebGL 2를 지원하는 브라우저에서 열어주세요.</p>}
      <WeatherCard clock={clock} />
      <div className="tools">
        <button type="button" className="ai" onClick={onAi}>
          ✦ AI
        </button>
      </div>
      <div className="credit">OpenFreeMap © OpenMapTiles · OpenStreetMap (ODbL)</div>
    </div>
  )
})

export default MapPane
