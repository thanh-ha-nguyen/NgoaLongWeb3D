import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  balanceE2eShards,
  extractTimingsFromPlaywrightJson,
  mergeTimingMaps,
} from '../scripts/balance-e2e-shards.mjs'
import {
  canReuseCachedGlb,
  createPoolCooldown,
  fetchWithRetry,
  isRetryableResponse,
  parseRetryAfterMs,
  pruneStaleOutputs,
  runWithConcurrency,
} from '../scripts/pull-assets.mjs'
import { selectE2ePlan } from '../scripts/select-e2e.mjs'

function makeFakeGlb(size = 64) {
  const buf = Buffer.alloc(size)
  buf.writeUInt32LE(0x46546c67, 0) // 'glTF'
  return buf
}

test('selectE2ePlan always runs @smoke on 1 shard for non-spec changes or 1 modified spec', () => {
  assert.deepEqual(selectE2ePlan({ changedFiles: ['src/scene/buildings/armory.tsx'] }), {
    tags: ['@smoke'],
    grepPattern: '@smoke',
    modifiedSpecs: [],
    shards: ['1/1'],
  })

  const oneSpec = selectE2ePlan({
    changedFiles: ['tests/e2e/tavern.spec.ts', 'src/App.tsx'],
    existingFiles: new Set(['tests/e2e/tavern.spec.ts', 'src/App.tsx']),
  })
  assert.deepEqual(oneSpec, {
    tags: ['@smoke'],
    grepPattern: '@smoke',
    modifiedSpecs: ['tests/e2e/tavern.spec.ts'],
    shards: ['1/1'],
  })
})

test('selectE2ePlan shards 4 ways when multiple existing E2E specs are modified and ignores deleted/non-spec files', () => {
  const plan = selectE2ePlan({
    changedFiles: [
      'tests/e2e/tavern.spec.ts',
      'tests/e2e/battle-hud.spec.ts',
      'tests/e2e/deleted.spec.ts',
      'tests/game.test.ts',
    ],
    existingFiles: new Set([
      'tests/e2e/tavern.spec.ts',
      'tests/e2e/battle-hud.spec.ts',
      'tests/game.test.ts',
    ]),
  })
  assert.deepEqual(plan, {
    tags: ['@smoke'],
    grepPattern: '@smoke',
    modifiedSpecs: ['tests/e2e/battle-hud.spec.ts', 'tests/e2e/tavern.spec.ts'],
    shards: ['1/4', '2/4', '3/4', '4/4'],
  })
})

test('balanceE2eShards packs skewed durations evenly with LPT and falls back cleanly when timings are missing', () => {
  const specs = [
    'tests/e2e/a.spec.ts',
    'tests/e2e/b.spec.ts',
    'tests/e2e/c.spec.ts',
    'tests/e2e/d.spec.ts',
    'tests/e2e/e.spec.ts',
  ]
  const balanced = balanceE2eShards({
    specs,
    timings: {
      'tests/e2e/a.spec.ts': 300_000,
      'tests/e2e/b.spec.ts': 200_000,
      'tests/e2e/c.spec.ts': 180_000,
      'tests/e2e/d.spec.ts': 120_000,
      'tests/e2e/e.spec.ts': 100_000,
    },
    shardCount: 4,
  })
  assert.equal(balanced.length, 4)
  assert.deepEqual(
    balanced.map((entry) => entry.shard),
    ['1/4', '2/4', '3/4', '4/4'],
  )
  const totals = balanced.map((entry) => entry.estimatedMs)
  assert.equal(Math.max(...totals), 300_000)
  assert.equal(Math.min(...totals), 180_000)
  assert.deepEqual(balanced.flatMap((entry) => entry.specs).sort(), specs)

  const fallback = balanceE2eShards({ specs, timings: {}, shardCount: 4 })
  assert.equal(fallback.length, 4)
  assert.deepEqual(fallback.flatMap((entry) => entry.specs).sort(), specs)
})

