#!/bin/sh
# Gives a running Barkpark the types in types.json that it doesn't have yet. Run as root:
#   sudo sh types.sh
# Only adds. A type that is there already is left as it is, and so are people, content, passwords and sign-ins.
# Barkpark is not started again: it looks up its types in the database. Can be run twice.
set -eu
cd "$(dirname "$0")"
. ./settings.sh

[ "$(id -u)" -eq 0 ] || stop "run it as root"
curl -fsS -m 5 -o /dev/null "$SITE/status.json" || stop "Barkpark does not answer at $SITE"

HERE=$BASE/tools
as_barkos mkdir -p "$HERE"
for file in types.exs types.json; do as_barkos tee "$HERE/$file" <"$file" >/dev/null; done
# The same way in as in seed.sh: Barkpark's own settings from its file, the database from its own helper.
as_barkos HERE="$HERE" MIX_ENV=prod PHX_SCHEME=http bash -euc '
  cd "$HOME/src/api"
  set -a; . "$BARKPARK_HOME/.env"; set +a
  export DATABASE_URL="$(../bin/barkpark-pg url)"
  mix run --no-start "$HERE/types.exs"
'
curl -fsS -m 5 -o /dev/null "$SITE/status.json" || stop "Barkpark answered before this, and does not now"
echo "Barkpark still answers at $SITE"
