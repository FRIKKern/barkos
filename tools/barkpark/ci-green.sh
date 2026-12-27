#!/bin/sh
# Is every check on our version of Barkpark finished and green? Ends with 0 only then.
# Reads GitHub's public pages without a key. Changes nothing.
set -eu
cd "$(dirname "$0")"
. ./settings.sh

API=https://api.github.com/repos/$REPO
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

# Every page of a list, and a stop if the number of lines isn't the number GitHub said there were.
all_of() { # <address> <name of the list>
  page=1
  : >"$WORK/$2"
  while :; do
    curl -fsS --retry 3 "$1&per_page=100&page=$page" >"$WORK/page" || stop "GitHub did not answer: $1"
    jq -c --arg list "$2" '.[$list][] | { name, status, conclusion, id, path, number: .run_number,
      suite: (.check_suite_id // .check_suite.id), app: .app.slug }' "$WORK/page" >>"$WORK/$2"
    [ "$(jq --arg list "$2" '.[$list] | length' "$WORK/page")" -eq 100 ] || break
    page=$((page + 1))
  done
  said=$(jq .total_count "$WORK/page")
  got=$(wc -l <"$WORK/$2" | tr -d ' ')
  [ "$got" -gt 0 ] || stop "GitHub shows no $2 for $SHA, and nothing is not green"
  [ "$got" -eq "$said" ] || stop "GitHub said $said $2 and gave $got"
  echo "$got $2"
}

all_of "$API/actions/runs?head_sha=$SHA" workflow_runs
all_of "$API/commits/$SHA/check-runs?filter=latest" check_runs

# One exception, for this one version, written out here so that it can't follow SHA to another. The census starts itself again and again, so one round of it is always waiting. That round is set aside if the
# last finished one is green. A round is known by its workflow's file, and its checks by the round, never by name alone.
CENSUS=.github/workflows/absent-context-census.yml
echo '[]' >"$WORK/aside"
if [ "$SHA" = b40239d92c0893021a74c691e4fcf125dd43c7a4 ]; then
  LAST=$(jq -rs --arg path "$CENSUS" 'map(select(.path == $path and .status == "completed")) | max_by(.number)
    | "\(.id // "none") \(.conclusion // "none")"' "$WORK/workflow_runs")
  [ "${LAST#* }" = success ] || stop "the last finished round of the census must be green, and it is: $LAST"
  echo "The census: relied on round ${LAST% *}, the last finished one, which is green"
  jq -s --arg path "$CENSUS" 'map(select(.path == $path and .status != "completed" and .suite != null) | .suite)' \
    "$WORK/workflow_runs" >"$WORK/aside"
fi

# "skipped" and "neutral" are how GitHub says that a check had nothing to do here.
cat "$WORK/workflow_runs" "$WORK/check_runs" | jq -r --arg path "$CENSUS" --slurpfile aside "$WORK/aside" '
  def green: .status == "completed" and (.conclusion == "success" or .conclusion == "skipped" or .conclusion == "neutral");
  def aside: .status != "completed" and (.suite as $suite | $aside[0] | any(. == $suite)) and
    (.path == $path or (.app == "github-actions" and
      (.name == "Census cadence (hold, re-arm)" or .name == "Absent required-context census")));
  select((green or aside) | not) | "  \(.status), \(.conclusion // "no result"): \(.name)"' >"$WORK/not-green"
if [ -s "$WORK/not-green" ]; then
  cat "$WORK/not-green"
  stop "CI on $SHA is not finished and green"
fi
echo "CI on $SHA is finished and green"
