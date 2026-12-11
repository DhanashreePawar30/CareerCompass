import { FiroBSixScores } from '../../schemas/firoBContract.js';
import {
  FIROB_SCORE_KEYS,
  FiroBReportContextItem,
  FiroBReportContextOptions,
  FiroBReportContextResult,
  FiroBRuleRecord,
  POLICY_WEIGHT,
  REPORT_CONTEXT_FIELDS,
} from './firobTypes.js';
import { validateFiroBScores } from './firobValidationService.js';
import { calculateFiroBDerivedMetrics } from './firobMetricsService.js';
import { assertFiroBReleaseAllowed, DEFAULT_APPROVAL_GATES } from './releasePolicyService.js';

type TokenType =
  | 'NUMBER'
  | 'IDENT'
  | 'OP'
  | 'CMP'
  | 'LPAREN'
  | 'RPAREN'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
}

export type ExprNode =
  | { kind: 'const'; value: number | boolean }
  | { kind: 'var'; name: keyof FiroBSixScores }
  | { kind: 'unary'; op: '+' | '-'; operand: ExprNode }
  | { kind: 'bin'; op: '+' | '-'; left: ExprNode; right: ExprNode }
  | { kind: 'abs'; arg: ExprNode }
  | { kind: 'cmp'; ops: Array<'<' | '<=' | '>' | '>=' | '==' | '!='>; operands: ExprNode[] }
  | { kind: 'bool'; op: 'and' | 'or'; values: ExprNode[] };

const VALID_KEYS = new Set<string>(FIROB_SCORE_KEYS);

/**
 * Mirrors rule_matcher.py normalize(raw) before AST parsing.
 */
export function normalizeConditionExpression(raw: string): string {
  if (raw.trim().toUpperCase() === 'ALWAYS') {
    return 'True';
  }
  let x = raw.replace(/\bAND\b/gi, 'and');
  x = x.replace(/\bOR\b/gi, 'or');
  x = x.replace(/\bABS\s*\(/gi, 'abs(');
  x = x.replace(/<>/g, '!=');
  x = x.replace(/(?<![!<>=])=(?!=)/g, '==');
  return x;
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    const two = expr.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '==' || two === '!=') {
      tokens.push({ type: 'CMP', value: two });
      i += 2;
      continue;
    }

    if (ch === '<' || ch === '>') {
      tokens.push({ type: 'CMP', value: ch });
      i += 1;
      continue;
    }

    if (ch === '+' || ch === '-') {
      tokens.push({ type: 'OP', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: ch });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ch });
      i += 1;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[0-9]/.test(expr[j])) {
        j += 1;
      }
      if (j < expr.length && expr[j] === '.') {
        throw new Error(`Unsupported decimal literal in expression: ${expr}`);
      }
      tokens.push({ type: 'NUMBER', value: expr.slice(i, j) });
      i = j;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) {
        j += 1;
      }
      tokens.push({ type: 'IDENT', value: expr.slice(i, j) });
      i = j;
      continue;
    }

    throw new Error(`Unexpected character '${ch}' in expression: ${expr}`);
  }

  tokens.push({ type: 'EOF', value: '' });
  return tokens;
}

/**
 * Parses a normalized FIRO-B rule expression into a restricted AST (no eval).
 */
