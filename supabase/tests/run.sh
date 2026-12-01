#!/usr/bin/env bash
# Tests the migration and its privacy rules on a scratch Postgres database.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")"
db="bside_test_$$"
createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$db" -f shim.sql
for f in ../migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$f"; done
psql -q -t -v ON_ERROR_STOP=1 -d "$db" -f rls_test.sql 2>&1 | grep -E "ok |FAIL|PASSED|ERROR"
