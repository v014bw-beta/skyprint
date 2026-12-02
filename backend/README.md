# backend

- `metrics.py` — 모든 지표 정의의 유일한 출처 ([docs/metrics.md](../docs/metrics.md))
- 권한 필터 — 토큰의 `role`에 따라 서버에서 WHERE 절 강제 주입 ([docs/access.md](../docs/access.md))
- 사전 집계 테이블 — 공항×시간 편수, 항공사×월 정시율

스택(예정): FastAPI + PostgreSQL 또는 DuckDB. 팀 합의 후 확정.
