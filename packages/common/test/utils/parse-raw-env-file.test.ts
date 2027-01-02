import {
    describe,
    expect,
    it
} from 'vitest';

import { parseRawEnvFile } from '../../src/index.js';

describe('parseRawEnvFile', () => {
    it('preserves values without interpreting quotes, dollar signs or inline comments', () => {
        expect(parseRawEnvFile([
            '  # full-line comment',
            '   ',
            'QUOTED="hello world"',
            'DOLLAR=${HOST_VALUE}',
            'INLINE=left # stays in the value',
            'EQUALS=first=second',
            'SPACES= value with spaces ',
            'EMPTY=',
            'NO_EQUALS',
            '=ignored'
        ].join('\n'))).toEqual({
            QUOTED: '"hello world"',
            DOLLAR: '${HOST_VALUE}',
            INLINE: 'left # stays in the value',
            EQUALS: 'first=second',
            SPACES: ' value with spaces ',
            EMPTY: '',
            NO_EQUALS: ''
        });
    });

    it('parses CRLF line endings', () => {
        expect(parseRawEnvFile('FIRST=one\r\nSECOND=two\r\n')).toEqual({
            FIRST: 'one',
            SECOND: 'two'
        });
    });
});
