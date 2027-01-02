import {
    describe,
    expect,
    it
} from 'vitest';

import { parseCommandWords } from '../../src/utils/parseCommandWords.js';

describe('parseCommandWords', () => {
    it('splits words while preserving quoted spaces and empty arguments', () => {
        expect(parseCommandWords(String.raw`node --message="hello world" "" '' pre'fix'`)).toEqual([
            'node',
            '--message=hello world',
            '',
            '',
            'prefix'
        ]);
    });

    it('unescapes whitespace and joins escaped line continuations', () => {
        expect(parseCommandWords('node escaped\\ whitespace line\\\ncontinued "quoted\\\r\ncontinued"')).toEqual([
            'node',
            'escaped whitespace',
            'linecontinued',
            'quotedcontinued'
        ]);
    });

    it('handles empty input and escaped LF and CRLF continuations', () => {
        expect(parseCommandWords('')).toEqual([]);
        expect(parseCommandWords('  \t\n')).toEqual([]);
        expect(parseCommandWords('  leading\\\ncontinued')).toEqual(['leadingcontinued']);
        expect(parseCommandWords('node\\\r\ncontinued')).toEqual(['nodecontinued']);
        expect(parseCommandWords('"quoted\\\ncontinued"')).toEqual(['quotedcontinued']);
    });

    it('keeps shell syntax as argument text without evaluating it', () => {
        expect(parseCommandWords(String.raw`sh -c 'printf "%s" "$HOME"; echo *.txt'`)).toEqual([
            'sh',
            '-c',
            'printf "%s" "$HOME"; echo *.txt'
        ]);
    });

    it('handles escaped characters inside double quotes', () => {
        expect(parseCommandWords(String.raw`node --value="a\"b\\c\q"`)).toEqual([
            'node',
            '--value=a"b\\c\\q'
        ]);
    });

    it('rejects unterminated quotes and trailing escapes', () => {
        expect(() => parseCommandWords('node "unfinished')).toThrow('Unterminated quote in Compose command');
        expect(() => parseCommandWords('node ' + '\\')).toThrow('Trailing escape in command');
        expect(() => parseCommandWords('node "unfinished' + '\\')).toThrow('Trailing escape in command');
    });
});
