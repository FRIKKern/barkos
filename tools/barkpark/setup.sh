#!/bin/sh
# An empty Ubuntu 24.04 → a running Barkpark that only the machine itself can reach. Run as root:
#   sudo sh setup.sh && sudo sh seed.sh
# Can be run again: it goes on where it stopped, and makes nothing twice.
set -eu
cd "$(dirname "$0")"
. ./settings.sh

step "1. Is this the place?"
# A new machine is still finishing itself, and holds the package lists meanwhile. It may end with "done, but": good enough.
! command -v cloud-init >/dev/null || cloud-init status --wait || echo "cloud-init was not quite happy; going on"
[ "$(id -u)" -eq 0 ] || stop "run it as root: it installs packages and makes the user $WHO"
. /etc/os-release
[ "$ID $VERSION_ID" = "ubuntu 24.04" ] || stop "written for Ubuntu 24.04, and this is $PRETTY_NAME"
[ "$(awk '/MemTotal/ { print int($2 / 1000000) }' /proc/meminfo)" -ge 7 ] || stop "compiling Barkpark wants about 8 GB of memory"
[ "$(df --output=avail -k /srv | tail -n 1)" -ge 15000000 ] || stop "15 GB free on /srv, please"
case "$(uname -m)" in   # sums from https://builds.hex.pm/builds/otp/<machine>/ubuntu-24.04/builds.txt
  x86_64)  ARCH=amd64; OTP_SUM=b929b15244fa9c44e610012b0e8582bd5b43819f186107ef3f1f1c2cbec3b351 ;;
  aarch64) ARCH=arm64; OTP_SUM=0b17a66d3f83748982fc77a9b420b0bee06e39a57cdc0b04a7f0b8e541c57815 ;;
  *) stop "no ready-made Erlang for $(uname -m)" ;;
esac
ELIXIR_SUM=98257c51bb8d0042c417638b4a109ce073b7044e60550887dfde5223cdea9c93

step "2. Is the firewall shut?"
# Only looks. If it isn't as it should be, it prints what would make it so, and stops.
WALL=$(ufw status verbose 2>/dev/null || true)
echo "${WALL:-no ufw here}"
OTHERS=$(echo "$WALL" | grep -E '(ALLOW|LIMIT)( IN| FWD)?  ' | grep -Ev '^(22|22/tcp|OpenSSH)( \((v6|OpenSSH|OpenSSH \(v6\))\))? ' || true)
if ! echo "$WALL" | grep -q '^Status: active' || ! echo "$WALL" | grep -q 'deny (incoming)' || [ -n "$OTHERS" ]; then
  echo "SSH in and nothing else is:  ufw default deny incoming && ufw allow 22/tcp && ufw --force enable"
  [ -z "$OTHERS" ] || echo "These lines let in more, and must go: $OTHERS"
  stop "the firewall lets in more than SSH, or is off. I have changed nothing"
fi
OPEN=$(open_ports)   # now, and not only after an hour of building
[ -z "$OPEN" ] || stop "something here answers to the net already, besides SSH: $OPEN"

step "3. Packages"
export DEBIAN_FRONTEND=noninteractive
install_() { ( umask 022; apt-get -o DPkg::Lock::Timeout=600 install -qy "$@" ); }   # others must be able to read what we install
apt-get -o DPkg::Lock::Timeout=600 update -q
install_ postgresql-common
# Without this line Ubuntu starts a database of its own on 5432. Barkpark brings its own, on $PG_PORT.
mkdir -p /etc/postgresql-common/createcluster.d
echo "create_main_cluster = false" >/etc/postgresql-common/createcluster.d/barkos.conf
install_ build-essential ca-certificates cmake curl git jq libncurses6 lsof postgresql-16 unzip

step "4. Is this version of Barkpark whole?"
sh ./ci-green.sh   # stops everything here unless all of CI is finished and green

step "5. A user of its own"
id "$WHO" >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin "$WHO"
mkdir -p "$BASE"
echo "made by tools/barkpark/setup.sh; down.sh --wipe removes this folder" >"$BASE/MADE-BY-BARKOS"
chown "$WHO:$WHO" "$BASE" "$BASE/MADE-BY-BARKOS"
as_barkos mkdir -p "$SECRET" "$BASE/home" "$BASE/media"

