import ts = require('typescript');
import type { BindingScope } from './provenance-values';
import { lookupBindingProvenance } from './provenance-values';

type Truthiness = 'always-truthy' | 'always-falsy' | 'unknown';

type Nullishness = 'always-nullish' | 'never-nullish' | 'unknown';

interface ExpressionValueFacts {
  truthiness: Truthiness;
  nullishness: Nullishness;
}

export function unwrapExpression(expression: ts.Expression | undefined): ts.Expression | undefined {
  let current = expression;
  while (
    current
    && (ts.isParenthesizedExpression(current)
      || ts.isAsExpression(current)
      || ts.isTypeAssertionExpression(current)
      || ts.isNonNullExpression(current))
  ) {
    current = current.expression;
  }
  return current;
}

function expressionValueFacts(truthiness: Truthiness, nullishness: Nullishness): ExpressionValueFacts {
  return { truthiness, nullishness };
}

function mergeTruthiness(left: Truthiness, right: Truthiness): Truthiness {
  return left === right ? left : 'unknown';
}

function mergeNullishness(left: Nullishness, right: Nullishness): Nullishness {
  return left === right ? left : 'unknown';
}

function mergeExpressionValueFacts(left: ExpressionValueFacts, right: ExpressionValueFacts): ExpressionValueFacts {
  return expressionValueFacts(
    mergeTruthiness(left.truthiness, right.truthiness),
    mergeNullishness(left.nullishness, right.nullishness)
  );
}

function logicalExpressionValueFacts(operatorToken: number, left: ExpressionValueFacts, right: ExpressionValueFacts): ExpressionValueFacts {
  if (operatorToken === ts.SyntaxKind.BarBarToken) {
    if (left.truthiness === 'always-truthy') {
      return left;
    }
    if (left.truthiness === 'always-falsy') {
      return right;
    }
    return mergeExpressionValueFacts(left, right);
  }
  if (operatorToken === ts.SyntaxKind.AmpersandAmpersandToken) {
    if (left.truthiness === 'always-falsy') {
      return left;
    }
    if (left.truthiness === 'always-truthy') {
      return right;
    }
    return mergeExpressionValueFacts(left, right);
  }
  if (operatorToken === ts.SyntaxKind.QuestionQuestionToken) {
    if (left.nullishness === 'never-nullish') {
      return left;
    }
    if (left.nullishness === 'always-nullish') {
      return right;
    }
    return mergeExpressionValueFacts(left, right);
  }
  return expressionValueFacts('unknown', 'unknown');
}

function literalExpressionValueFacts(candidate: ts.Expression): ExpressionValueFacts | undefined {
  if (candidate.kind === ts.SyntaxKind.NullKeyword) {
    return expressionValueFacts('always-falsy', 'always-nullish');
  }
  if (candidate.kind === ts.SyntaxKind.TrueKeyword) {
    return expressionValueFacts('always-truthy', 'never-nullish');
  }
  if (candidate.kind === ts.SyntaxKind.FalseKeyword) {
    return expressionValueFacts('always-falsy', 'never-nullish');
  }
  if (ts.isStringLiteral(candidate) || ts.isNoSubstitutionTemplateLiteral(candidate)) {
    return expressionValueFacts(candidate.text.length > 0 ? 'always-truthy' : 'always-falsy', 'never-nullish');
  }
  if (ts.isNumericLiteral(candidate)) {
    return expressionValueFacts(Number(candidate.text) === 0 ? 'always-falsy' : 'always-truthy', 'never-nullish');
  }
  if (ts.isBigIntLiteral(candidate)) {
    return expressionValueFacts(candidate.text === '0n' ? 'always-falsy' : 'always-truthy', 'never-nullish');
  }
  if (
    ts.isRegularExpressionLiteral(candidate)
    || ts.isObjectLiteralExpression(candidate)
    || ts.isArrayLiteralExpression(candidate)
    || ts.isFunctionExpression(candidate)
    || ts.isArrowFunction(candidate)
    || ts.isClassExpression(candidate)
    || ts.isNewExpression(candidate)
  ) {
    return expressionValueFacts('always-truthy', 'never-nullish');
  }
  return undefined;
}

function conditionalExpressionValueFacts(node: ts.ConditionalExpression, scope: BindingScope): ExpressionValueFacts {
  const conditionFacts = expressionFacts(node.condition, scope);
  if (conditionFacts.truthiness === 'always-truthy') {
    return expressionFacts(node.whenTrue, scope);
  }
  if (conditionFacts.truthiness === 'always-falsy') {
    return expressionFacts(node.whenFalse, scope);
  }
  return mergeExpressionValueFacts(expressionFacts(node.whenTrue, scope), expressionFacts(node.whenFalse, scope));
}

export function expressionFacts(expression: ts.Expression | undefined, scope: BindingScope): ExpressionValueFacts {
  const candidate = unwrapExpression(expression);
  if (!candidate) {
    return expressionValueFacts('unknown', 'unknown');
  }
  const literalFacts = literalExpressionValueFacts(candidate);
  if (literalFacts) {
    return literalFacts;
  }
  if (ts.isIdentifier(candidate)) {
    if (candidate.text === 'undefined') {
      return expressionValueFacts('always-falsy', 'always-nullish');
    }
    const binding = lookupBindingProvenance(scope, candidate.text);
    if (binding.state === 'always') {
      return expressionValueFacts('always-truthy', 'never-nullish');
    }
    return expressionValueFacts('unknown', 'unknown');
  }
  if (ts.isBinaryExpression(candidate) && candidate.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    return expressionFacts(candidate.right, scope);
  }
  if (ts.isBinaryExpression(candidate) && candidate.operatorToken.kind === ts.SyntaxKind.CommaToken) {
    return expressionFacts(candidate.right, scope);
  }
  if (ts.isBinaryExpression(candidate) && (
    candidate.operatorToken.kind === ts.SyntaxKind.BarBarToken
    || candidate.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    || candidate.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
  )) {
    return logicalExpressionValueFacts(
      candidate.operatorToken.kind,
      expressionFacts(candidate.left, scope),
      expressionFacts(candidate.right, scope)
    );
  }
  if (ts.isConditionalExpression(candidate)) {
    return conditionalExpressionValueFacts(candidate, scope);
  }
  return expressionValueFacts('unknown', 'unknown');
}
