#!/usr/bin/env bash
set -euo pipefail

REPO="${GITHUB_REPOSITORY:-thanh-ha-nguyen/NgoaLongWeb3D}"

echo "=== Open Milestones ==="
gh api "repos/${REPO}/milestones?state=open" \
  --jq '.[] | {number, title, open_issues, closed_issues, due_on, description}'

echo "=== Open Issues ==="
gh api "repos/${REPO}/issues?state=open&per_page=100" \
  --jq '[.[] | select(.pull_request == null) | {number, title, status: .status, milestone: .milestone.title, labels: [.labels[].name], updated_at}]'

echo "=== Open PRs ==="
gh pr list --repo "${REPO}" --state open \
  --json number,title,headRefName,headRefOid,baseRefName,isDraft,labels,reviewDecision,mergeable
