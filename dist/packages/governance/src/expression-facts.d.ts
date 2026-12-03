import ts = require('typescript');
import type { BindingScope } from './provenance-values';
type Truthiness = 'always-truthy' | 'always-falsy' | 'unknown';
type Nullishness = 'always-nullish' | 'never-nullish' | 'unknown';
interface ExpressionValueFacts {
    truthiness: Truthiness;
    nullishness: Nullishness;
}
export declare function unwrapExpression(expression: ts.Expression | undefined): ts.Expression | undefined;
export declare function expressionFacts(expression: ts.Expression | undefined, scope: BindingScope): ExpressionValueFacts;
export {};
