import ts = require('typescript');

export type RequireLikeState = 'never' | 'always' | 'maybe';

export interface ValueProvenance {
  state: RequireLikeState;
  objectProperties?: Map<string, ValueProvenance>;
  objectDynamic?: boolean;
  arrayElements?: ValueProvenance[];
  arrayDynamic?: boolean;
}

export interface BindingScope {
  bindings: Map<string, ValueProvenance>;
  parent?: BindingScope;
}

export function createBindingScope(parent?: BindingScope): BindingScope {
  return parent ? { bindings: new Map(), parent } : { bindings: new Map() };
}

export function provenance(state: RequireLikeState, extra: Omit<ValueProvenance, 'state'> = {}): ValueProvenance {
  return { state, ...extra };
}

function joinRequireLikeState(left: RequireLikeState, right: RequireLikeState): RequireLikeState {
  if (left === right) {
    return left;
  }
  if (left === 'maybe' || right === 'maybe') {
    return 'maybe';
  }
  return 'maybe';
}

export function mergeProvenance(left: ValueProvenance, right: ValueProvenance): ValueProvenance {
  const merged: ValueProvenance = {
    state: joinRequireLikeState(left.state, right.state)
  };
  if (left.objectProperties || right.objectProperties || left.objectDynamic || right.objectDynamic) {
    const objectProperties = new Map<string, ValueProvenance>();
    const propertyNames = new Set<string>([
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
    merged.arrayElements = Array.from({ length }, (_, index) => mergeProvenance(
      left.arrayElements?.[index] ?? (left.arrayDynamic ? provenance('maybe') : provenance('never')),
      right.arrayElements?.[index] ?? (right.arrayDynamic ? provenance('maybe') : provenance('never'))
    ));
    if (left.arrayDynamic || right.arrayDynamic) {
      merged.arrayDynamic = true;
    }
  }
  return merged;
}

export function lookupBindingProvenance(scope: BindingScope, name: string): ValueProvenance {
  let current: BindingScope | undefined = scope;
  while (current) {
    if (current.bindings.has(name)) {
      return current.bindings.get(name)!;
    }
    current = current.parent;
  }
  return name === 'require' ? provenance('always') : provenance('never');
}

export function propertyNameText(name: ts.PropertyName | ts.BindingName | undefined): string | undefined {
  if (!name || ts.isComputedPropertyName(name)) {
    return undefined;
  }
  if (
    ts.isIdentifier(name)
    || ts.isStringLiteral(name)
    || ts.isNumericLiteral(name)
    || ts.isNoSubstitutionTemplateLiteral(name)
  ) {
    return name.text;
  }
  return undefined;
}

export function objectPropertyProvenance(value: ValueProvenance, propertyName: string): ValueProvenance | undefined {
  if (value.objectProperties?.has(propertyName)) {
    return value.objectProperties.get(propertyName)!;
  }
  if (value.objectProperties || value.objectDynamic) {
    return value.objectDynamic ? provenance('maybe') : undefined;
  }
  return undefined;
}

export function arrayElementProvenance(value: ValueProvenance, index: number): ValueProvenance | undefined {
  if (value.arrayElements && index < value.arrayElements.length) {
    return value.arrayElements[index];
  }
  if (value.arrayElements || value.arrayDynamic) {
    return value.arrayDynamic ? provenance('maybe') : undefined;
  }
  return undefined;
}

function numericKeyFromText(text: string): number | undefined {
  return /^(0|[1-9]\d*)$/u.test(text) ? Number(text) : undefined;
}

export function propertyAccessProvenance(value: ValueProvenance, key: string | number): ValueProvenance | undefined {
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
