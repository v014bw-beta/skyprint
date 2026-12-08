import pytest

from metrics import congestion_index, queue_and_wait


def test_congestion_index():
    assert congestion_index(1500, 1000) == 1.5
    assert congestion_index(10, 0) == 0.0


def test_queue_accumulates_over_capacity():
    res = queue_and_wait([1200, 1300], capacity=1000)
    assert res[0] == (200, pytest.approx(12.0))
    assert res[1] == (500, pytest.approx(30.0))


def test_queue_drains_below_capacity():
    res = queue_and_wait([1500, 700, 500], capacity=1000)
    assert [q for q, _ in res] == [500, 200, 0]


def test_no_queue_under_capacity():
    assert queue_and_wait([100, 200], 1000) == [(0, 0), (0, 0)]


def test_zero_capacity_no_crash():
    assert queue_and_wait([100], 0)[0][1] == 0.0
