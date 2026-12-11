import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FiroBRuleIntegrityReport,
  FiroBRuleRecord,
  FiroBRulesPackage,
  POLICY_WEIGHT,
} from './firobTypes.js';
import { ExprNode, parseConditionExpression } from './firobRuleMatcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_RULES_PATH = path.resolve(__dirname, '../../../../rules.json');

const REQUIRED_RULE_STRING_FIELDS: ReadonlyArray<keyof FiroBRuleRecord> = [
  'rule_id',
  'rule_layer',
  'dimension',
  'condition_expression',
  'profile_label',
  'behavioral_description',
  'strengths',
  'areas_for_improvement',
  'rule_version',
  'evidence_class',
  'source_ids',
  'source_locator',
  'review_status',
  'report_policy',
  'report_section',
  'claim_strength',
  'retrieval_mode',
  'editorial_note',
  'usage_rights',
  'normalized_predicate',
  'report_slot_v21',
  'evidence_gate_v21',
  'source_verification_v21',
  'practitioner_signoff_v21',
  'real_participant_release_v21',
  'report_use_note_v21',
];

let cachedRules: FiroBRuleRecord[] | null = null;

function collectAstStats(
  node: ExprNode,
  operators: Set<string>,
  metrics: Set<string>,
  thresholds: Set<number>
): void {
  switch (node.kind) {
    case 'const':
      if (typeof node.value === 'number') {
        thresholds.add(node.value);
      }
      return;
    case 'var':
      metrics.add(node.name);
      return;
    case 'unary':
      operators.add(`unary:${node.op}`);
      collectAstStats(node.operand, operators, metrics, thresholds);
      return;
    case 'bin':
      operators.add(node.op);
      collectAstStats(node.left, operators, metrics, thresholds);
      collectAstStats(node.right, operators, metrics, thresholds);
      return;
    case 'abs':
      operators.add('abs');
      collectAstStats(node.arg, operators, metrics, thresholds);
      return;
    case 'bool':
      operators.add(node.op);
      for (const child of node.values) {
        collectAstStats(child, operators, metrics, thresholds);
      }
      return;
    case 'cmp':
      for (const op of node.ops) {
        operators.add(op);
      }
      for (const operand of node.operands) {
        collectAstStats(operand, operators, metrics, thresholds);
      }
      return;
  }
}

/**
 * Loads rules.json, verifies schema_version === "2.1.0" and unique rule_ids,
 * and validates every condition_expression AST.
 */
export function loadFiroBRules(filePath: string = DEFAULT_RULES_PATH): FiroBRuleRecord[] {
  if (filePath === DEFAULT_RULES_PATH && cachedRules) {
    return cachedRules;
  }

  const rawText = fs.readFileSync(filePath, 'utf8');
  const pkg = JSON.parse(rawText) as FiroBRulesPackage;

  if (pkg.schema_version !== '2.1.0') {
    throw new Error(`Unsupported FIRO-B rules schema_version: ${String(pkg.schema_version)}`);
  }
  if (!Array.isArray(pkg.rules)) {
    throw new Error('FIRO-B rules package missing rules array');
  }

  const seenIds = new Set<string>();
  for (const rule of pkg.rules) {
    if (seenIds.has(rule.rule_id)) {
      throw new Error(`Duplicate rule IDs: ${rule.rule_id}`);
    }
    seenIds.add(rule.rule_id);
  }

  if (filePath === DEFAULT_RULES_PATH) {
    cachedRules = pkg.rules;
  }
  return pkg.rules;
}

/**
 * Performs comprehensive integrity validation on the FIRO-B rules dataset.
 */
export function validateFiroBRuleDataset(
  filePath: string = DEFAULT_RULES_PATH
): FiroBRuleIntegrityReport {
  const errors: string[] = [];
  const operators = new Set<string>();
  const metrics = new Set<string>();
  const thresholds = new Set<number>();

  let pkg: FiroBRulesPackage;
  try {
    const rawText = fs.readFileSync(filePath, 'utf8');
    pkg = JSON.parse(rawText) as FiroBRulesPackage;
  } catch (err) {
    return {
      schemaVersion: 'unknown',
      totalRules: 0,
      evaluableRules: 0,
      governanceRules: 0,
      uniqueRuleIds: 0,
      operatorsUsed: [],
      metricsReferenced: [],
      numericThresholds: [],
      valid: false,
      errors: [`Failed to parse rules JSON: ${(err as Error).message}`],
    };
  }

  if (pkg.schema_version !== '2.1.0') {
    errors.push(`Expected schema_version 2.1.0, got ${String(pkg.schema_version)}`);
  }

  const rules = Array.isArray(pkg.rules) ? pkg.rules : [];
  if (!Array.isArray(pkg.rules)) {
    errors.push('rules field must be an array');
  }

  const seenIds = new Set<string>();
  let governanceRules = 0;

  for (let idx = 0; idx < rules.length; idx += 1) {
    const r = rules[idx];
    if (!r || typeof r !== 'object') {
      errors.push(`Rule at index ${idx} is not an object`);
      continue;
    }

    if (typeof r.rule_id !== 'string' || r.rule_id.trim().length === 0) {
      errors.push(`Rule at index ${idx} missing valid rule_id`);
    } else if (seenIds.has(r.rule_id)) {
      errors.push(`Duplicate rule_id: ${r.rule_id}`);
    } else {
      seenIds.add(r.rule_id);
    }

    for (const field of REQUIRED_RULE_STRING_FIELDS) {
      if (typeof r[field] !== 'string') {
        errors.push(`Rule ${r.rule_id ?? idx} missing string field ${String(field)}`);
      }
    }

    if (typeof r.priority !== 'number' || !Number.isInteger(r.priority)) {
      errors.push(`Rule ${r.rule_id ?? idx} has invalid priority: ${String(r.priority)}`);
    }

    if (!(r.report_policy in POLICY_WEIGHT)) {
      errors.push(`Rule ${r.rule_id ?? idx} has invalid report_policy: ${String(r.report_policy)}`);
    }

    if (r.rule_layer === 'GOVERNANCE') {
      governanceRules += 1;
    }

    try {
      const ast = parseConditionExpression(r.condition_expression);
      collectAstStats(ast, operators, metrics, thresholds);
    } catch (err) {
      errors.push(`Rule ${r.rule_id ?? idx} invalid condition_expression: ${(err as Error).message}`);
    }
  }

  return {
    schemaVersion: String(pkg.schema_version),
    totalRules: rules.length,
    evaluableRules: rules.length - governanceRules,
    governanceRules,
    uniqueRuleIds: seenIds.size,
    operatorsUsed: Array.from(operators).sort(),
    metricsReferenced: Array.from(metrics).sort(),
    numericThresholds: Array.from(thresholds).sort((a, b) => a - b),
    valid: errors.length === 0,
    errors,
  };
}
