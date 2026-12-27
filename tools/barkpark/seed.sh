#!/bin/sh
# Puts Kelvin into the running Barkpark, and shows that the doors open and shut as they should. Run as root after setup.sh.
# Can be run again: what is there already stays as people have left it.
set -eu
cd "$(dirname "$0")"
. ./settings.sh
PICTURE=${PICTURE:-kelvin-two-light.jpg}

[ -f "$PICTURE" ] || stop "no picture at $PICTURE. Say where it is, the whole path, with PICTURE=…"
curl -fsS "$SITE/status.json" >/dev/null || stop "Barkpark does not answer at $SITE. Run setup.sh first"

step "1. The workspace, its types and its two members"
HERE=$BASE/tools
as_barkos mkdir -p "$HERE"
for file in place.exs types.json; do as_barkos tee "$HERE/$file" <"$file" >/dev/null; done
# As bin/barkpark does it itself: its settings and keys from the file, the database from its own helper.
as_barkos SECRET="$SECRET" HERE="$HERE" MIX_ENV=prod PHX_SCHEME=http bash -euc '
  cd "$HOME/src/api"
  set -a; . "$BARKPARK_HOME/.env"; set +a
  export DATABASE_URL="$(../bin/barkpark-pg url)"
  mix run --no-start "$HERE/place.exs"
'

# Signs somebody in. Passwords and keys go from file to file: a command line can be read by everybody on the machine.
sign_in() { # <nora|mateo>
  curl -fsS -H 'content-type: application/json' --data-binary "@$SECRET/$1.login.json" \
    -o "$SECRET/$1.session.json" "$SITE/v1/auth/login" || stop "$1 could not sign in"
  jq -er '"authorization: Bearer " + .token' "$SECRET/$1.session.json" >"$SECRET/$1.header"
}
sign_out() {
  for who in nora mateo; do
    [ ! -f "$SECRET/$who.header" ] || curl -sS -o /dev/null -X DELETE -H "@$SECRET/$who.header" "$SITE/v1/auth/logout" || true
    rm -f "$SECRET/$who.header" "$SECRET/$who.session.json" "$SECRET/$who.login.json"
  done
}
trap sign_out EXIT   # the keys are gone when we are, also if something fails
sign_in nora
sign_in mateo

step "2. The content, saved by Nora as an ordinary member"
jq --slurpfile user "$SECRET/accounts.json" '{ mutations: map(
     if ._type == "osPerson" then .user = ($user[0][._id] // "") else . end
     | { createIfNotExists: . }) }' content.json >"$SECRET/content.json"
curl -sS -H "@$SECRET/nora.header" -H 'content-type: application/json' --data-binary "@$SECRET/content.json" \
  -o "$SECRET/answer.json" "$SCOPE/v1/data/mutate/production"
jq -e '.results | group_by(.operation) | map("\(length) \(.[0].operation)")' "$SECRET/answer.json" \
  || { jq -c .error "$SECRET/answer.json"; stop "Barkpark did not take the content"; }
curl -sS -H "@$SECRET/nora.header" -F "file=@$PICTURE" -F "title=Front page still" -F "altText=Kelvin Two" \
  -o "$SECRET/answer.json" "$SCOPE/v1/media/production/upload"
jq -e .result.id "$SECRET/answer.json" \
  || { jq -c .error "$SECRET/answer.json"; stop "Barkpark did not take the picture"; }
rm -f "$SECRET/content.json" "$SECRET/answer.json"

step "3. The doors"
MARKETS=$SCOPE/v1/data/query/production/osMarket
answer() { curl -sS -o /dev/null -w '%{http_code}' "$@"; }
[ "$(curl -fsS -H "@$SECRET/mateo.header" "$MARKETS" | jq .result.count)" -eq 14 ] || stop "Mateo does not see fourteen markets"
echo "Mateo sees fourteen markets"
CODE=$(answer "$MARKETS")
case $CODE in 401 | 403) echo "a stranger sees nothing ($CODE)" ;; *) stop "a stranger got $CODE from $MARKETS" ;; esac
CODE=$(answer -H 'content-type: application/json' -d '{"email":"x@kelvin.example","password":"not-a-real-one-0"}' "$SITE/v1/auth/register")
[ "$CODE" = 403 ] || stop "somebody could make an account: $CODE"
echo "nobody can make an account ($CODE)"

step "Ready"
echo "The passwords, one line in each, readable by root and $WHO only. Fetch them to your own machine, never through a chat:"
for who in nora mateo; do
  echo "  $who@kelvin.example: (umask 077; ssh <machine> 'sudo cat $SECRET/$who.password' > <file on your machine>)"
done
echo "The tunnel from your machine, 127.0.0.1 at both ends:"
echo "  ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:$PORT:127.0.0.1:$PORT <you>@<machine>"
echo "Barkpark answers the page at http://127.0.0.1:$PAGE_PORT and at no other address."
