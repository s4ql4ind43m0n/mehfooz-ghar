.PHONY: help venv db-up db-down test

VENV := .venv
PY := $(VENV)/bin/python
MG_TEST_DATABASE_URL ?= postgresql://postgres:postgres@localhost:54329/postgres
export MG_TEST_DATABASE_URL

help:
	@echo "make db-up    start disposable Postgres 17 (Docker, port 54329)"
	@echo "make test     apply migrations + seed to a fresh database and run tests"
	@echo "make db-down  stop and remove the database container"

$(PY): requirements-dev.txt
	python3 -m venv $(VENV)
	$(PY) -m pip install --quiet -r requirements-dev.txt
	@touch $(PY)

venv: $(PY)

db-up:
	docker compose up -d --wait db

db-down:
	docker compose down -v

test: $(PY)
	$(PY) -m pytest tests -v