step "6. Erlang and Elixir, by their sums"
fetch() { # <address> <sum> <file>
  as_barkos curl -fsSL --retry 3 -o "$3" "$1"
  echo "$2  $3" | sha256sum -c -
}
if [ ! -x "$BASE/otp/bin/erl" ]; then
  fetch "https://builds.hex.pm/builds/otp/$ARCH/ubuntu-24.04/OTP-$OTP.tar.gz" "$OTP_SUM" "$BASE/otp.tar.gz"
  as_barkos rm -rf "$BASE/otp"
  as_barkos mkdir "$BASE/otp"
  as_barkos tar -xzf "$BASE/otp.tar.gz" -C "$BASE/otp" --strip-components=1
  as_barkos "$BASE/otp/Install" -minimal "$BASE/otp"   # writes its own place into erl
fi
if [ ! -x "$BASE/elixir/bin/mix" ]; then
  fetch "https://builds.hex.pm/builds/elixir/v$ELIXIR-otp-27.zip" "$ELIXIR_SUM" "$BASE/elixir.zip"
  as_barkos unzip -q -o "$BASE/elixir.zip" -d "$BASE/elixir"
fi
as_barkos elixir --version

step "7. Barkpark, at exactly $SHA"
if [ ! -d "$BASE/src/.git" ]; then
  as_barkos git init -q "$BASE/src"
  as_barkos git -C "$BASE/src" remote add origin "https://github.com/$REPO.git"
fi
as_barkos git -C "$BASE/src" fetch -q --depth 1 origin "$SHA"
as_barkos git -C "$BASE/src" -c advice.detachedHead=false checkout -q "$SHA"
[ "$(as_barkos git -C "$BASE/src" rev-parse HEAD)" = "$SHA" ] || stop "that is not the version we asked for"
[ -z "$(as_barkos git -C "$BASE/src" status --porcelain --untracked-files=no)" ] || stop "somebody has changed Barkpark's files"

step "8. Settings"
# Barkpark reads this file when it starts, and adds its own random keys to it. What stands in it already, wins.
if [ ! -f "$BASE/home/.env" ]; then
  as_barkos tee "$BASE/home/.env" >/dev/null <<END
PHX_HOST=127.0.0.1
# Without this Barkpark listens to the whole net.
BARKPARK_HTTP_IP=127.0.0.1
# The one page that may talk to it: BarkOS on your own machine, through the tunnel.
BARKPARK_ALWAYS_ALLOWED_ORIGINS=http://127.0.0.1:$PAGE_PORT,http://localhost:$PAGE_PORT
BARKPARK_MEDIA_DIR=$BASE/media
# Nobody else gets an account, no terminal in the web page, and no asking for newer versions.
BARKPARK_SIGNUP=off
BARKPARK_TMUX_CONSOLE=off
BARKPARK_CLAUDE_CHAT=off
BARKPARK_SELF_UPDATE_CHECK=off
END
fi

step "9. What Barkpark is built of"
as_barkos mix local.hex --force --if-missing
as_barkos mix local.rebar --force --if-missing
as_barkos env -C "$BASE/src/api" mix deps.get --check-locked   # "up" never does this, and says something else when it is missing

step "10. Up. The first time it compiles everything twice, and is silent for long stretches"
# Nothing after it with a |, not even head or tail: the server would hold the pipe open for ever.
up() { as_barkos "$BASE/src/bin/barkpark" up </dev/null; }
answers() { curl -fsS -m 5 -o /dev/null "$SITE/status.json" 2>/dev/null; }
UP=yes
if ! up; then
  # It gives Barkpark 60 seconds, and the first start can take longer. Barkpark goes on starting by itself, so we wait
  # for it before asking again: asked too early, there could be two of them.
  echo "No answer yet. Waiting for up to five minutes"
  tries=0
  until answers || [ $tries -ge 60 ]; do tries=$((tries + 1)); sleep 5; done
  up || UP=no
fi

step "11. Who can reach it?"   # asked however it went: what didn't answer may still be listening
ss -Hltnp
OPEN=$(open_ports)
if [ -n "$OPEN" ]; then
  as_barkos "$BASE/src/bin/barkpark" stop || true
  stop "these answered to the net: $OPEN. I have asked Barkpark to stop, and these still do: $(open_ports)"
fi
[ $UP = yes ] || stop "Barkpark did not start. Why stands in $BASE/home/server.log"
echo
echo "Only SSH answers to the net. Barkpark: $SITE. Its database: 127.0.0.1:$PG_PORT."
echo "Now: sudo sh seed.sh"
