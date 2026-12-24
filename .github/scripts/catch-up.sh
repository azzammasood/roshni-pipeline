#!/usr/bin/env bash
# Catch-up for dropped schedules (owner, 2026-12-05): GitHub runs scheduled workflows on a
# best-effort basis and under load starts them hours late or not at all (snapshot skipped
# 2026-12-03 and 2026-12-05; news ran 1-3 times a day instead of 8). Called by the watchdog:
# - snapshot: none started today (UTC) by SNAPSHOT_GRACE_H (default 3 h after midnight; the cron
#   is 00:30) -> dispatch it once; that run starts publish itself (snapshot.yml, last step: a
#   token-started run fires no workflow_run). Still once a day: a late schedule
#   that later starts finds the concurrency group busy and queues behind it, and the snapshot
#   store's ETag/If-Modified-Since keep a second fetch cheap.
# - news: the newest run started more than NEWS_MAX_AGE_H (default 4) ago and none is queued or
#   running -> dispatch it.
# Needs GH_TOKEN with actions: write. DRY_RUN=1 prints the dispatch commands instead.
set -euo pipefail
repo=${GITHUB_REPOSITORY:?}
grace_h=${SNAPSHOT_GRACE_H:-3}
news_max_h=${NEWS_MAX_AGE_H:-4}

act() {
  if [ -n "${DRY_RUN:-}" ]; then
    printf 'DRY_RUN:'
    printf ' %q' "$@"
    echo
  else
    "$@"
  fi
}

runs() { gh api "repos/${repo}/actions/workflows/$1/runs?per_page=1$2" "${@:3}"; }

now=$(date -u +%s)
today=$(date -u +%F)
hour=$(date -u +%-H)

# Runs of chosen sources (titled "snapshot (only ...)", snapshot.yml run-name) do not count.
started_today=$(gh api "repos/${repo}/actions/workflows/snapshot.yml/runs?per_page=100&created=%3E%3D${today}" \
  --jq '[.workflow_runs[] | select(.display_title | startswith("snapshot (only") | not)] | length')
if [ "$started_today" -gt 0 ]; then
  echo "snapshot: ${started_today} run(s) started today; nothing to do"
elif [ "$hour" -lt "$grace_h" ]; then
  echo "snapshot: none yet today, still inside the ${grace_h} h grace"
else
  echo "snapshot: no run started today by $(date -u +%H:%M) UTC; dispatching"
  act gh workflow run snapshot.yml --repo "$repo"
fi

busy=0
for s in queued in_progress waiting pending; do
  busy=$((busy + $(runs news.yml "&status=${s}" --jq .total_count)))
done
last=$(runs news.yml "" --jq '.workflow_runs[0].created_at // empty')
age_h=$(( (now - $(date -u -d "${last:-1970-01-01T00:00:00Z}" +%s)) / 3600 ))
if [ "$busy" -gt 0 ]; then
  echo "news: a run is queued or running; nothing to do"
elif [ "$age_h" -lt "$news_max_h" ]; then
  echo "news: last run ${age_h} h ago; nothing to do"
else
  echo "news: last run ${age_h} h ago (over ${news_max_h} h); dispatching"
  act gh workflow run news.yml --repo "$repo"
fi
