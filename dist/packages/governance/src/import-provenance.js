"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.provenance = exports.createBindingScope = void 0;
exports.stringLikeModuleSpecifier = stringLikeModuleSpecifier;
exports.expressionProvenance = expressionProvenance;
exports.expressionIsRequireLike = expressionIsRequireLike;
exports.declareBindingName = declareBindingName;
exports.assignBindingTarget = assignBindingTarget;
exports.declareImportBindings = declareImportBindings;
const ts = require("typescript");
const expression_facts_1 = require("./expression-facts");
const provenance_values_1 = require("./provenance-values");
var provenance_values_2 = require("./provenance-values");
Object.defineProperty(exports, "createBindingScope", { enumerable: true, get: function () { return provenance_values_2.createBindingScope; } });
Object.defineProperty(exports, "provenance", { enumerable: true, get: function () { return provenance_values_2.provenance; } });
function stringLikeModuleSpecifier(argument) {
    if (!argument) {
        return undefined;
    }
    if (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument)) {
        return argument.text;
    }
    return undefined;
}
function assignBinding(scope, name, value) {
    let current = scope;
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
function objectPropertyName(target) {
    if (ts.isBindingElement(target)) {
        return (0, provenance_values_1.propertyNameText)(target.propertyName ?? (ts.isIdentifier(target.name) ? target.name : undefined));
    }
    if (ts.isShorthandPropertyAssignment(target)) {
        return target.name.text;
    }
    if (ts.isPropertyAssignment(target)) {
        return (0, provenance_values_1.propertyNameText)(target.name);
    }
    return undefined;
}
function elementAccessKey(argumentExpression) {
    const candidate = (0, expression_facts_1.unwrapExpression)(argumentExpression);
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
function arrayRestProvenance(value, startIndex) {
    return (0, provenance_values_1.provenance)('never', {
        ...(value.arrayElements ? { arrayElements: value.arrayElements.slice(startIndex) } : {}),
        ...(value.arrayDynamic ? { arrayDynamic: true } : {})
    });
}
function objectRestProvenance(value, excludedKeys) {
    const objectProperties = value.objectProperties
        ? new Map(Array.from(value.objectProperties.entries()).filter(([propertyName]) => !excludedKeys.has(propertyName)))
        : undefined;
    return (0, provenance_values_1.provenance)('never', {
        ...(objectProperties ? { objectProperties } : {}),
        ...(value.objectDynamic ? { objectDynamic: true } : {})
    });
}
function explicitObjectKeys(elements) {
    const keys = new Set();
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
            const propertyName = (0, provenance_values_1.propertyNameText)(element.name);
            if (typeof propertyName === 'string') {
                keys.add(propertyName);
            }
        }
    }
    return keys;
}
function logicalExpressionProvenance(node, scope) {
    const leftFacts = (0, expression_facts_1.expressionFacts)(node.left, scope);
    const left = expressionProvenance(node.left, scope);
    const right = expressionProvenance(node.right, scope);
    if (node.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
        if (leftFacts.truthiness === 'always-truthy') {
            return left;
        }
        if (leftFacts.truthiness === 'always-falsy') {
            return right;
        }
        return (0, provenance_values_1.mergeProvenance)(left, right);
    }
    if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        if (leftFacts.truthiness === 'always-falsy') {
            return left;
        }
        if (leftFacts.truthiness === 'always-truthy') {
            return right;
        }
        return (0, provenance_values_1.mergeProvenance)(left, right);
    }
    if (node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
        if (leftFacts.nullishness === 'never-nullish') {
            return left;
        }
        if (leftFacts.nullishness === 'always-nullish') {
            return right;
        }
        return (0, provenance_values_1.mergeProvenance)(left, right);
    }
    return (0, provenance_values_1.provenance)('never');
}
function conditionalExpressionProvenance(node, scope) {
    const conditionFacts = (0, expression_facts_1.expressionFacts)(node.condition, scope);
    if (conditionFacts.truthiness === 'always-truthy') {
        return expressionProvenance(node.whenTrue, scope);
    }
    if (conditionFacts.truthiness === 'always-falsy') {
        return expressionProvenance(node.whenFalse, scope);
    }
    return (0, provenance_values_1.mergeProvenance)(expressionProvenance(node.whenTrue, scope), expressionProvenance(node.whenFalse, scope));
}
function expressionProvenance(expression, scope) {
    const candidate = (0, expression_facts_1.unwrapExpression)(expression);
    if (!candidate) {
        return (0, provenance_values_1.provenance)('never');
    }
    if (ts.isIdentifier(candidate)) {
        return (0, provenance_values_1.lookupBindingProvenance)(scope, candidate.text);
    }
    if (ts.isBinaryExpression(candidate) && candidate.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        return expressionProvenance(candidate.right, scope);
    }
    if (ts.isBinaryExpression(candidate) && candidate.operatorToken.kind === ts.SyntaxKind.CommaToken) {
        return expressionProvenance(candidate.right, scope);
    }
    if (ts.isBinaryExpression(candidate) && (candidate.operatorToken.kind === ts.SyntaxKind.BarBarToken
        || candidate.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
        || candidate.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)) {
        return logicalExpressionProvenance(candidate, scope);
    }
    if (ts.isConditionalExpression(candidate)) {
        return conditionalExpressionProvenance(candidate, scope);
    }
    if (ts.isPropertyAccessExpression(candidate)) {
        return (0, provenance_values_1.propertyAccessProvenance)(expressionProvenance(candidate.expression, scope), candidate.name.text) ?? (0, provenance_values_1.provenance)('never');
    }
    if (ts.isElementAccessExpression(candidate)) {
        const key = elementAccessKey(candidate.argumentExpression);
        return typeof key === 'undefined'
            ? (0, provenance_values_1.provenance)('never')
            : (0, provenance_values_1.propertyAccessProvenance)(expressionProvenance(candidate.expression, scope), key) ?? (0, provenance_values_1.provenance)('never');
    }
    if (ts.isObjectLiteralExpression(candidate)) {
        const objectProperties = new Map();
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
                const propertyName = (0, provenance_values_1.propertyNameText)(property.name);
                if (typeof propertyName === 'string') {
                    objectProperties.set(propertyName, expressionProvenance(property.initializer, scope));
                }
                else {
                    objectDynamic = true;
                }
                continue;
            }
            const propertyName = (0, provenance_values_1.propertyNameText)(property.name);
            if (typeof propertyName === 'string') {
                objectProperties.set(propertyName, (0, provenance_values_1.provenance)('never'));
            }
            else {
                objectDynamic = true;
            }
        }
        return (0, provenance_values_1.provenance)('never', {
            objectProperties,
            ...(objectDynamic ? { objectDynamic: true } : {})
        });
    }
    if (ts.isArrayLiteralExpression(candidate)) {
        const arrayElements = [];
        let arrayDynamic = false;
        for (const element of candidate.elements) {
            if (ts.isOmittedExpression(element)) {
                arrayElements.push((0, provenance_values_1.provenance)('never'));
                continue;
            }
            if (ts.isSpreadElement(element)) {
                arrayDynamic = true;
                arrayElements.push((0, provenance_values_1.provenance)('maybe'));
                continue;
            }
            arrayElements.push(expressionProvenance(element, scope));
        }
        return (0, provenance_values_1.provenance)('never', {
            arrayElements,
            ...(arrayDynamic ? { arrayDynamic: true } : {})
        });
    }
    return (0, provenance_values_1.provenance)('never');
}
function expressionIsRequireLike(expression, scope) {
    return expressionProvenance(expression, scope).state === 'always';
}
function declareBindingName(name, value, scope) {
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
                : (0, provenance_values_1.arrayElementProvenance)(value, index);
            declareBindingName(element.name, matchedValue ?? (element.initializer ? expressionProvenance(element.initializer, scope) : (0, provenance_values_1.provenance)('never')), scope);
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
                    return typeof propertyName === 'string' ? (0, provenance_values_1.objectPropertyProvenance)(value, propertyName) : undefined;
                })();
            declareBindingName(element.name, matchedValue ?? (element.initializer ? expressionProvenance(element.initializer, scope) : (0, provenance_values_1.provenance)('never')), scope);
        }
    }
}
function assignBindingTarget(target, value, scope) {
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
            assignBindingTarget(element, (0, provenance_values_1.arrayElementProvenance)(value, index) ?? (0, provenance_values_1.provenance)('never'), scope);
        }
        return;
    }
    if (ts.isObjectLiteralExpression(target)) {
        const excludedKeys = explicitObjectKeys(target.properties);
        for (const property of target.properties) {
            if (ts.isShorthandPropertyAssignment(property)) {
                assignBindingTarget(property.name, (0, provenance_values_1.objectPropertyProvenance)(value, property.name.text) ?? (0, provenance_values_1.provenance)('never'), scope);
                continue;
            }
            if (ts.isPropertyAssignment(property)) {
                const propertyName = (0, provenance_values_1.propertyNameText)(property.name);
                assignBindingTarget(property.initializer, typeof propertyName === 'string' ? (0, provenance_values_1.objectPropertyProvenance)(value, propertyName) ?? (0, provenance_values_1.provenance)('never') : (0, provenance_values_1.provenance)('maybe'), scope);
                continue;
            }
            if (ts.isSpreadAssignment(property)) {
                assignBindingTarget(property.expression, objectRestProvenance(value, excludedKeys), scope);
            }
        }
    }
}
function declareImportBindings(node, scope) {
    const clause = node.importClause;
    if (!clause) {
        return;
    }
    if (clause.name) {
        scope.bindings.set(clause.name.text, (0, provenance_values_1.provenance)('never'));
    }
    if (!clause.namedBindings) {
        return;
    }
    if (ts.isNamespaceImport(clause.namedBindings)) {
        scope.bindings.set(clause.namedBindings.name.text, (0, provenance_values_1.provenance)('never'));
        return;
    }
    for (const specifier of clause.namedBindings.elements) {
        scope.bindings.set(specifier.name.text, (0, provenance_values_1.provenance)('never'));
    }
}
//# sourceMappingURL=import-provenance.js.map