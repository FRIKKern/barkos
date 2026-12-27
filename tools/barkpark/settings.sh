# Read by the other scripts. Everything they agree on stands here, and only here.

SHA=b40239d92c0893021a74c691e4fcf125dd43c7a4   # the version these scripts are read against. Another one must be read anew
REPO=FRIKKern/barkpark

PORT=18400          # Barkpark, on 127.0.0.1
PG_PORT=18433       # its database, on 127.0.0.1
PAGE_PORT=${PAGE_PORT:-18960}   # where the BarkOS page is opened, on your own machine; Barkpark lets in that address only

WHO=barkos          # a user of its own: Postgres refuses to run as root
BASE=/srv/barkos    # everything we make is in here. Short, because Barkpark puts a socket in it and long paths fail
SECRET=$BASE/secret
SITE=http://127.0.0.1:$PORT
SCOPE=$SITE/w/kelvin/p/default

OTP=27.3.4.16       # the Erlang and Elixir of Barkpark's own images (deploy/image.tool-versions)
ELIXIR=1.18.4
PG_BIN=/usr/lib/postgresql/16/bin

umask 077           # whatever is written, a key too, is for its owner alone from the first byte

step() { printf '\n== %s\n' "$*"; }
stop() { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }

# Runs a command as our user, in its own folder, with nothing from root's surroundings but what stands here.
as_barkos() {
  runuser -u "$WHO" -- env -C "$BASE" -i HOME="$BASE" USER="$WHO" SHELL=/bin/bash LANG=C.UTF-8 LC_ALL=C.UTF-8 \
    PATH="$BASE/otp/bin:$BASE/elixir/bin:/usr/bin:/bin" CC=/usr/bin/gcc \
    BARKPARK_HOME="$BASE/home" BARKPARK_PG_PORT="$PG_PORT" BARKPARK_PG_BIN="$PG_BIN" PORT="$PORT" \
    "$@"
}

# TCP ports that answer to others than this machine, without SSH. Empty is what we want.
open_ports() {
  ss -Hltn | awk '{ print $4 }' | grep -Ev '^(127\.|\[::1\]|\[::ffff:127\.)' | grep -Ev ':22$' || true
}
