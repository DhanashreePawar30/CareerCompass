import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateFiroBScores } from '../services/firob/firobValidationService.js';
import { calculateFiroBDerivedMetrics } from '../services/firob/firobMetricsService.js';
import { loadFiroBRules, validateFiroBRuleDataset } from '../services/firob/firobRuleLoader.js';
import {
  assertClassificationCoverage,
  buildFiroBReportContext,
  evaluateRuleExpression,
  matchAllRules,
} from '../services/firob/firobRuleMatcher.js';
import type { FiroBSixScores } from '../schemas/firoBContract.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../');

function findPythonExecutable(): string {
  const candidates = [
    process.env.PYTHON_BIN,
    'C:\\Users\\Tanishka Pawar\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\python\\python.exe',
    'python3',
    'python',
  ].filter((c): c is string => Boolean(c));

  for (const bin of candidates) {
    if (bin.includes('\\') && !fs.existsSync(bin)) {
      continue;
    }
    const res = spawnSync(bin, ['--version'], { encoding: 'utf8' });
    if (res.status === 0) {
      return bin;
    }
  }
  throw new Error('No working Python executable found for parity testing');
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

// ── Phase 5: Rule Data Integrity ───────────────────────────────────────────

test('FIRO-B rules.json passes full dataset integrity validation (228 rules)', () => {
  const report = validateFiroBRuleDataset();
  assert.equal(report.valid, true, `Integrity errors: ${report.errors.join('; ')}`);
  assert.equal(report.schemaVersion, '2.1.0');
  assert.equal(report.totalRules, 228);
  assert.equal(report.uniqueRuleIds, 228);
  assert.equal(report.governanceRules, 27);
  assert.equal(report.evaluableRules, 201);
  assert.deepEqual(report.metricsReferenced, ['eA', 'eC', 'eI', 'wA', 'wC', 'wI']);
});

// ── Phase 4A: Input Validation ─────────────────────────────────────────────

test('FIRO-B input validation accepts boundary 0 and 9 and rejects all invalid inputs', () => {
  assert.deepEqual(
    validateFiroBScores({ eI: 0, wI: 0, eC: 0, wC: 0, eA: 0, wA: 0 }),
    { eI: 0, wI: 0, eC: 0, wC: 0, eA: 0, wA: 0 }
  );
  assert.deepEqual(
    validateFiroBScores({ eI: 9, wI: 9, eC: 9, wC: 9, eA: 9, wA: 9 }),
    { eI: 9, wI: 9, eC: 9, wC: 9, eA: 9, wA: 9 }
  );

  const invalidCases: unknown[] = [
    { eI: -1, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 10, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 5.5, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 5, wI: 5, eC: 5, wC: 5, eA: 5 }, // missing wA
    { eI: null, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: '5', wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: true, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 5, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5, extra: 1 },
  ];

  for (const invalid of invalidCases) {
    assert.throws(() => validateFiroBScores(invalid));
  }
});

// ── Phase 4B: Derived Metric Verification ──────────────────────────────────

test('FIRO-B derived metrics match exact formulas across min, max, equal, and extreme gaps', () => {
  assert.deepEqual(
    calculateFiroBDerivedMetrics({ eI: 0, wI: 0, eC: 0, wC: 0, eA: 0, wA: 0 }),
    {
      TI: 0,
      TC: 0,
      TA: 0,
      TE: 0,
      TW: 0,
      ON: 0,
      signed_gaps: { Inclusion: 0, Control: 0, Affection: 0 },
      absolute_gap_index: 0,
    }
  );

  assert.deepEqual(
    calculateFiroBDerivedMetrics({ eI: 9, wI: 9, eC: 9, wC: 9, eA: 9, wA: 9 }),
    {
      TI: 18,
      TC: 18,
      TA: 18,
      TE: 27,
      TW: 27,
      ON: 54,
      signed_gaps: { Inclusion: 0, Control: 0, Affection: 0 },
      absolute_gap_index: 0,
    }
  );

  assert.deepEqual(
    calculateFiroBDerivedMetrics({ eI: 9, wI: 0, eC: 0, wC: 9, eA: 7, wA: 2 }),
    {
      TI: 9,
      TC: 9,
      TA: 9,
      TE: 16,
      TW: 11,
      ON: 27,
      signed_gaps: { Inclusion: 9, Control: -9, Affection: 5 },
      absolute_gap_index: 23,
    }
  );
});

// ── Phase 4C & 6: Boundary, Coverage & Release Guard Tests ─────────────────

test('FIRO-B rule matcher satisfies 300 dimension-pair coverage checks and blocks prototype=false', () => {
  const rules = loadFiroBRules();
  assert.equal(rules.length, 228);

  const keys: Array<keyof FiroBSixScores> = ['eI', 'wI', 'eC', 'wC', 'eA', 'wA'];
  for (let d = 0; d < 3; d += 1) {
    for (let e = 0; e <= 9; e += 1) {
      for (let w = 0; w <= 9; w += 1) {
        const scores: FiroBSixScores = { eI: 5, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 };
        scores[keys[2 * d]] = e;
        scores[keys[2 * d + 1]] = w;
        const matched = matchAllRules(scores, rules);
        assertClassificationCoverage(matched);
      }
    }
  }

  // GOVERNANCE rules (ALWAYS) are never included in matchAllRules
  const sampleMatched = matchAllRules({ eI: 3, wI: 7, eC: 5, wC: 2, eA: 6, wA: 8 }, rules);
  assert.ok(!sampleMatched.some((r) => r.rule_layer === 'GOVERNANCE'));

  // Release guard remains fail-closed for participant release
  assert.throws(
    () => buildFiroBReportContext({ eI: 5, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 }, rules, { prototype: false }),
    /blocked/i
  );

  // Expression evaluator supports fallback / no-match / boundary expressions
  assert.equal(evaluateRuleExpression('eI>=0 AND eI<=2', { eI: 2, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 }), true);
  assert.equal(evaluateRuleExpression('eI>=0 AND eI<=2', { eI: 3, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 }), false);
  assert.equal(evaluateRuleExpression('ABS(eI-wI)>=4', { eI: 2, wI: 6, eC: 5, wC: 5, eA: 5, wA: 5 }), true);
  assert.equal(evaluateRuleExpression('ABS(eI-wI)>=4', { eI: 3, wI: 6, eC: 5, wC: 5, eA: 5, wA: 5 }), false);
});

// ── Phase 4E: Live Python-to-TypeScript Parity Suite (250+ profiles) ───────

test('TypeScript matcher achieves 100% parity with Python rule_matcher.py across 250+ boundary and synthetic profiles', () => {
  const pythonBin = findPythonExecutable();
  const rules = loadFiroBRules();
  const report = validateFiroBRuleDataset();

  const profiles: FiroBSixScores[] = [
    // Extreme & uniform profiles
    { eI: 0, wI: 0, eC: 0, wC: 0, eA: 0, wA: 0 },
    { eI: 9, wI: 9, eC: 9, wC: 9, eA: 9, wA: 9 },
    { eI: 5, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 9, wI: 0, eC: 9, wC: 0, eA: 9, wA: 0 },
    { eI: 0, wI: 9, eC: 0, wC: 9, eA: 0, wA: 9 },
    { eI: 3, wI: 7, eC: 5, wC: 2, eA: 6, wA: 8 },
  ];

  // Threshold - 1, Threshold, Threshold + 1 sweeps across 0..9 for each score
  for (const t of report.numericThresholds) {
    if (t >= 0 && t <= 9) {
      for (const candidate of [t - 1, t, t + 1]) {
        if (candidate >= 0 && candidate <= 9) {
          profiles.push({
            eI: candidate,
            wI: 9 - candidate,
            eC: candidate,
            wC: (candidate + 3) % 10,
            eA: (candidate + 6) % 10,
            wA: 5,
          });
        }
      }
    }
  }

  // Deterministic seeded synthetic profiles to reach 250+ total cases
  const rng = createSeededRng(20261211);
  while (profiles.length < 260) {
    profiles.push({
      eI: Math.floor(rng() * 10),
      wI: Math.floor(rng() * 10),
      eC: Math.floor(rng() * 10),
      wC: Math.floor(rng() * 10),
      eA: Math.floor(rng() * 10),
      wA: Math.floor(rng() * 10),
    });
  }

  const pyScript = [
    'import json, sys',
    `sys.path.insert(0, ${JSON.stringify(REPO_ROOT)})`,
    'import rule_matcher as rm',
    'rules = rm.load_rules()',
    'profiles = json.loads(sys.stdin.read())',
    'out = [rm.report_context(p, rules, prototype=True) for p in profiles]',
    'print(json.dumps(out))',
  ].join('\n');

  const pyRun = spawnSync(pythonBin, ['-c', pyScript], {
    input: JSON.stringify(profiles),
    encoding: 'utf8',
    maxBuffer: 25 * 1024 * 1024,
  });

  assert.equal(pyRun.status, 0, `Python parity runner failed: ${pyRun.stderr}`);
  const pythonOutputs = JSON.parse(pyRun.stdout) as unknown[];
  assert.equal(pythonOutputs.length, profiles.length);

  for (let i = 0; i < profiles.length; i += 1) {
    const tsOutput = buildFiroBReportContext(profiles[i], rules, { prototype: true });
    assert.deepStrictEqual(
      tsOutput,
      pythonOutputs[i],
      `Parity mismatch at profile index ${i}: ${JSON.stringify(profiles[i])}`
    );
  }
});
