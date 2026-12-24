#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <issue-num> <Backlog|Todo|In progress|In review> [phase:artist|phase:developer|phase:tester|none] [extra-label]" >&2
  exit 1
fi

ISSUE_NUM="$1"
TARGET_STATUS="$2"
PHASE="${3:-none}"
EXTRA_LABEL="${4:-}"
REPO="${GITHUB_REPOSITORY:-thanh-ha-nguyen/NgoaLongWeb3D}"

case "$TARGET_STATUS" in
  "Backlog") STATUS_LABEL="status:needs-triage" ;;
  "Todo") STATUS_LABEL="status:ready" ;;
  "In progress") STATUS_LABEL="status:in-progress" ;;
  "In review") STATUS_LABEL="status:in-review" ;;
  *)
    echo "Invalid status: ${TARGET_STATUS}" >&2
    exit 1
    ;;
esac

# Always PATCH native status BEFORE adding phase:* so issue-intake.yml keeps phase labels
gh api -X PATCH "repos/${REPO}/issues/${ISSUE_NUM}" -f status="${TARGET_STATUS}" >/dev/null

ADD_LABELS="${STATUS_LABEL}"
if [ "$TARGET_STATUS" = "In progress" ] && [ "$PHASE" != "none" ]; then
  ADD_LABELS="${ADD_LABELS},${PHASE}"
fi
if [ -n "$EXTRA_LABEL" ]; then
  ADD_LABELS="${ADD_LABELS},${EXTRA_LABEL}"
fi

gh issue edit "$ISSUE_NUM" --repo "${REPO}" \
  --remove-label "status:needs-triage,status:ready,status:in-progress,status:in-review,phase:artist,phase:developer,phase:tester" \
  --add-label "${ADD_LABELS}"

echo "Issue #${ISSUE_NUM} -> ${TARGET_STATUS} (${ADD_LABELS})"
