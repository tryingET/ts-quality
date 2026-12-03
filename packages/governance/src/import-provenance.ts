import ts = require('typescript');
import { expressionFacts, unwrapExpression } from './expression-facts';
import type { BindingScope, ValueProvenance } from './provenance-values';
import {
  arrayElementProvenance,
  lookupBindingProvenance,
  mergeProvenance,
  objectPropertyProvenance,
  propertyAccessProvenance,
  propertyNameText,
  provenance
} from './provenance-values';

export type { BindingScope, RequireLikeState, ValueProvenance } from './provenance-values';
export { createBindingScope, provenance } from './provenance-values';

type BindingNameNode = ts.BindingName | undefined;

type BindingTargetNode = ts.Expression;

export function stringLikeModuleSpecifier(argument: ts.Node | undefined): string | undefined {
  if (!argument) {
    return undefined;
  }
  if (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument)) {
    return argument.text;
  }
  return undefined;
}

function assignBinding(scope: BindingScope, name: string, value: ValueProvenance): void {
  let current: BindingScope | undefined = scope;
  while (current) {
    if (current.bindings.has(name)) {
      current.bindings.set(name, value);
      return;
    }
    current = current.parent;
  }
  if (name !== 'require') {
    scope.bindings.set(name, value);
  }
}

function objectPropertyName(target: ts.BindingElement | ts.ObjectLiteralElementLike): string | undefined {
  if (ts.isBindingElement(target)) {
    return propertyNameText(target.propertyName ?? (ts.isIdentifier(target.name) ? target.name : undefined));
  }
  if (ts.isShorthandPropertyAssignment(target)) {
    return target.name.text;
  }
  if (ts.isPropertyAssignment(target)) {
    return propertyNameText(target.name);
  }
  return undefined;
}

function elementAccessKey(argumentExpression: ts.Expression | undefined): string | number | undefined {
  const candidate = unwrapExpression(argumentExpression);
  if (!candidate) {
    return undefined;
  }
  if (ts.isStringLiteral(candidate) || ts.isNoSubstitutionTemplateLiteral(candidate)) {
    return candidate.text;
  }
  if (ts.isNumericLiteral(candidate)) {
    return Number(candidate.text);
  }
  return undefined;
}

function arrayRestProvenance(value: ValueProvenance, startIndex: number): ValueProvenance {
  return provenance('never', {
    ...(value.arrayElements ? { arrayElements: value.arrayElements.slice(startIndex) } : {}),
    ...(value.arrayDynamic ? { arrayDynamic: true } : {})
  });
}

function objectRestProvenance(value: ValueProvenance, excludedKeys: Set<string>): ValueProvenance {
  const objectProperties = value.objectProperties
    ? new Map(Array.from(value.objectProperties.entries()).filter(([propertyName]) => !excludedKeys.has(propertyName)))
    : undefined;
  return provenance('never', {
    ...(objectProperties ? { objectProperties } : {}),
    ...(value.objectDynamic ? { objectDynamic: true } : {})
  });
}

function explicitObjectKeys(elements: Iterable<ts.BindingElement | ts.ObjectLiteralElementLike>): Set<string> {
  const keys = new Set<string>();
  for (const element of elements) {
    if (ts.isBindingElement(element)) {
      if (element.dotDotDotToken) {
        continue;
      }
      const propertyName = objectPropertyName(element);
      if (typeof propertyName === 'string') {
        keys.add(propertyName);
      }
      continue;
    }
    if (ts.isShorthandPropertyAssignment(element)) {
      keys.add(element.name.text);
      continue;
    }
    if (ts.isPropertyAssignment(element)) {
      const propertyName = propertyNameText(element.name);
      if (typeof propertyName === 'string') {
        keys.add(propertyName);
      }
    }
  }
  return keys;
}

