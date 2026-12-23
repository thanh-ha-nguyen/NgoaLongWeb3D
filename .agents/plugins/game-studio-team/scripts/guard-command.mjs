#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function getCurrentBranch(cwd) {
  try {
    return execFileSync('git', ['-C', cwd, 'rev-parse', '--abbrev-ref', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

function isMergeInProgress(cwd) {
  try {
    execFileSync('git', ['-C', cwd, 'rev-parse', '--verify', 'MERGE_HEAD'], {
      stdio: 'ignore',
    })
    return true
  } catch {
    return false
  }
}

function deny(reason) {
  process.stdout.write(JSON.stringify({ decision: 'deny', reason }) + '\n')
  process.exit(0)
}

const raw = readStdin().trim()
if (!raw) {
  process.stdout.write('{}\n')
  process.exit(0)
}

let payload
try {
  payload = JSON.parse(raw)
} catch {
  process.stdout.write('{}\n')
  process.exit(0)
}

const cmd = String(payload?.toolCall?.args?.CommandLine ?? '')
const cwd = String(payload?.cwd ?? process.cwd())

if (/\bgit\s+(commit|push)\b[^\n;&|]*--no-verify\b/.test(cmd)) {
  deny('Blocked: --no-verify is forbidden. Fix hook, lint, or commitlint issues instead.')
}

if (/\bgit\s+push\b[^\n;&|]*(\s-f(\s|$)|--force(?:-with-lease)?\b)/.test(cmd)) {
  deny('Blocked: force-pushing is forbidden. Merge origin/main cleanly instead.')
}

if (/\bgit\s+add\b[^\n;&|]*\.(glb|mp4|gif)\b/i.test(cmd)) {
  deny('Blocked: do not stage .glb, .mp4, or .gif binaries in this repository.')
}

if (/\bgit\s+add\b[^\n;&|]*ngoalong-web3d-[^\s]*\.png\b/i.test(cmd)) {
  deny('Blocked: do not stage release PNG screenshots on main/feature branches; use release-media.')
}

if (/\bgit\s+commit\b/.test(cmd)) {
  const branch = getCurrentBranch(cwd)
  if (branch === 'main' && !isMergeInProgress(cwd)) {
    deny('Blocked: direct commits on main are forbidden. Create a feature/docs/chore/fix branch.')
  }
}

process.stdout.write('{}\n')
