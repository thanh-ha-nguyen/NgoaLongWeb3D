#!/usr/bin/env bash
set -euo pipefail

REPO="${GITHUB_REPOSITORY:-thanh-ha-nguyen/NgoaLongWeb3D}"

echo "=== Open Milestones ==="
gh api "repos/${REPO}/milestones?state=open" \
  --jq '.[] | {number, title, open_issues, closed_issues, due_on, description}'

echo "=== Open Issues ==="
gh api "repos/${REPO}/issues?state=open&per_page=100" \
  --jq '[.[] | select(.pull_request == null) | {number, title, type: (.type.name // null), status: (if (.status | type) == "object" then (.status.name // null) else (.status // null) end), milestone: .milestone.title, labels: [.labels[].name], parent: (.parent_issue_url // null), sub_issues: (.sub_issue_summary // null), blocked_by_count: (.issue_dependencies_summary.blocked_by // 0), blocking_count: (.issue_dependencies_summary.blocking // 0), updated_at}]'

echo "=== Open PRs (NgoaLongWeb3D) ==="
gh pr list --repo "${REPO}" --state open \
  --json number,title,headRefName,headRefOid,baseRefName,isDraft,labels,reviewDecision,mergeable

echo "=== Open PRs (NgoaLongWeb3D-GameAssets) ==="
gh pr list --repo "thanh-ha-nguyen/NgoaLongWeb3D-GameAssets" --state open \
  --json number,title,headRefName,headRefOid,baseRefName,isDraft,labels,reviewDecision,mergeable
