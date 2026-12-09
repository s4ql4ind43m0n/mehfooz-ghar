"""The custom access token hook puts the profile's role into the JWT (synthetic data)."""
import json

import psycopg
import pytest


def _hook(conn, user_id, claims=None):
    event = {"user_id": str(user_id), "claims": claims or {"sub": str(user_id), "role": "authenticated"}}
    with conn.transaction():
        conn.execute("set local role supabase_auth_admin")
        # Supabase Auth does not have `public` on its search_path; reproduce that.
        conn.execute("set local search_path = ''")
        return conn.execute("select public.custom_access_token_hook(%s::jsonb)", (json.dumps(event),)).fetchone()[0]


def test_hook_adds_role_for_each_kind_of_user(world, superuser):
    for key, expected in [("client", "client"), ("worker", "worker"), ("hr", "hr")]:
        out = _hook(superuser, world["ids"][key])
        assert out["claims"]["user_role"] == expected
        assert out["claims"]["role"] == "authenticated"  # other claims untouched


def test_hook_drops_role_for_inactive_or_unknown_users(world, superuser):
    superuser.execute("update profiles set is_active = false where id = %s", (world["ids"]["other_client"],))
    out = _hook(superuser, world["ids"]["other_client"], {"user_role": "admin"})
    assert "user_role" not in out["claims"]
    out = _hook(superuser, "00000000-0000-0000-0000-000000000000", {"user_role": "admin"})
    assert "user_role" not in out["claims"]


def test_signed_in_users_cannot_call_the_hook(world):
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        world["as"]["client"].run("select public.custom_access_token_hook('{}'::jsonb)")
