"""Row-level security and business-rule tests for the Supabase schema (synthetic data only)."""
import psycopg
import pytest

DENIED = (psycopg.errors.InsufficientPrivilege,)


def test_every_public_table_has_rls(superuser):
    rows = superuser.execute(
        "select relname from pg_class where relnamespace = 'public'::regnamespace "
        "and relkind = 'r' and not relrowsecurity"
    ).fetchall()
    assert rows == []
    count = superuser.execute(
        "select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'"
    ).fetchone()[0]
    assert count == 30


def test_seed_reference_data(superuser):
    assert superuser.execute("select count(*) from categories").fetchone()[0] == 4
    assert superuser.execute("select count(*) from subcategories").fetchone()[0] == 15
    assert superuser.execute("select name from cities where is_launched").fetchall() == [("Lahore",)]


# ---------------------------------------------------------------- anonymous

def test_anon_reads_catalogue(world):
    rows = world["as"]["anon"].run("select slug from categories order by display_order")
    assert [r[0] for r in rows] == ["healthcare", "childcare", "home-services", "professional-support"]


@pytest.mark.parametrize("table", ["profiles", "worker_profiles", "worker_applications", "appointments",
                                   "verifications", "application_documents", "payments", "admin_actions"])
def test_anon_cannot_read_private_tables(world, table):
    with pytest.raises(DENIED):
        world["as"]["anon"].run(f"select * from {table}")


def test_public_directory_lists_only_published_workers_without_private_fields(world):
    rows = world["as"]["anon"].run("select id, display_name, verified from worker_public_profiles")
    ids = {r[0] for r in rows}
    assert world["ids"]["worker"] in ids
    assert world["ids"]["hidden_worker"] not in ids
    cols = world["as"]["anon"].run(
        "select column_name from information_schema.columns where table_name = 'worker_public_profiles'"
    )
    exposed = {c[0] for c in cols}
    assert not exposed & {"cnic_number", "phone", "email", "date_of_birth", "application_id", "suspended_reason"}


def test_anon_cannot_insert_applications_directly_or_read_back(world):
    # Applying goes through submit_worker_application() (see test_worker_applications.py).
    anon, lahore = world["as"]["anon"], world["lahore"]
    with pytest.raises(DENIED):
        anon.run("""insert into worker_applications (full_name, cnic_number, phone, gender, date_of_birth,
                        city_id, desired_service_family, status)
                    values ('Synthetic Applicant', '00000-0000000-1', '03000000001', 'male', '1990-05-05',
                            %s, 'healthcare', 'approved')""", (lahore,))
    with pytest.raises(DENIED):
        anon.run("select * from worker_applications")


def test_hr_sees_application_queue_client_does_not(world):
    assert world["as"]["hr"].run("select count(*) from worker_applications")[0][0] >= 2
    # clients hold the table grant (HR uses the same role), so the policy is what hides the queue
    assert world["as"]["client"].run("select count(*) from worker_applications")[0][0] == 0
    assert world["as"]["client"].run("select count(*) from profiles")[0][0] == 1


# ------------------------------------------------------------------ profiles

def test_signup_creates_client_profile_and_metadata_cannot_raise_role(superuser):
    uid = superuser.execute(
        "insert into auth.users (email, raw_user_meta_data) values ('x@example.test', "
        "'{\"full_name\": \"Synthetic\", \"role\": \"admin\"}') returning id"
    ).fetchone()[0]
    assert superuser.execute("select role from profiles where id = %s", (uid,)).fetchone()[0] == "client"


def test_client_edits_own_name_but_not_role(world):
    me = world["as"]["client"]
    assert me.run("update profiles set full_name = 'Renamed' where id = %s", (world["ids"]["client"],)) == 1
    with pytest.raises(DENIED):
        me.run("update profiles set role = 'admin' where id = %s", (world["ids"]["client"],))
    assert me.run("update profiles set full_name = 'X' where id = %s", (world["ids"]["other_client"],)) == 0


def test_worker_cannot_publish_self(world):
    with pytest.raises(DENIED):
        world["as"]["hidden_worker"].run(
            "update worker_profiles set status = 'published' where id = %s", (world["ids"]["hidden_worker"],))


# -------------------------------------------------------------- appointments

def test_client_books_published_worker_only(world, book):
    assert book()
    with pytest.raises(DENIED):
        book(worker_key="hidden_worker")


def test_client_cannot_book_for_someone_else(world):
    with pytest.raises(DENIED):
        world["as"]["client"].run(
            """insert into appointments (client_id, worker_id, subcategory_id, patient_name, service_address,
                   service_city_id, requested_date, requested_window_start, requested_window_end)
               values (%s, %s, %s, 'P', 'A', %s, current_date + 1, '09:00', '10:00')""",
            (world["ids"]["other_client"], world["ids"]["worker"], world["caregiver"], world["lahore"]))


def test_worker_role_cannot_create_bookings(world):
    with pytest.raises(DENIED):
        world["as"]["worker"].run(
            """insert into appointments (client_id, worker_id, subcategory_id, patient_name, service_address,
                   service_city_id, requested_date, requested_window_start, requested_window_end)
               values (%s, %s, %s, 'P', 'A', %s, current_date + 1, '09:00', '10:00')""",
            (world["ids"]["worker"], world["ids"]["worker"], world["caregiver"], world["lahore"]))


