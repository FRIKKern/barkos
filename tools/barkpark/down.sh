#!/bin/sh
# Stops Barkpark and its database. With --wipe it also removes everything setup.sh and seed.sh made:
# the user, its folder with the database, the pictures and the passwords. Packages and the firewall stay.
set -eu
cd "$(dirname "$0")"
. ./settings.sh
[ "$(id -u)" -eq 0 ] || stop "run it as root"
case "${1:-}" in "" | --wipe) ;; *) stop "down.sh, or down.sh --wipe" ;; esac

if ! id "$WHO" >/dev/null 2>&1; then echo "There is no user $WHO, so nothing of ours runs here"; exit 0; fi

# It finds its own process by the port and by asking it, and never touches one it doesn't know.
[ ! -x "$BASE/src/bin/barkpark" ] || as_barkos "$BASE/src/bin/barkpark" stop
[ -z "$(ss -Hltn "sport = :$PORT or sport = :$PG_PORT")" ] || stop "something still answers on $PORT or $PG_PORT"
echo "Barkpark and its database are stopped"
[ "${1:-}" = --wipe ] || exit 0

# Only a folder with our own mark in it, so a wrong name in settings.sh can't cost anybody anything.
[ -f "$BASE/MADE-BY-BARKOS" ] || stop "$BASE has no mark from setup.sh, so I leave it alone"
sleep 2   # the last small helpers of a stopped Erlang need a moment
LEFT=$(ps -o pid=,args= -u "$WHO" || true)
[ -z "$LEFT" ] || stop "these still run as $WHO: $LEFT"
rm -rf -- "${BASE:?}"
userdel "$WHO"
rm -f /etc/postgresql-common/createcluster.d/barkos.conf
echo "$BASE and the user $WHO are gone"
