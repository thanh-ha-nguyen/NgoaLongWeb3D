import assert from 'node:assert/strict'
import test from 'node:test'
import {
  balanceE2eShards,
  extractTimingsFromPlaywrightJson,
  mergeTimingMaps,
} from '../scripts/balance-e2e-shards.mjs'
import { selectE2ePlan } from '../scripts/select-e2e.mjs'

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
