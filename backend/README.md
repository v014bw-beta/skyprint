# backend

- `metrics.py` — 모든 지표 정의의 유일한 출처 ([docs/metrics.md](../docs/metrics.md))
- 권한 필터 — 토큰의 `role`에 따라 서버에서 WHERE 절 강제 주입 ([docs/access.md](../docs/access.md))
- 사전 집계 테이블 — 공항×시간 편수, 항공사×월 정시율

스택: **FastAPI** (저장소는 PostgreSQL 또는 DuckDB 중 팀 합의 후 확정).

## 실행
```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --reload      # http://localhost:8000
.venv/bin/pytest                         # 지표 테스트
```
인증키는 레포 루트 `.env`의 `DATA_GO_KR_KEY`에서 읽습니다.

## 공항 API
`GET /api/airport/ICN/departure-crowd?date=0|1&capacity_scale=1.0`

- 출처: 인천공항 승객예고-출·입국장별 (`sources/passenger_notice.py`)
- 데이터 순서: **live**(API 호출, 원본을 `data/raw/passenger_notice/`에 저장) → **snapshot**(최근 원본) → **sample**(`fixtures/` 가상 데이터, 키 발급 전 개발용)
- 출국장 ↔ API 필드 매핑, 가정 처리량: `config.py`의 `HALLS` 한 곳에만 둠
- ⚠ 기능 경로(`PASSENGER_NOTICE_OPERATION`)와 필드명은 활용가이드 확인 전 — 그때까지 라이브 호출 안 함
