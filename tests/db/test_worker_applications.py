"""Worker applications and HR review: apply, review, checks, decide, activate. Synthetic data only."""
import uuid

import psycopg
import pytest

import json

APPLY = """select submit_worker_application(%(name)s, %(cnic)s, %(phone)s, %(email)s, 'female', %(dob)s,
            %(city)s, 'healthcare', %(subs)s::uuid[], %(docs)s::jsonb, 3, 1500, 'hourly', 'Synthetic cover note')"""


def upload(superuser, *doc_types, folder=None):
    """Simulate files uploaded to the private bucket; returns the documents list for the application."""
    folder = folder or uuid.uuid4()
    docs = []
    for t in doc_types:
        path = f"pending/{folder}/{t}.jpg"
        superuser.execute("insert into storage.objects (bucket_id, name) values ('application-docs', %s)", (path,))
        docs.append({"doc_type": t, "path": path})
    return docs


@pytest.fixture
def apply(world, superuser):
    caregiver = world["caregiver"]

    def _apply(actor="anon", **over):
        args = {"name": "Synthetic Applicant", "cnic": "00000-0000000-1", "phone": "0300-0000001",
                "email": f"applicant-{uuid.uuid4().hex[:8]}@example.test", "dob": "1995-01-01",
                "city": world["lahore"], "subs": [caregiver]} | over
        if "docs" not in args:
            args["docs"] = upload(superuser, "cnic_front", "cnic_back")
        args["docs"] = json.dumps(args["docs"])
        world["as"][actor].run(APPLY, args)
        return superuser.execute("select id from worker_applications where email = %s", (args["email"],)).fetchone()[0], args["email"]
    return _apply


def _hr(world, sql, *params):
    return world["as"]["hr"].run(sql, params)


def _pass_checks(world, app):
    _hr(world, "select record_verification(%s, 'manual_everisys', 'pass', 'CNIC matched (synthetic)')", app)
    _hr(world, "select record_verification(%s, 'hr_interview', 'pass', 'Interview passed (synthetic)')", app)


def test_anyone_can_apply_with_services(apply, superuser):
    app, _ = apply()
    row = superuser.execute("select status, (select count(*) from worker_application_subcategories where application_id = %s) "
                            "from worker_applications where id = %s", (app, app)).fetchone()
    assert row == ("pending_review", 1)


@pytest.mark.parametrize("bad", [
    {"cnic": "123"},
    {"phone": "12345"},
    {"dob": "2015-01-01"},
    {"subs": []},
    {"email": "not-an-email"},
])
def test_application_input_is_validated(apply, bad):
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        apply(**bad)


def test_services_must_match_family(apply, superuser):
    nanny = superuser.execute("select id from subcategories where slug = 'nanny'").fetchone()[0]
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        apply(subs=[nanny])  # nanny is domestic, application family is healthcare


def test_only_hr_can_review(world, apply):
    app, _ = apply()
    for who in ("client", "worker", "anon"):
        with pytest.raises((psycopg.errors.InsufficientPrivilege,)):
            world["as"][who].run("select start_application_review(%s)", (app,))
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        world["as"]["hr"].run("update worker_applications set status = 'approved' where id = %s", (app,))


def test_approval_needs_identity_and_interview(world, apply):
    app, _ = apply()
    _hr(world, "select start_application_review(%s)", app)
    with pytest.raises(psycopg.errors.CheckViolation, match="identity"):
        _hr(world, "select decide_application(%s, true)", app)
    _hr(world, "select record_verification(%s, 'manual_everisys', 'pass', 'CNIC matched')", app)
    with pytest.raises(psycopg.errors.CheckViolation, match="interview"):
        _hr(world, "select decide_application(%s, true)", app)
    _hr(world, "select record_verification(%s, 'hr_interview', 'fail', 'Did not pass')", app)
    with pytest.raises(psycopg.errors.CheckViolation, match="interview"):
        _hr(world, "select decide_application(%s, true)", app)
    _hr(world, "select record_verification(%s, 'hr_interview', 'pass', 'Second interview passed')", app)
    _hr(world, "select decide_application(%s, true)", app)
    assert _hr(world, "select status from worker_applications where id = %s", app)[0][0] == "approved"


def test_checks_need_a_note_and_an_open_review(world, apply):
    app, _ = apply()
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _hr(world, "select record_verification(%s, 'hr_interview', 'pass', 'x')", app)  # review not started
    _hr(world, "select start_application_review(%s)", app)
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        _hr(world, "select record_verification(%s, 'hr_interview', 'pass', '  ')", app)


