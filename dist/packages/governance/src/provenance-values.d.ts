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
export declare function createBindingScope(parent?: BindingScope): BindingScope;
export declare function provenance(state: RequireLikeState, extra?: Omit<ValueProvenance, 'state'>): ValueProvenance;
export declare function mergeProvenance(left: ValueProvenance, right: ValueProvenance): ValueProvenance;
export declare function lookupBindingProvenance(scope: BindingScope, name: string): ValueProvenance;
export declare function propertyNameText(name: ts.PropertyName | ts.BindingName | undefined): string | undefined;
export declare function objectPropertyProvenance(value: ValueProvenance, propertyName: string): ValueProvenance | undefined;
export declare function arrayElementProvenance(value: ValueProvenance, index: number): ValueProvenance | undefined;
export declare function propertyAccessProvenance(value: ValueProvenance, key: string | number): ValueProvenance | undefined;