test('extractTimingsFromPlaywrightJson and mergeTimingMaps sum nested suite durations accurately', () => {
  const extracted = extractTimingsFromPlaywrightJson({
    suites: [
      {
        file: '/repo/tests/e2e/smoke.spec.ts',
        specs: [
          {
            tests: [{ results: [{ duration: 15_200.4 }] }],
          },
        ],
        suites: [
          {
            specs: [
              {
                file: 'tests/e2e/tavern.spec.ts',
                tests: [{ results: [{ duration: 20_000 }, { duration: 10_000 }] }],
              },
            ],
          },
        ],
      },
    ],
  })

  assert.deepEqual(extracted.specs, {
    'tests/e2e/smoke.spec.ts': 15_200,
    'tests/e2e/tavern.spec.ts': 30_000,
  })

  const merged = mergeTimingMaps([
    extracted,
    { specs: { 'tests/e2e/tavern.spec.ts': 5_000, 'tests/e2e/bad.spec.ts': -1 } },
  ])
  assert.deepEqual(merged.specs, {
    'tests/e2e/smoke.spec.ts': 15_200,
    'tests/e2e/tavern.spec.ts': 35_000,
  })
  assert.ok(typeof merged.generatedAt === 'string' && merged.generatedAt.length > 0)
})

test('parseRetryAfterMs and isRetryableResponse classify transient vs fatal errors accurately', () => {
  const nowMs = Date.parse('2026-12-25T00:00:00Z')
  assert.equal(parseRetryAfterMs('5', nowMs), 5_000)
  assert.equal(parseRetryAfterMs('999', nowMs), 30_000)
  assert.equal(parseRetryAfterMs('Fri, 25 Dec 2026 00:00:12 GMT', nowMs), 12_000)
  assert.equal(parseRetryAfterMs('not-a-date', nowMs), null)
  assert.equal(parseRetryAfterMs(null, nowMs), null)

  assert.equal(isRetryableResponse(503), true)
  assert.equal(isRetryableResponse(429), true)
  assert.equal(isRetryableResponse(403, '{"reason":"RATE_LIMIT_EXCEEDED"}'), true)
  assert.equal(isRetryableResponse(403, '{"reason":"defaultPerMinutePerProject"}'), true)
  assert.equal(isRetryableResponse(403, '{"reason":"forbidden"}'), false)
  assert.equal(isRetryableResponse(404), false)
})

test('fetchWithRetry retries 503, 429 (honoring Retry-After), Drive 403 rate-limit, and network throws; fails fast on 404/403 permission', async () => {
  const sleeps = []
  const sleep = async (ms) => {
    sleeps.push(ms)
  }

  let calls = 0
  const okRes = await fetchWithRetry('https://example.test/asset', undefined, {
    sleep,
    random: () => 0,
    baseDelayMs: 100,
    fetchImpl: async () => {
      calls += 1
      if (calls === 1) return new Response('unavailable', { status: 503 })
      if (calls === 2) {
        return new Response('slow down', {
          status: 429,
          headers: { 'retry-after': '2' },
        })
      }
      if (calls === 3) {
        return new Response('{"error":{"reason":"rateLimitExceeded"}}', { status: 403 })
      }
      if (calls === 4) throw new TypeError('fetch failed')
      return new Response('ok', { status: 200 })
    },
  })
  assert.equal(okRes.status, 200)
  assert.equal(calls, 5)
  assert.deepEqual(sleeps, [100, 2_000, 400, 800])

  let fatalCalls = 0
  await assert.rejects(
    () =>
      fetchWithRetry('https://example.test/missing', undefined, {
        sleep,
        fetchImpl: async () => {
          fatalCalls += 1
          return new Response('nope', { status: 404 })
        },
      }),
    /HTTP 404/,
  )
  assert.equal(fatalCalls, 1)

  let permCalls = 0
  await assert.rejects(
    () =>
      fetchWithRetry('https://example.test/denied', undefined, {
        sleep,
        fetchImpl: async () => {
          permCalls += 1
          return new Response('{"error":"access denied"}', { status: 403 })
        },
      }),
    /HTTP 403/,
  )
  assert.equal(permCalls, 1)
})

