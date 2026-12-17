"""SKYPRINT backend — 공항 화면 API."""
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query

from config import ROOT

load_dotenv(ROOT / ".env")

from config import HALLS  # noqa: E402
from metrics import congestion_index, queue_and_wait  # noqa: E402
from sources import passenger_notice  # noqa: E402

app = FastAPI(title="SKYPRINT API")


@app.get("/api/airport/{iata}/departure-crowd")
def departure_crowd(
    iata: str,
    date: int = Query(0, ge=0, le=1, description="0=오늘, 1=내일"),
    capacity_scale: float = Query(1.0, gt=0, le=5, description="가정 처리량 배율"),
):
    if iata.upper() != "ICN":
        raise HTTPException(404, "1차 범위는 인천(ICN)만")

    data = passenger_notice.load(date)
    by_hall: dict[str, dict[int, int]] = {h.id: {} for h in HALLS}
    for r in data["rows"]:
        by_hall[r["hall_id"]][r["hour"]] = r["expected_pax"]

    halls, hours = [], []
    for h in HALLS:
        cap = h.capacity_per_hour * capacity_scale
        halls.append({"id": h.id, "terminal": h.terminal, "name": h.name, "capacity": cap})
        series = [by_hall[h.id].get(hr, 0) for hr in range(24)]
        for hr, (pax, (q, w)) in enumerate(zip(series, queue_and_wait(series, cap))):
            hours.append(
                {
                    "hour": hr,
                    "hall_id": h.id,
                    "expected_pax": pax,
                    "congestion_index": round(congestion_index(pax, cap), 3),
                    "queue_pax": round(q),
                    "wait_min": round(w, 1),
                }
            )

    return {
        "airport": "ICN",
        "date": date,
        "source": data["source"],
        "collected_at": data["collected_at"],
        "error": data["error"],
        "assumed_capacity": True,
        "halls": halls,
        "hours": hours,
    }