export function parseConditionExpression(rawExpression: string): ExprNode {
  const normalized = normalizeConditionExpression(rawExpression);
  const tokens = tokenize(normalized);
  let pos = 0;

  const peek = (): Token => tokens[pos];
  const consume = (): Token => {
    const tok = tokens[pos];
    pos += 1;
    return tok;
  };

  function parseOr(): ExprNode {
    const values: ExprNode[] = [parseAnd()];
    while (peek().type === 'IDENT' && peek().value === 'or') {
      consume();
      values.push(parseAnd());
    }
    return values.length === 1 ? values[0] : { kind: 'bool', op: 'or', values };
  }

  function parseAnd(): ExprNode {
    const values: ExprNode[] = [parseComparison()];
    while (peek().type === 'IDENT' && peek().value === 'and') {
      consume();
      values.push(parseComparison());
    }
    return values.length === 1 ? values[0] : { kind: 'bool', op: 'and', values };
  }

  function parseComparison(): ExprNode {
    const operands: ExprNode[] = [parseAdditive()];
    const ops: Array<'<' | '<=' | '>' | '>=' | '==' | '!='> = [];
    while (peek().type === 'CMP') {
      ops.push(consume().value as '<' | '<=' | '>' | '>=' | '==' | '!=');
      operands.push(parseAdditive());
    }
    return ops.length === 0 ? operands[0] : { kind: 'cmp', ops, operands };
  }

  function parseAdditive(): ExprNode {
    let node = parseUnary();
    while (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value as '+' | '-';
      const right = parseUnary();
      node = { kind: 'bin', op, left: node, right };
    }
    return node;
  }

  function parseUnary(): ExprNode {
    if (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value as '+' | '-';
      return { kind: 'unary', op, operand: parseUnary() };
    }
    return parsePrimary();
  }

  function parsePrimary(): ExprNode {
    const tok = peek();
    if (tok.type === 'NUMBER') {
      consume();
      return { kind: 'const', value: Number.parseInt(tok.value, 10) };
    }

    if (tok.type === 'IDENT') {
      consume();
      if (tok.value === 'True' || tok.value === 'true') {
        return { kind: 'const', value: true };
      }
      if (tok.value === 'False' || tok.value === 'false') {
        return { kind: 'const', value: false };
      }
      if (tok.value === 'abs') {
        if (peek().type !== 'LPAREN') {
          throw new Error(`Expected '(' after abs in expression: ${rawExpression}`);
        }
        consume();
        const arg = parseOr();
        if (peek().type !== 'RPAREN') {
          throw new Error(`Expected ')' after abs argument in expression: ${rawExpression}`);
        }
        consume();
        return { kind: 'abs', arg };
      }
      if (VALID_KEYS.has(tok.value)) {
        return { kind: 'var', name: tok.value as keyof FiroBSixScores };
      }
      throw new Error(`Unapproved identifier '${tok.value}' in expression: ${rawExpression}`);
    }

    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseOr();
      if (peek().type !== 'RPAREN') {
        throw new Error(`Unmatched '(' in expression: ${rawExpression}`);
      }
      consume();
      return inner;
    }

    throw new Error(`Unapproved or malformed expression: ${rawExpression}`);
  }

  const ast = parseOr();
  if (peek().type !== 'EOF') {
    throw new Error(`Unexpected trailing token '${peek().value}' in expression: ${rawExpression}`);
  }
  return ast;
}

function toNumeric(val: number | boolean): number {
  return typeof val === 'boolean' ? (val ? 1 : 0) : val;
}

function toBoolean(val: number | boolean): boolean {
  return typeof val === 'boolean' ? val : val !== 0;
}

export function evaluateAst(node: ExprNode, context: FiroBSixScores): number | boolean {
  switch (node.kind) {
    case 'const':
      return node.value;
    case 'var':
      return context[node.name];
    case 'unary': {
      const inner = toNumeric(evaluateAst(node.operand, context));
      return node.op === '-' ? -inner : inner;
    }
    case 'bin': {
      const a = toNumeric(evaluateAst(node.left, context));
      const b = toNumeric(evaluateAst(node.right, context));
      return node.op === '+' ? a + b : a - b;
    }
    case 'abs':
      return Math.abs(toNumeric(evaluateAst(node.arg, context)));
    case 'bool': {
      if (node.op === 'and') {
        for (const child of node.values) {
          if (!toBoolean(evaluateAst(child, context))) return false;
        }
        return true;
      }
      for (const child of node.values) {
        if (toBoolean(evaluateAst(child, context))) return true;
      }
      return false;
    }
    case 'cmp': {
      let lhs = toNumeric(evaluateAst(node.operands[0], context));
      for (let i = 0; i < node.ops.length; i += 1) {
        const rhs = toNumeric(evaluateAst(node.operands[i + 1], context));
        const op = node.ops[i];
        let ok = false;
        if (op === '<') ok = lhs < rhs;
        else if (op === '<=') ok = lhs <= rhs;
        else if (op === '>') ok = lhs > rhs;
        else if (op === '>=') ok = lhs >= rhs;
        else if (op === '==') ok = lhs === rhs;
        else if (op === '!=') ok = lhs !== rhs;
        if (!ok) return false;
        lhs = rhs;
      }
      return true;
    }
  }
}

/**
 * Evaluates a single condition expression against validated six scores.
 */
export function evaluateRuleExpression(expression: string, scores: FiroBSixScores | unknown): boolean {
  const validScores = validateFiroBScores(scores);
  const ast = parseConditionExpression(expression);
  return toBoolean(evaluateAst(ast, validScores));
}

/**
 * Matches all non-GOVERNANCE rules in exact rules.json order.
 */
export function matchAllRules(
  scores: FiroBSixScores | unknown,
  rules: FiroBRuleRecord[]
): FiroBRuleRecord[] {
  const validScores = validateFiroBScores(scores);
  return rules.filter(
    (rule) =>
      rule.rule_layer !== 'GOVERNANCE' &&
      evaluateRuleExpression(rule.condition_expression, validScores)
  );
}

