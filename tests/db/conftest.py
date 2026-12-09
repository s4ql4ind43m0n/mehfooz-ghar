"""Database test harness.

Builds a fresh Postgres database, applies the Supabase stand-in
(`supabase_shim.sql`), every migration in order and `supabase/seed.sql`,
then lets tests act as anon, a client, a worker or HR by switching to the
Supabase roles and setting JWT claims, the way PostgREST does.

Needs a disposable Postgres 15+ server. Default: postgresql://postgres:postgres@localhost:54329/postgres
(`make db-up` starts one in Docker). Override with MG_TEST_DATABASE_URL.
All data here is synthetic.
"""
from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

import psycopg
import pytest
from psycopg import sql

ROOT = Path(__file__).resolve().parents[2]
ADMIN_URL = os.environ.get("MG_TEST_DATABASE_URL", "postgresql://postgres:postgres@localhost:54329/postgres")
TEST_DB = "mehfooz_ghar_test"


def _url_for(db: str) -> str:
    base, _, _ = ADMIN_URL.rpartition("/")
    return f"{base}/{db}"


@pytest.fixture(scope="session")
def db_url() -> str:
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(sql.SQL("drop database if exists {} with (force)").format(sql.Identifier(TEST_DB)))
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(TEST_DB)))
    url = _url_for(TEST_DB)
    with psycopg.connect(url, autocommit=True) as conn:
        conn.execute((ROOT / "tests/db/supabase_shim.sql").read_text())
        for migration in sorted((ROOT / "supabase/migrations").glob("*.sql")):
            conn.execute(migration.read_text())
        conn.execute((ROOT / "supabase/seed.sql").read_text())
    return url


class Actor:
    """A connection that runs every statement as one Supabase role and identity."""

    def __init__(self, url: str, role: str, user_id: uuid.UUID | None = None, user_role: str | None = None):
        self.conn = psycopg.connect(url, autocommit=True)
        self.role, self.user_id, self.user_role = role, user_id, user_role

    def run(self, query: str, params: tuple | dict | None = None):
        claims = {}
        if self.user_id:
            claims["sub"] = str(self.user_id)
        if self.user_role:
            claims["user_role"] = self.user_role
        with self.conn.transaction():
            self.conn.execute(sql.SQL("set local role {}").format(sql.Identifier(self.role)))
            self.conn.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims),))
            cur = self.conn.execute(query, params)
            return cur.fetchall() if cur.description else cur.rowcount

    def close(self):
        self.conn.close()


@pytest.fixture
def superuser(db_url):
    conn = psycopg.connect(db_url, autocommit=True)
    yield conn
    conn.close()


@pytest.fixture
def make_actor(db_url):
    actors: list[Actor] = []

    def factory(role="authenticated", user_id=None, user_role=None) -> Actor:
        actor = Actor(db_url, role, user_id, user_role)
        actors.append(actor)
        return actor

    yield factory
    for a in actors:
        a.close()


@pytest.fixture
def world(superuser, make_actor):
    """Synthetic people: two clients, one published worker, one unpublished worker, one HR officer."""
    def signup(name: str) -> uuid.UUID:
        uid = uuid.uuid4()
        superuser.execute(
            "insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, %s)",
            (uid, f"{uid.hex[:10]}@example.test", json.dumps({"full_name": name})),
        )
        return uid

    lahore = superuser.execute("select id from cities where name = 'Lahore'").fetchone()[0]
    caregiver = superuser.execute("select id from subcategories where slug = 'caregiver'").fetchone()[0]

    def make_worker(name: str, status: str) -> uuid.UUID:
        uid = signup(name)
        app_id = superuser.execute(
            """insert into worker_applications (full_name, cnic_number, phone, gender, date_of_birth,
                   city_id, desired_service_family, status)
               values (%s, '00000-0000000-0', %s, 'female', '1995-01-01', %s, 'healthcare', 'approved')
               returning id""",
            (name, f"0300{uid.int % 10_000_000:07d}", lahore),
        ).fetchone()[0]
        superuser.execute("update profiles set role = 'worker' where id = %s", (uid,))
        superuser.execute(
            """insert into worker_profiles (id, application_id, rate, gender, status)
               values (%s, %s, 1500, 'female', %s)""",
            (uid, app_id, status),
        )
        superuser.execute("insert into worker_subcategories (worker_id, subcategory_id) values (%s, %s)", (uid, caregiver))
        return uid

    ids = {
        "client": signup("Synthetic Client A"),
        "other_client": signup("Synthetic Client B"),
        "hr": signup("Synthetic HR Officer"),
        "worker": make_worker("Synthetic Worker Published", "published"),
        "hidden_worker": make_worker("Synthetic Worker Unpublished", "unpublished"),
    }
    superuser.execute("update profiles set role = 'hr' where id = %s", (ids["hr"],))
    roles = {"client": "client", "other_client": "client", "hr": "hr", "worker": "worker", "hidden_worker": "worker"}
    actors = {k: make_actor("authenticated", v, roles[k]) for k, v in ids.items()}
    actors["anon"] = make_actor("anon")
    return {"ids": ids, "as": actors, "lahore": lahore, "caregiver": caregiver}


@pytest.fixture
def book(world):
    """Create an appointment as the first client; returns its id."""
    def _book(worker_key="worker", client_key="client", days_ahead=0):
        return world["as"][client_key].run(
            """insert into appointments (client_id, worker_id, subcategory_id, patient_name,
                   service_address, service_city_id, requested_date,
                   requested_window_start, requested_window_end)
               values (%s, %s, %s, 'Synthetic Patient', '1 Example Road', %s,
                       (now() at time zone 'Asia/Karachi')::date + %s, '09:00', '13:00')
               returning id""",
            (world["ids"][client_key], world["ids"][worker_key], world["caregiver"], world["lahore"], days_ahead),
        )[0][0]
    return _book