test('runWithConcurrency caps active workers at N and preserves input result order', async () => {
  const items = [40, 10, 30, 5, 25, 15]
  let active = 0
  let peak = 0

  const results = await runWithConcurrency(items, 2, async (delayMs, idx) => {
    active += 1
    peak = Math.max(peak, active)
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    active -= 1
    return `${idx}:${delayMs}`
  })

  assert.ok(peak <= 2, `Expected peak concurrency <= 2, got ${peak}`)
  assert.deepEqual(
    results,
    items.map((delayMs, idx) => `${idx}:${delayMs}`),
  )
})

test('createPoolCooldown delays sibling workers until rate-limit window elapses', async () => {
  let fakeNow = 1_000
  const slept = []
  const cooldown = createPoolCooldown({
    now: () => fakeNow,
    sleep: async (ms) => {
      slept.push(ms)
      fakeNow += ms
    },
  })

  await cooldown.waitIfCoolingDown()
  assert.deepEqual(slept, [])

  cooldown.triggerCooldown(2_500)
  await cooldown.waitIfCoolingDown()
  assert.deepEqual(slept, [2_500])

  await cooldown.waitIfCoolingDown()
  assert.deepEqual(slept, [2_500])
})

test('canReuseCachedGlb and pruneStaleOutputs validate headers, Drive IDs, force flag, and orphan cleanup', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'ngoalong-pull-test-'))
  try {
    const activeGlb = path.join(tmpDir, 'buildings', 'main-hall', 'main-hall.low.glb')
    const staleGlb = path.join(tmpDir, 'buildings', 'old-hall', 'old-hall.low.glb')
    const corruptGlb = path.join(tmpDir, 'buildings', 'bad', 'bad.low.glb')
    const manifestPath = path.join(tmpDir, 'buildings', 'manifest.json')

    mkdirSync(path.dirname(activeGlb), { recursive: true })
    mkdirSync(path.dirname(staleGlb), { recursive: true })
    mkdirSync(path.dirname(corruptGlb), { recursive: true })

    const validBuf = makeFakeGlb(128)
    writeFileSync(activeGlb, validBuf)
    writeFileSync(staleGlb, makeFakeGlb(64))
    writeFileSync(corruptGlb, Buffer.from('not a glb binary at all!!'))
    writeFileSync(manifestPath, '[]')

    assert.equal(
      canReuseCachedGlb({
        outGlbPath: activeGlb,
        cachedEntry: { glbDriveId: 'drv-1', fileSizeBytes: 128 },
        expectedDriveId: 'drv-1',
        expectedSize: 128,
      }),
      true,
    )
    assert.equal(
      canReuseCachedGlb({
        outGlbPath: activeGlb,
        cachedEntry: { glbDriveId: 'drv-1', fileSizeBytes: 128 },
        expectedDriveId: 'drv-2',
      }),
      false,
    )
    assert.equal(
      canReuseCachedGlb({
        outGlbPath: activeGlb,
        cachedEntry: { glbDriveId: 'drv-1', fileSizeBytes: 128 },
        expectedDriveId: 'drv-1',
        force: true,
      }),
      false,
    )
    assert.equal(
      canReuseCachedGlb({
        outGlbPath: corruptGlb,
        cachedEntry: { glbDriveId: 'drv-bad', fileSizeBytes: 25 },
        expectedDriveId: 'drv-bad',
      }),
      false,
    )

    const removed = pruneStaleOutputs(tmpDir, new Set(['buildings/main-hall/main-hall.low.glb']))
    assert.deepEqual(removed, [
      'buildings/bad',
      'buildings/bad/bad.low.glb',
      'buildings/old-hall',
      'buildings/old-hall/old-hall.low.glb',
    ])
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
})
