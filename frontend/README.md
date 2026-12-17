# frontend

- 공통 메인 Sky Pulse → 역할 탭(항공사/공항/소비자)
- 시연용 "역할 전환" 드롭다운, "라이브/스냅샷" 토글
- 연결 하이라이트: 역할 전환 시 SK 701 관련 요소에 같은 남색 테두리 유지

스택: **React + Vite + TypeScript + ECharts** (공항 화면부터 적용). 지도는 MapLibre/deck.gl 예정.

## 실행
```bash
npm install
npm run dev        # http://localhost:5173 — /api 는 localhost:8000(backend)으로 프록시
```
백엔드를 먼저 띄워야 데이터가 나옵니다 ([../backend/README.md](../backend/README.md)).

## 구조
```
src/api/            백엔드 호출 함수·응답 타입 (역할별 파일)
src/pages/airport/  공항 화면 — 도면(SVG)·출국장 혼잡도 1행 표·대기인원/대기시간 막대 (한 화면, 현재 시각 기준) · ?view=crowd
src/pages/airport/overview/   공항 개요(기본 화면) — 왼쪽 패널 + three.js 3D 지도
  AirportOverview.tsx         화면 조립 · 상태(시각, 터미널, 강조 층, 디자인 설정)
  HomeView / DepartureChart   예상 여객 · 운영 리스크 · 터미널 카드 · 시간대별 예상 출국 여객
  TerminalView / NoticeHeatmap  터미널 상세: 3F 출국장 · 1F 입국장 · 구역×시간 예고
  MapPane / WeatherCard / DesignPanel / InfoDialog
  scene/                      3D 지도 (React 밖에서 three.js 로 그림, 콜백으로만 연결)
src/api/airportFeed.ts        출국장·입국장 관측 — 저장본으로 시작해 GitHub(sekwak1/SKYPRINT-wait-time)를 3분마다 확인
src/data/icn/                 지도 좌표·저장본·승객예고 (시안 HTML 에 박혀 있던 값)
```
역할별 화면은 `src/pages/<역할>/` 아래에 모아 서로 겹치지 않게 합니다.