/**
 * Verifies exact structural coverage matching rule_matcher.py assert_classification_coverage().
 */
export function assertClassificationCoverage(matched: FiroBRuleRecord[]): void {
  const dimensions = ['Inclusion', 'Control', 'Affection'] as const;
  const perDimensionExpectations: ReadonlyArray<readonly [string, number]> = [
    ['INDIVIDUAL', 2],
    ['PAIR_COMBINATION', 1],
    ['GAP_MAGNITUDE', 1],
    ['GAP_DIRECTION', 1],
    ['DIMENSION_TOTAL', 1],
  ];

  for (const dim of dimensions) {
    for (const [layer, expected] of perDimensionExpectations) {
      const count = matched.filter(
        (r) => r.dimension === dim && r.rule_layer === layer
      ).length;
      if (count !== expected) {
        throw new Error(`Coverage failed: ${dim} ${layer} expected ${expected}, got ${count}`);
      }
    }
  }

  const globalExpectations: ReadonlyArray<readonly [string, number]> = [
    ['GLOBAL_TOTAL', 2],
    ['OVERALL_NEED', 1],
    ['DOMINANCE', 1],
  ];

  for (const [layer, needed] of globalExpectations) {
    const count = matched.filter((r) => r.rule_layer === layer).length;
    if (count !== needed) {
      throw new Error(`Coverage failed for ${layer}`);
    }
  }
}

function projectReportContextItem(rule: FiroBRuleRecord): FiroBReportContextItem {
  const item = {} as FiroBReportContextItem;
  for (const field of REPORT_CONTEXT_FIELDS) {
    (item as Record<string, unknown>)[field] = rule[field];
  }
  return item;
}

/**
 * Builds the deterministic FIRO-B rule-match report context, preserving exact
 * rule_matcher.py report_context() behaviour and enforcing fail-closed release guards.
 */
export function buildFiroBReportContext(
  scores: FiroBSixScores | unknown,
  rules: FiroBRuleRecord[],
  options: FiroBReportContextOptions = {}
): FiroBReportContextResult {
  const prototype = options.prototype === true;
  const requestedMode = options.releaseMode ?? (prototype ? 'SYNTHETIC_PROTOTYPE' : 'PARTICIPANT_RELEASE');

  if (!prototype || requestedMode === 'PARTICIPANT_RELEASE') {
    // Enforce centralized 5-gate release policy before rule filtering
    assertFiroBReleaseAllowed(requestedMode, DEFAULT_APPROVAL_GATES);
  }

  const x = validateFiroBScores(scores);
  const matches = matchAllRules(x, rules);
  assertClassificationCoverage(matches);

  let allowed: FiroBRuleRecord[];
  if (prototype) {
    allowed = matches.filter((r) => (POLICY_WEIGHT[r.report_policy] ?? 0) > 0);
  } else {
    allowed = matches.filter(
      (r) =>
        r.review_status === 'APPROVED' &&
        (POLICY_WEIGHT[r.report_policy] ?? 0) > 0 &&
        r.practitioner_signoff_v21 === 'APPROVED' &&
        r.source_verification_v21 === 'VERIFIED' &&
        r.real_participant_release_v21 === 'ALLOWED' &&
        r.usage_rights === 'CLEARED'
    );
    const coreCount = allowed.filter((r) => r.report_policy === 'CORE_DRAFT').length;
    if (coreCount !== 13) {
      const err = new Error(
        `Production blocked: ${coreCount}/13 mandatory core matches are practitioner-approved`
      );
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }
  }

  const core = allowed.filter((r) => r.report_policy === 'CORE_DRAFT');
  const support = allowed
    .filter((r) => r.report_policy === 'SUPPORT_DRAFT')
    .sort((a, b) => Number(b.priority) - Number(a.priority))
    .slice(0, 9);
  const optional = allowed
    .filter((r) => r.report_policy === 'OPTIONAL_DRAFT')
    .sort((a, b) => Number(b.priority) - Number(a.priority))
    .slice(0, 4);

  const selected = [...core, ...support, ...optional];

  return {
    scores: x,
    score_summary: calculateFiroBDerivedMetrics(x),
    matched_rule_ids: matches.map((r) => r.rule_id),
    report_rule_ids: selected.map((r) => r.rule_id),
    report_context: selected.map(projectReportContextItem),
    prototype,
    rulebook_version: '2.1.0',
    limitations:
      'Draft FIRO-B-informed insights; not an authorized or practitioner-validated FIRO-B report.',
  };
}
