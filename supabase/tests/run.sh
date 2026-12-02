#!/usr/bin/env bash
# 임시 Postgres 클러스터를 만들어 마이그레이션 + RLS 시나리오를 실행합니다.
# 사용법: bash supabase/tests/run.sh   (Postgres 16 바이너리 필요)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
TMP="$(mktemp -d)"
PORT="${PGPORT_TEST:-54329}"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$TMP"; RUN_AS=(runuser -u postgres --); fi
cleanup() { "${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" stop -m fast >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
"${RUN_AS[@]}" "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust --locale=C.UTF-8 >/dev/null
"${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -l "$TMP/log" start -w >/dev/null
export PGOPTIONS="-c client_min_messages=warning"
PSQL=("${RUN_AS[@]}" psql -X -q -v ON_ERROR_STOP=1 -h "$TMP" -p "$PORT" -U postgres -d postgres)
cat "$HERE/auth_mock.sql" "$HERE"/../migrations/*.sql | "${PSQL[@]}" >/dev/null
"${PSQL[@]}" -f - < "$HERE/rls_test.sql" 2>&1 | sed -e "/^$/d" -e 's/^psql:[^ ]* NOTICE:  //' -e 's/^NOTICE:  //'
