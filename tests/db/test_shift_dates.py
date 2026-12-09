"""A shift can't start before its booked date (Pakistan time). Synthetic data."""
import psycopg
import pytest


def _move(superuser, appt, days):
    superuser.execute(
        "update appointments set requested_date = (now() at time zone 'Asia/Karachi')::date + %s where id = %s",
        (days, appt),
    )


def _go(world, appt, *steps):
    for to in steps:
        world["as"]["worker"].run("select transition_appointment(%s, %s)", (appt, to))


def test_worker_cannot_start_before_booked_date(world, book, superuser):
    appt = book(days_ahead=3)
    _go(world, appt, "accepted")
    with pytest.raises(psycopg.errors.CheckViolation, match="booked date"):
        _go(world, appt, "in_progress")


def test_worker_can_start_on_booked_date(world, book, superuser):
    appt = book(days_ahead=3)
    _go(world, appt, "accepted")
    _move(superuser, appt, 0)
    _go(world, appt, "in_progress", "completed")
    status = superuser.execute("select status from appointments where id = %s", (appt,)).fetchone()[0]
    assert status == "completed"


def test_accepting_and_cancelling_early_still_allowed(world, book):
    appt = book(days_ahead=3)
    _go(world, appt, "accepted")
    world["as"]["client"].run("select transition_appointment(%s, 'cancelled', 'Plans changed')", (appt,))
