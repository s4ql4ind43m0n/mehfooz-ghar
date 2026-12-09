"""Admin tools: services on/off, worker suspension, review moderation, staff roles, audit trail."""
import uuid

import psycopg
import pytest


@pytest.fixture
def admin(world, superuser, make_actor):
    uid = uuid.uuid4()
    superuser.execute("insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, '{\"full_name\":\"Synthetic Admin\"}')",
                      (uid, f"{uid.hex[:10]}@example.test"))
    superuser.execute("update profiles set role = 'admin' where id = %s", (uid,))
    world["ids"]["admin"] = uid
    return make_actor("authenticated", uid, "admin")


def audit(superuser, action):
    return superuser.execute("select count(*) from admin_actions where action = %s", (action,)).fetchone()[0]


# ------------------------------------------------------------------ services

def test_inactive_service_is_hidden_and_cannot_be_booked(world, admin, book):
    assert admin.run("update subcategories set is_active = false where id = %s", (world["caregiver"],)) == 1
    try:  # the test database is shared, so switch the service back on afterwards
        assert world["as"]["anon"].run("select count(*) from subcategories where id = %s", (world["caregiver"],))[0][0] == 0
        assert admin.run("select count(*) from subcategories where id = %s", (world["caregiver"],))[0][0] == 1
        with pytest.raises(psycopg.errors.InvalidParameterValue, match="not available"):
            book()
    finally:
        admin.run("update subcategories set is_active = true where id = %s", (world["caregiver"],))


def test_only_admin_edits_the_catalogue(world, admin):
    for who in ("hr", "client"):
        assert world["as"][who].run("update subcategories set name = 'X' where id = %s", (world["caregiver"],)) == 0
    assert admin.run("update subcategories set description = description where id = %s", (world["caregiver"],)) == 1


# ------------------------------------------------------------- worker status

def test_suspension_hides_worker_blocks_new_shifts_and_can_be_reversed(world, admin, book, superuser):
    worker = world["ids"]["worker"]
    appt = book()
    admin.run("select set_worker_status(%s, 'suspended', 'Complaint under review')", (worker,))
    assert world["as"]["anon"].run("select count(*) from worker_public_profiles where id = %s", (worker,))[0][0] == 0
    with pytest.raises(psycopg.errors.InsufficientPrivilege, match="not active"):
        world["as"]["worker"].run("select transition_appointment(%s, 'accepted')", (appt,))
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        book()
    admin.run("select set_worker_status(%s, 'published', 'Complaint resolved')", (worker,))
    assert world["as"]["worker"].run("select transition_appointment(%s, 'accepted')", (appt,))[0][0] == "accepted"
    assert audit(superuser, "suspend_worker") == 1 and audit(superuser, "reinstate_worker") == 1


def test_worker_status_rules(world, admin):
    worker = world["ids"]["worker"]
    with pytest.raises(psycopg.errors.InvalidParameterValue, match="reason"):
        admin.run("select set_worker_status(%s, 'suspended', ' ')", (worker,))
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        world["as"]["hr"].run("select set_worker_status(%s, 'suspended', 'x')", (worker,))
    admin.run("select set_worker_status(%s, 'terminated', 'Serious breach')", (worker,))
    with pytest.raises(psycopg.errors.InvalidParameterValue, match="terminated"):
        admin.run("select set_worker_status(%s, 'published', 'Undo')", (worker,))
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        admin.run("select set_worker_status(%s, 'published', 'Publish')", (world["ids"]["hidden_worker"],))


# ---------------------------------------------------------- review moderation

def test_hiding_a_review_keeps_it_but_updates_the_average(world, admin, book, superuser):
    worker = world["ids"]["worker"]
    ids = []
    for rating in (5, 1):
        appt = book()
        for to in ("accepted", "in_progress", "completed"):
            world["as"]["worker"].run("select transition_appointment(%s, %s)", (appt, to))
        ids.append(world["as"]["client"].run("select submit_review(%s, %s, 'Synthetic review')", (appt, rating))[0][0])
    assert superuser.execute("select rating_avg from worker_profiles where id = %s", (worker,)).fetchone()[0] == 3

    with pytest.raises(psycopg.errors.InvalidParameterValue, match="reason"):
        admin.run("select moderate_review(%s, true, '')", (ids[1],))
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        world["as"]["hr"].run("select moderate_review(%s, true, 'Abusive')", (ids[1],))
    admin.run("select moderate_review(%s, true, 'Abusive language')", (ids[1],))
    assert superuser.execute("select rating_avg, rating_count from worker_profiles where id = %s", (worker,)).fetchone() == (5, 1)
    assert world["as"]["anon"].run("select count(*) from reviews where id = %s", (ids[1],))[0][0] == 0
    assert superuser.execute("select count(*) from reviews where id = %s", (ids[1],)).fetchone()[0] == 1
    admin.run("select moderate_review(%s, false, null)", (ids[1],))
    assert superuser.execute("select rating_avg from worker_profiles where id = %s", (worker,)).fetchone()[0] == 3
    assert audit(superuser, "hide_review") == 1 and audit(superuser, "restore_review") == 1


# ---------------------------------------------------------------- staff roles

def test_admin_moves_accounts_between_client_hr_and_admin_only(world, admin, superuser):
    client = world["ids"]["client"]
    admin.run("select set_user_role(%s, 'hr')", (client,))
    assert superuser.execute("select role from profiles where id = %s", (client,)).fetchone()[0] == "hr"
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        admin.run("select set_user_role(%s, 'worker')", (client,))
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        admin.run("select set_user_role(%s, 'client')", (world["ids"]["worker"],))
    with pytest.raises(psycopg.errors.InsufficientPrivilege, match="own role"):
        admin.run("select set_user_role(%s, 'client')", (world["ids"]["admin"],))
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        world["as"]["hr"].run("select set_user_role(%s, 'admin')", (world["ids"]["other_client"],))
    assert audit(superuser, "change_role") == 1