def test_appointment_visibility(world, book):
    appt = book()
    q = "select count(*) from appointments where id = %s"
    assert world["as"]["client"].run(q, (appt,))[0][0] == 1
    assert world["as"]["worker"].run(q, (appt,))[0][0] == 1
    assert world["as"]["hr"].run(q, (appt,))[0][0] == 1
    assert world["as"]["other_client"].run(q, (appt,))[0][0] == 0
    assert world["as"]["hidden_worker"].run(q, (appt,))[0][0] == 0


def test_direct_status_update_is_not_allowed(world, book):
    appt = book()
    with pytest.raises(DENIED):
        world["as"]["client"].run("update appointments set status = 'completed' where id = %s", (appt,))


def test_happy_path_transitions(world, book):
    appt, w = book(), world["as"]["worker"]
    for to in ("accepted", "in_progress", "completed"):
        assert w.run("select transition_appointment(%s, %s)", (appt, to))[0][0] == to


def test_client_cannot_complete_and_worker_cannot_skip(world, book):
    appt = book()
    with pytest.raises(DENIED):
        world["as"]["client"].run("select transition_appointment(%s, 'completed')", (appt,))
    with pytest.raises(DENIED):
        world["as"]["worker"].run("select transition_appointment(%s, 'completed')", (appt,))


def test_rejection_and_cancellation_need_reason(world, book):
    appt = book()
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        world["as"]["worker"].run("select transition_appointment(%s, 'rejected')", (appt,))
    world["as"]["client"].run("select transition_appointment(%s, 'cancelled', 'Plans changed')", (appt,))
    assert world["as"]["client"].run("select status, cancellation_reason from appointments where id = %s",
                                     (appt,))[0] == ("cancelled", "Plans changed")


def test_outsider_cannot_transition(world, book):
    appt = book()
    with pytest.raises(psycopg.errors.NoDataFound):
        world["as"]["other_client"].run("select transition_appointment(%s, 'cancelled', 'x')", (appt,))


# ------------------------------------------------------------------- reviews

def _complete(world, appt):
    for to in ("accepted", "in_progress", "completed"):
        world["as"]["worker"].run("select transition_appointment(%s, %s)", (appt, to))


def test_review_only_after_completion_once_and_by_the_client(world, book):
    appt = book()
    with pytest.raises(DENIED):
        world["as"]["client"].run("select submit_review(%s, 5)", (appt,))
    _complete(world, appt)
    with pytest.raises(psycopg.errors.NoDataFound):
        world["as"]["other_client"].run("select submit_review(%s, 1)", (appt,))
    assert world["as"]["client"].run("select submit_review(%s, 4, 'Kind and punctual')", (appt,))
    with pytest.raises(DENIED):  # appointment is now 'rated'
        world["as"]["client"].run("select submit_review(%s, 5)", (appt,))
    assert world["as"]["anon"].run("select rating from reviews where appointment_id = %s", (appt,)) == [(4,)]


def test_rating_aggregate_updates(world, book, superuser):
    before = superuser.execute("select rating_count from worker_profiles where id = %s",
                               (world["ids"]["worker"],)).fetchone()[0]
    appt = book()
    _complete(world, appt)
    world["as"]["client"].run("select submit_review(%s, 5)", (appt,))
    count, avg = superuser.execute("select rating_count, rating_avg from worker_profiles where id = %s",
                                   (world["ids"]["worker"],)).fetchone()
    assert count == before + 1 and 1 <= avg <= 5


def test_invalid_rating_rejected(world, book):
    appt = book()
    _complete(world, appt)
    with pytest.raises(psycopg.errors.CheckViolation):
        world["as"]["client"].run("select submit_review(%s, 6)", (appt,))


# ------------------------------------------------------------- notifications

def test_notifications_are_private(world, superuser):
    superuser.execute("insert into notifications (recipient_id, type, title, body) values (%s, 'test', 'T', 'B')",
                      (world["ids"]["client"],))
    assert world["as"]["client"].run("select count(*) from notifications")[0][0] == 1
    assert world["as"]["other_client"].run("select count(*) from notifications")[0][0] == 0
    assert world["as"]["client"].run("update notifications set read_at = now()") == 1
    with pytest.raises(DENIED):
        world["as"]["client"].run("update notifications set title = 'changed'")


def test_updated_at_trigger(world, superuser):
    uid = world["ids"]["client"]
    before = superuser.execute("select updated_at from profiles where id = %s", (uid,)).fetchone()[0]
    superuser.execute("update profiles set language_pref = 'ur' where id = %s", (uid,))
    after = superuser.execute("select updated_at from profiles where id = %s", (uid,)).fetchone()[0]
    assert after >= before


def test_admin_catalogue_write_is_audited_and_client_write_denied(make_actor, superuser):
    import uuid as _uuid
    admin_id = superuser.execute(
        "insert into auth.users (email) values (%s) returning id", (f"{_uuid.uuid4().hex[:8]}@example.test",)
    ).fetchone()[0]
    superuser.execute("update profiles set role = 'admin' where id = %s", (admin_id,))
    admin = make_actor("authenticated", admin_id, "admin")
    slug = f"test-{_uuid.uuid4().hex[:6]}"
    admin.run("insert into categories (slug, name, family) values (%s, 'Test', 'domestic_office')", (slug,))
    assert superuser.execute("select count(*) from admin_actions where actor_id = %s", (admin_id,)).fetchone()[0] == 1
    client = make_actor("authenticated", admin_id, "client")
    with pytest.raises(DENIED):
        client.run("insert into categories (slug, name, family) values ('nope', 'No', 'healthcare')")
