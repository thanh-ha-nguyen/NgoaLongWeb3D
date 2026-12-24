#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <closed-issue-num>" >&2
  exit 1
fi

CLOSED_NUM="$1"
REPO="${GITHUB_REPOSITORY:-thanh-ha-nguyen/NgoaLongWeb3D}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

DEPS="$(gh api "repos/${REPO}/issues/${CLOSED_NUM}/dependencies/blocking" --jq '.[] | select(.state == "open") | .number')"
if [ -z "$DEPS" ]; then
  echo "No open dependents blocked by #${CLOSED_NUM}."
  exit 0
fi

for DEP_NUM in $DEPS; do
  IS_BLOCKED_LABEL="$(gh api "repos/${REPO}/issues/${DEP_NUM}" --jq '[.labels[].name] | index("status:blocked") != null')"
  STATUS="$(gh api "repos/${REPO}/issues/${DEP_NUM}" --jq 'if (.status | type) == "object" then (.status.name // "") else (.status // "") end')"
  OPEN_BLOCKERS="$(gh api "repos/${REPO}/issues/${DEP_NUM}/dependencies/blocked_by" --jq '[.[] | select(.state == "open") | .number] | length')"

  if [ "$IS_BLOCKED_LABEL" = "true" ]; then
    echo "Skipping #${DEP_NUM}: carries status:blocked."
    continue
  fi
  if [ "$OPEN_BLOCKERS" != "0" ]; then
    echo "Skipping #${DEP_NUM}: still has ${OPEN_BLOCKERS} open blocker(s)."
    continue
  fi
  if [ "$STATUS" = "Backlog" ] || [ -z "$STATUS" ]; then
    "${SCRIPT_DIR}/transition-issue.sh" "$DEP_NUM" "Todo"
    gh issue comment "$DEP_NUM" --repo "${REPO}" \
      --body "Unblocked after #${CLOSED_NUM} closed. Promoted to **Todo** (\`status:ready\`)."
  fi
done
