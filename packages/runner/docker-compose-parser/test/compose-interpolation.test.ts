import {
    describe,
    expect,
    it
} from 'vitest';

import {
    ComposeInterpolationError,
    interpolateComposeString,
    interpolateComposeValues
} from '../src/compose-interpolation.js';

describe('Compose interpolation', () => {
    it('substitutes braced and unbraced variables and uses empty strings when unset', () => {
        expect(interpolateComposeString('repo/$NAME:${TAG}/${MISSING}', {
            NAME: 'service',
            TAG: 'v1'
        })).toBe('repo/service:v1/');
        expect(interpolateComposeString('$UNDEFINED', { UNDEFINED: undefined })).toBe('');
    });

    it('preserves malformed braced expressions and dollar signs without variable names', () => {
        expect(interpolateComposeString('literal ${BROKEN', {})).toBe('literal ${BROKEN');
        expect(interpolateComposeString('literal $/path', {})).toBe('literal $/path');
        expect(interpolateComposeString('literal ${1INVALID}', {})).toBe('literal ${1INVALID}');
    });

    it('supports default and alternative operators with set and empty values', () => {
        expect(interpolateComposeString(
            '${UNSET:-fallback}/${EMPTY:-fallback}/${EMPTY-default}/${SET-default}/${UNSET-default}/${SET:-fallback}/${SET:+yes}/${EMPTY:+no}/${EMPTY+yes}/${UNSET+no}',
            { EMPTY: '', SET: 'value' }
        )).toBe('fallback/fallback//value/default/value/yes//yes/');
    });

    it('supports nested defaults and escaped dollar signs', () => {
        expect(interpolateComposeString('${UNSET:-${ALSO_UNSET:-inner}} $$SET $${SET} $$${SET}', {
            SET: 'value'
        })).toBe('inner $SET ${SET} $value');
    });

    it('interpolates values recursively without changing mapping keys or non-string values', () => {
        const nullPrototypeObject = { value: '$VALUE' };
        Object.setPrototypeOf(nullPrototypeObject, null);
        const date = new Date(0);
        expect(interpolateComposeValues({
            '$KEY': '$VALUE',
            command: ['$COMMAND', '${MISSING:-fallback}'],
            count: 3,
            enabled: true,
            absent: null,
            nullPrototypeObject,
            date
        }, {
            VALUE: 'resolved',
            COMMAND: 'node'
        })).toEqual({
            '$KEY': 'resolved',
            command: ['node', 'fallback'],
            count: 3,
            enabled: true,
            absent: null,
            nullPrototypeObject: { value: 'resolved' },
            date
        });
        expect(interpolateComposeValues(date, {})).toBe(date);
    });

    it('throws a structured interpolation error for unavailable required variables', () => {
        expect(() => interpolateComposeString('${REQUIRED:?Set REQUIRED}', { REQUIRED: '' }))
            .toThrow(expect.objectContaining({
                name: ComposeInterpolationError.name,
                variableName: 'REQUIRED',
                message: "Required Compose variable 'REQUIRED' is unset or empty: Set REQUIRED"
            }));
        expect(() => interpolateComposeString('${REQUIRED?Set REQUIRED}', {}))
            .toThrow(expect.objectContaining({ variableName: 'REQUIRED' }));
        expect(() => interpolateComposeString('${REQUIRED:?}', {}))
            .toThrow(expect.objectContaining({ variableName: 'REQUIRED' }));
        expect(() => interpolateComposeString('${REQUIRED?}', {}))
            .toThrow(expect.objectContaining({ variableName: 'REQUIRED' }));
        expect(interpolateComposeString('${SET:?Set SET}/${SET?Set SET}', { SET: 'present' }))
            .toBe('present/present');
    });
});