def test_rejection_needs_reason(world, apply):
    app, _ = apply()
    _hr(world, "select start_application_review(%s)", app)
    with pytest.raises(psycopg.errors.InvalidParameterValue):
        _hr(world, "select decide_application(%s, false, '')", app)
    _hr(world, "select decide_application(%s, false, 'Documents unclear')", app)
    assert _hr(world, "select status, rejection_reason from worker_applications where id = %s", app)[0] == ("rejected", "Documents unclear")


def test_activation_turns_matching_client_account_into_published_worker(world, apply, superuser):
    app, email = apply()
    _hr(world, "select start_application_review(%s)", app)
    _pass_checks(world, app)
    _hr(world, "select decide_application(%s, true)", app)

    with pytest.raises(psycopg.errors.NoDataFound, match="sign up"):
        _hr(world, "select activate_worker(%s, 1500, 'hourly')", app)

    uid = uuid.uuid4()
    superuser.execute("insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, '{\"full_name\":\"x\"}')", (uid, email))
    assert _hr(world, "select activate_worker(%s, 1500, 'hourly')", app)[0][0] == uid

    assert superuser.execute("select role, full_name from profiles where id = %s", (uid,)).fetchone() == ("worker", "Synthetic Applicant")
    assert world["as"]["anon"].run("select count(*) from worker_public_profiles where id = %s", (uid,))[0][0] == 1
    assert superuser.execute("select count(*) from worker_subcategories where worker_id = %s", (uid,)).fetchone()[0] == 1
    with pytest.raises(psycopg.errors.UniqueViolation):
        _hr(world, "select activate_worker(%s, 1500, 'hourly')", app)


def test_unapproved_applications_cannot_be_activated(world, apply):
    app, _ = apply()
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _hr(world, "select activate_worker(%s, 1500, 'hourly')", app)


def test_hr_actions_are_audited(world, apply, superuser):
    app, _ = apply()
    _hr(world, "select start_application_review(%s)", app)
    _pass_checks(world, app)
    _hr(world, "select decide_application(%s, true)", app)
    actions = [r[0] for r in superuser.execute(
        "select action from admin_actions where target_id = %s order by created_at, action", (app,)).fetchall()]
    assert actions.count("record_verification") == 2
    assert {"start_review", "approve_worker"} <= set(actions)
    assert world["as"]["client"].run("select count(*) from admin_actions")[0][0] == 0
    assert world["as"]["client"].run("select count(*) from verifications")[0][0] == 0


# ------------------------------------------------------------------ documents

def test_documents_are_attached_and_cnic_is_required(world, apply, superuser):
    app, _ = apply(docs=upload(superuser, "cnic_front", "cnic_back", "certificate"))
    assert superuser.execute("select count(*) from application_documents where application_id = %s", (app,)).fetchone()[0] == 3
    with pytest.raises(psycopg.errors.InvalidParameterValue, match="CNIC"):
        apply(docs=upload(superuser, "cnic_front"))


def test_documents_must_exist_match_their_type_and_be_unclaimed(world, apply, superuser):
    folder = uuid.uuid4()
    with pytest.raises(psycopg.errors.InvalidParameterValue, match="not uploaded"):
        apply(docs=[{"doc_type": "cnic_front", "path": f"pending/{folder}/cnic_front.jpg"},
                    {"doc_type": "cnic_back", "path": f"pending/{folder}/cnic_back.jpg"}])
    with pytest.raises(psycopg.errors.InvalidParameterValue, match="match"):
        docs = upload(superuser, "cnic_front", "cnic_back")
        docs[0]["doc_type"] = "selfie"
        apply(docs=docs)
    docs = upload(superuser, "cnic_front", "cnic_back")
    apply(docs=docs)
    with pytest.raises(psycopg.errors.InvalidParameterValue, match="already attached"):
        apply(docs=docs)


def test_upload_policy_is_write_only_for_applicants(world):
    anon = world["as"]["anon"]
    folder = uuid.uuid4()
    assert anon.run("insert into storage.objects (bucket_id, name) values ('application-docs', %s)",
                    (f"pending/{folder}/cnic_front.jpg",)) == 1
    for bad in (f"pending/{folder}/passport.jpg", f"other/{folder}/cnic_front.jpg", f"pending/{folder}/cnic_front.exe"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            anon.run("insert into storage.objects (bucket_id, name) values ('application-docs', %s)", (bad,))
    assert anon.run("select count(*) from storage.objects")[0][0] == 0
    assert world["as"]["client"].run("select count(*) from storage.objects")[0][0] == 0
    assert world["as"]["hr"].run("select count(*) from storage.objects")[0][0] >= 1


def test_only_hr_reads_document_records(world, apply, superuser):
    apply()
    assert world["as"]["hr"].run("select count(*) from application_documents")[0][0] >= 2
    assert world["as"]["client"].run("select count(*) from application_documents")[0][0] == 0
