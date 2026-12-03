"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBindingScope = createBindingScope;
exports.provenance = provenance;
exports.mergeProvenance = mergeProvenance;
exports.lookupBindingProvenance = lookupBindingProvenance;
exports.propertyNameText = propertyNameText;
exports.objectPropertyProvenance = objectPropertyProvenance;
exports.arrayElementProvenance = arrayElementProvenance;
exports.propertyAccessProvenance = propertyAccessProvenance;
const ts = require("typescript");
function createBindingScope(parent) {
    return parent ? { bindings: new Map(), parent } : { bindings: new Map() };
}
function provenance(state, extra = {}) {
    return { state, ...extra };
}
function joinRequireLikeState(left, right) {
    if (left === right) {
        return left;
    }
    if (left === 'maybe' || right === 'maybe') {
        return 'maybe';
    }
    return 'maybe';
}
function mergeProvenance(left, right) {
    const merged = {
        state: joinRequireLikeState(left.state, right.state)
    };
    if (left.objectProperties || right.objectProperties || left.objectDynamic || right.objectDynamic) {
        const objectProperties = new Map();
        const propertyNames = new Set([
            ...Array.from(left.objectProperties?.keys() ?? []),
            ...Array.from(right.objectProperties?.keys() ?? [])
        ]);
        for (const propertyName of propertyNames) {
            const leftProperty = left.objectProperties?.get(propertyName) ?? (left.objectDynamic ? provenance('maybe') : provenance('never'));
            const rightProperty = right.objectProperties?.get(propertyName) ?? (right.objectDynamic ? provenance('maybe') : provenance('never'));
            objectProperties.set(propertyName, mergeProvenance(leftProperty, rightProperty));
        }
        merged.objectProperties = objectProperties;
        if (left.objectDynamic || right.objectDynamic) {
            merged.objectDynamic = true;
        }
    }
    if (left.arrayElements || right.arrayElements || left.arrayDynamic || right.arrayDynamic) {
        const length = Math.max(left.arrayElements?.length ?? 0, right.arrayElements?.length ?? 0);
        merged.arrayElements = Array.from({ length }, (_, index) => mergeProvenance(left.arrayElements?.[index] ?? (left.arrayDynamic ? provenance('maybe') : provenance('never')), right.arrayElements?.[index] ?? (right.arrayDynamic ? provenance('maybe') : provenance('never'))));
        if (left.arrayDynamic || right.arrayDynamic) {
            merged.arrayDynamic = true;
        }
    }
    return merged;
}
function lookupBindingProvenance(scope, name) {
    let current = scope;
    while (current) {
        if (current.bindings.has(name)) {
            return current.bindings.get(name);
        }
        current = current.parent;
    }
    return name === 'require' ? provenance('always') : provenance('never');
}
function propertyNameText(name) {
    if (!name || ts.isComputedPropertyName(name)) {
        return undefined;
    }
    if (ts.isIdentifier(name)
        || ts.isStringLiteral(name)
        || ts.isNumericLiteral(name)
        || ts.isNoSubstitutionTemplateLiteral(name)) {
        return name.text;
    }
    return undefined;
}
function objectPropertyProvenance(value, propertyName) {
    if (value.objectProperties?.has(propertyName)) {
        return value.objectProperties.get(propertyName);
    }
    if (value.objectProperties || value.objectDynamic) {
        return value.objectDynamic ? provenance('maybe') : undefined;
    }
    return undefined;
}
function arrayElementProvenance(value, index) {
    if (value.arrayElements && index < value.arrayElements.length) {
        return value.arrayElements[index];
    }
    if (value.arrayElements || value.arrayDynamic) {
        return value.arrayDynamic ? provenance('maybe') : undefined;
    }
    return undefined;
}
function numericKeyFromText(text) {
    return /^(0|[1-9]\d*)$/u.test(text) ? Number(text) : undefined;
}
function propertyAccessProvenance(value, key) {
    if (typeof key === 'number') {
        return arrayElementProvenance(value, key)
            ?? objectPropertyProvenance(value, String(key));
    }
    const numericKey = numericKeyFromText(key);
    if (typeof numericKey === 'number') {
        return arrayElementProvenance(value, numericKey)
            ?? objectPropertyProvenance(value, key);
    }
    return objectPropertyProvenance(value, key);
}
//# sourceMappingURL=provenance-values.js.map