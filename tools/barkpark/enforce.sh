#!/bin/sh
# Makes Barkpark refuse what its types forbid, such as stock below zero. Without this it only warns, and saves it anyway:
# it enforces rules only for the datasets named here (api/config/runtime.exs:2051 at our version). Run as root, after
# seed.sh: sudo sh enforce.sh. Adds one line to Barkpark's settings and starts it again. Can be run twice.
set -eu
cd "$(dirname "$0")"
. ./settings.sh

[ "$(id -u)" -eq 0 ] || stop "run it as root"
ENV=$BASE/home/.env
[ -f "$ENV" ] || stop "no settings at $ENV. Run setup.sh first"

step "1. The setting"
if grep -q '^BARKPARK_SCHEMA_ENFORCE_DATASETS=' "$ENV"; then
  echo "It stands there already"
else
  printf '\nBARKPARK_SCHEMA_ENFORCE_DATASETS=production\n' | as_barkos tee -a "$ENV" >/dev/null
fi
[ "$(grep '^BARKPARK_SCHEMA_ENFORCE_DATASETS=' "$ENV")" = "BARKPARK_SCHEMA_ENFORCE_DATASETS=production" ] ||
  stop "the setting has another value than production. I have not started Barkpark again"

step "2. Barkpark again"
as_barkos "$BASE/src/bin/barkpark" stop
UP=yes
as_barkos "$BASE/src/bin/barkpark" up </dev/null || UP=no

step "3. Who can reach it?"   # asked however it went
OPEN=$(open_ports)
if [ -n "$OPEN" ]; then
  as_barkos "$BASE/src/bin/barkpark" stop || true
  stop "these answered to the net, so I have asked Barkpark to stop: $OPEN"
fi
[ $UP = yes ] || stop "Barkpark did not start. Why stands in $BASE/home/server.log"
curl -fsS -m 5 -o /dev/null "$SITE/status.json" || stop "Barkpark does not answer at $SITE"
echo "Only SSH answers to the net, and Barkpark refuses what its types forbid."
