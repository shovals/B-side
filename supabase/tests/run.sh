#!/usr/bin/env bash
# Tests the migration and its privacy rules on a scratch Postgres database.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")"
for test in rls_test.sql safety_test.sql; do
  db="bside_test_$$_${test%.sql}"
  createdb "$db"
  psql -q -v ON_ERROR_STOP=1 -d "$db" -f shim.sql
  for f in ../migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$f"; done
  psql -q -t -v ON_ERROR_STOP=1 -d "$db" -f "$test" 2>&1 | grep -E "ok |FAIL|PASSED|ERROR" || true
  dropdb --if-exists "$db"
done
