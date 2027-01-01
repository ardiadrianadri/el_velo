export type ComposeInterpolationEnvironment = Readonly<Record<string, string | undefined>>;

export class ComposeInterpolationError extends Error {
    constructor(public readonly variableName: string, message: string) {
        super(message);
        this.name = ComposeInterpolationError.name;
    }
}

const variableNamePattern = /^[_a-zA-Z][_a-zA-Z0-9]*/;

const findExpressionEnd = (value: string, startIndex: number): number => {
    let depth = 1;

    for (let index = startIndex; index < value.length; index += 1) {
        if (value[index] === '$' && value[index + 1] === '{') {
            depth += 1;
            index += 1;
        } else if (value[index] === '}') {
            depth -= 1;
            if (depth === 0) {
                return index;
            }
        }
    }

    return -1;
};

const interpolateExpression = (
    expression: string,
    environment: ComposeInterpolationEnvironment
): string | undefined => {
    const match = /^([_a-zA-Z][_a-zA-Z0-9]*)(?:(:-|:\?|:\+|-|\?|\+)([\s\S]*))?$/.exec(expression);
    if (!match) {
        return undefined;
    }

    const [, name, operator, operand = ''] = match;
    const isSet = Object.prototype.hasOwnProperty.call(environment, name) && environment[name] !== undefined;
    const variableValue = environment[name] ?? '';
    const isNonEmpty = isSet && variableValue.length > 0;

    if (!operator) {
        return variableValue;
    }

    if (operator === ':-') {
        return isNonEmpty ? variableValue : interpolateComposeString(operand, environment);
    }
    if (operator === '-') {
        return isSet ? variableValue : interpolateComposeString(operand, environment);
    }
    if (operator === ':+') {
        return isNonEmpty ? interpolateComposeString(operand, environment) : '';
    }
    if (operator === '+') {
        return isSet ? interpolateComposeString(operand, environment) : '';
    }
    if (operator === ':?' && !isNonEmpty) {
        const detail = operand.length > 0
            ? `: ${interpolateComposeString(operand, environment)}`
            : '';
        throw new ComposeInterpolationError(name, `Required Compose variable '${name}' is unset or empty${detail}`);
    }
    if (operator === '?' && !isSet) {
        const detail = operand.length > 0
            ? `: ${interpolateComposeString(operand, environment)}`
            : '';
        throw new ComposeInterpolationError(name, `Required Compose variable '${name}' is unset${detail}`);
    }

    return variableValue;
};

export function interpolateComposeString(
    value: string,
    environment: ComposeInterpolationEnvironment
): string {
    let result = '';

    for (let index = 0; index < value.length;) {
        if (value[index] !== '$') {
            result += value[index];
            index += 1;
            continue;
        }

        if (value[index + 1] === '$') {
            result += '$';
            index += 2;
            continue;
        }

        if (value[index + 1] === '{') {
            const expressionEnd = findExpressionEnd(value, index + 2);
            if (expressionEnd === -1) {
                result += value.slice(index);
                break;
            }

            const expression = value.slice(index + 2, expressionEnd);
            const replacement = interpolateExpression(expression, environment);
            result += replacement ?? value.slice(index, expressionEnd + 1);
            index = expressionEnd + 1;
            continue;
        }

        const name = variableNamePattern.exec(value.slice(index + 1))?.[0];
        if (!name) {
            result += '$';
            index += 1;
            continue;
        }

        result += environment[name] ?? '';
        index += name.length + 1;
    }

    return result;
}

export function interpolateComposeValues<T>(
    value: T,
    environment: ComposeInterpolationEnvironment
): T {
    if (typeof value === 'string') {
        return interpolateComposeString(value, environment) as T;
    }

    if (Array.isArray(value)) {
        const items = value as unknown[];
        return items.map(item => interpolateComposeValues(item, environment)) as T;
    }

    if (value !== null && typeof value === 'object') {
        const prototype = Reflect.getPrototypeOf(value);
        if (prototype === Object.prototype || prototype === null) {
            const entries = Object.entries(value as Record<string, unknown>);
            const interpolatedEntries = entries.map(([key, nestedValue]): [string, unknown] => [
                key,
                interpolateComposeValues(nestedValue, environment)
            ]);
            return Object.fromEntries(interpolatedEntries) as T;
        }
    }

    return value;
}