function logicalExpressionProvenance(node: ts.BinaryExpression, scope: BindingScope): ValueProvenance {
  const leftFacts = expressionFacts(node.left, scope);
  const left = expressionProvenance(node.left, scope);
  const right = expressionProvenance(node.right, scope);
  if (node.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
    if (leftFacts.truthiness === 'always-truthy') {
      return left;
    }
    if (leftFacts.truthiness === 'always-falsy') {
      return right;
    }
    return mergeProvenance(left, right);
  }
  if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    if (leftFacts.truthiness === 'always-falsy') {
      return left;
    }
    if (leftFacts.truthiness === 'always-truthy') {
      return right;
    }
    return mergeProvenance(left, right);
  }
  if (node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
    if (leftFacts.nullishness === 'never-nullish') {
      return left;
    }
    if (leftFacts.nullishness === 'always-nullish') {
      return right;
    }
    return mergeProvenance(left, right);
  }
  return provenance('never');
}

function conditionalExpressionProvenance(node: ts.ConditionalExpression, scope: BindingScope): ValueProvenance {
  const conditionFacts = expressionFacts(node.condition, scope);
  if (conditionFacts.truthiness === 'always-truthy') {
    return expressionProvenance(node.whenTrue, scope);
  }
  if (conditionFacts.truthiness === 'always-falsy') {
    return expressionProvenance(node.whenFalse, scope);
  }
  return mergeProvenance(expressionProvenance(node.whenTrue, scope), expressionProvenance(node.whenFalse, scope));
}

export function expressionProvenance(expression: ts.Expression | undefined, scope: BindingScope): ValueProvenance {
  const candidate = unwrapExpression(expression);
  if (!candidate) {
    return provenance('never');
  }
  if (ts.isIdentifier(candidate)) {
    return lookupBindingProvenance(scope, candidate.text);
  }
  if (ts.isBinaryExpression(candidate) && candidate.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    return expressionProvenance(candidate.right, scope);
  }
  if (ts.isBinaryExpression(candidate) && candidate.operatorToken.kind === ts.SyntaxKind.CommaToken) {
    return expressionProvenance(candidate.right, scope);
  }
  if (ts.isBinaryExpression(candidate) && (
    candidate.operatorToken.kind === ts.SyntaxKind.BarBarToken
    || candidate.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    || candidate.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
  )) {
    return logicalExpressionProvenance(candidate, scope);
  }
  if (ts.isConditionalExpression(candidate)) {
    return conditionalExpressionProvenance(candidate, scope);
  }
  if (ts.isPropertyAccessExpression(candidate)) {
    return propertyAccessProvenance(expressionProvenance(candidate.expression, scope), candidate.name.text) ?? provenance('never');
  }
  if (ts.isElementAccessExpression(candidate)) {
    const key = elementAccessKey(candidate.argumentExpression);
    return typeof key === 'undefined'
      ? provenance('never')
      : propertyAccessProvenance(expressionProvenance(candidate.expression, scope), key) ?? provenance('never');
  }
  if (ts.isObjectLiteralExpression(candidate)) {
    const objectProperties = new Map<string, ValueProvenance>();
    let objectDynamic = false;
    for (const property of candidate.properties) {
      if (ts.isSpreadAssignment(property)) {
        objectDynamic = true;
        continue;
      }
      if (ts.isShorthandPropertyAssignment(property)) {
        objectProperties.set(property.name.text, expressionProvenance(property.name, scope));
        continue;
      }
      if (ts.isPropertyAssignment(property)) {
        const propertyName = propertyNameText(property.name);
        if (typeof propertyName === 'string') {
          objectProperties.set(propertyName, expressionProvenance(property.initializer, scope));
        } else {
          objectDynamic = true;
        }
        continue;
      }
      const propertyName = propertyNameText(property.name);
      if (typeof propertyName === 'string') {
        objectProperties.set(propertyName, provenance('never'));
      } else {
        objectDynamic = true;
      }
    }
    return provenance('never', {
      objectProperties,
      ...(objectDynamic ? { objectDynamic: true } : {})
    });
  }
  if (ts.isArrayLiteralExpression(candidate)) {
    const arrayElements: ValueProvenance[] = [];
    let arrayDynamic = false;
    for (const element of candidate.elements) {
      if (ts.isOmittedExpression(element)) {
        arrayElements.push(provenance('never'));
        continue;
      }
      if (ts.isSpreadElement(element)) {
        arrayDynamic = true;
        arrayElements.push(provenance('maybe'));
        continue;
      }
      arrayElements.push(expressionProvenance(element, scope));
    }
    return provenance('never', {
      arrayElements,
      ...(arrayDynamic ? { arrayDynamic: true } : {})
    });
  }
  return provenance('never');
}

