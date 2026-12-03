#!/usr/bin/env bash
# Runs the migration + seed + RLS checks against a throwaway local Postgres
# (with tiny stand-ins for Supabase's auth/storage schemas).
#   PGHOST=/var/run/postgresql PGPORT=5432 supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
P="psql -U ${PGUSER:-postgres} -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists ascension_rls_test" -c "create database ascension_rls_test"
$P -d ascension_rls_test -f supabase/tests/00_supabase_stub.sql
$P -d ascension_rls_test -f supabase/migrations/0001_init.sql
$P -d ascension_rls_test -f supabase/seed.sql
psql -U "${PGUSER:-postgres}" -d ascension_rls_test -q -t -f supabase/tests/rls_test.sql