export function expressionIsRequireLike(expression: ts.Expression | undefined, scope: BindingScope): boolean {
  return expressionProvenance(expression, scope).state === 'always';
}

export function declareBindingName(name: BindingNameNode, value: ValueProvenance, scope: BindingScope): void {
  if (name && ts.isIdentifier(name)) {
    scope.bindings.set(name.text, value);
    return;
  }
  if (name && ts.isArrayBindingPattern(name)) {
    for (let index = 0; index < name.elements.length; index += 1) {
      const element = name.elements[index];
      if (!element || !ts.isBindingElement(element)) {
        continue;
      }
      const matchedValue = element.dotDotDotToken
        ? arrayRestProvenance(value, index)
        : arrayElementProvenance(value, index);
      declareBindingName(element.name, matchedValue ?? (element.initializer ? expressionProvenance(element.initializer, scope) : provenance('never')), scope);
    }
    return;
  }
  if (!name || !ts.isObjectBindingPattern(name)) {
    return;
  }
  const excludedKeys = explicitObjectKeys(name.elements);
  for (const element of name.elements) {
    if (ts.isBindingElement(element)) {
      const matchedValue = element.dotDotDotToken
        ? objectRestProvenance(value, excludedKeys)
        : (() => {
            const propertyName = objectPropertyName(element);
            return typeof propertyName === 'string' ? objectPropertyProvenance(value, propertyName) : undefined;
          })();
      declareBindingName(element.name, matchedValue ?? (element.initializer ? expressionProvenance(element.initializer, scope) : provenance('never')), scope);
    }
  }
}

export function assignBindingTarget(target: BindingTargetNode, value: ValueProvenance, scope: BindingScope): void {
  if (ts.isIdentifier(target)) {
    assignBinding(scope, target.text, value);
    return;
  }
  if (ts.isArrayLiteralExpression(target)) {
    for (let index = 0; index < target.elements.length; index += 1) {
      const element = target.elements[index];
      if (!element || ts.isOmittedExpression(element)) {
        continue;
      }
      if (ts.isSpreadElement(element)) {
        assignBindingTarget(element.expression, arrayRestProvenance(value, index), scope);
        continue;
      }
      assignBindingTarget(element, arrayElementProvenance(value, index) ?? provenance('never'), scope);
    }
    return;
  }
  if (ts.isObjectLiteralExpression(target)) {
    const excludedKeys = explicitObjectKeys(target.properties);
    for (const property of target.properties) {
      if (ts.isShorthandPropertyAssignment(property)) {
        assignBindingTarget(property.name, objectPropertyProvenance(value, property.name.text) ?? provenance('never'), scope);
        continue;
      }
      if (ts.isPropertyAssignment(property)) {
        const propertyName = propertyNameText(property.name);
        assignBindingTarget(property.initializer, typeof propertyName === 'string' ? objectPropertyProvenance(value, propertyName) ?? provenance('never') : provenance('maybe'), scope);
        continue;
      }
      if (ts.isSpreadAssignment(property)) {
        assignBindingTarget(property.expression, objectRestProvenance(value, excludedKeys), scope);
      }
    }
  }
}

export function declareImportBindings(node: ts.ImportDeclaration, scope: BindingScope): void {
  const clause = node.importClause;
  if (!clause) {
    return;
  }
  if (clause.name) {
    scope.bindings.set(clause.name.text, provenance('never'));
  }
  if (!clause.namedBindings) {
    return;
  }
  if (ts.isNamespaceImport(clause.namedBindings)) {
    scope.bindings.set(clause.namedBindings.name.text, provenance('never'));
    return;
  }
  for (const specifier of clause.namedBindings.elements) {
    scope.bindings.set(specifier.name.text, provenance('never'));
  }
}
