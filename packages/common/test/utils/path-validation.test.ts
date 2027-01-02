import {
    describe,
    it,
    expect
} from 'vitest';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { PathValidation } from '../../src/index.js';

describe('PathValidation', () => {
    const pathValidation = new PathValidation();

    it('returns false for a non-string path', async () => {
        expect(await pathValidation.validate(42 as unknown as string)).toBe(false);
    });

    it('returns false for an empty path', async () => {
        expect(await pathValidation.validate('')).toBe(false);
    });

    it('returns false for a path containing a null character', async () => {
        expect(await pathValidation.validate('test\0')).toBe(false);
    });

    it('accepts a non-local path with valid text', async () => {
        expect(await pathValidation.validate('path test', false)).toBe(true);
    });

    it('returns false when a local path does not exist', async () => {
        const missingPath = join(tmpdir(), `missing-${randomUUID()}`);

        expect(await pathValidation.validate(missingPath)).toBe(false);
    });

    it('returns true when a local path exists', async () => {
        expect(await pathValidation.validate(process.cwd())).toBe(true);
    });

    it('returns false for an empty folder path', async () => {
        expect(await pathValidation.isAFolder('')).toBe(false);
    });

    it('returns true when the path points to a folder', async () => {
        expect(await pathValidation.isAFolder(process.cwd())).toBe(true);
    });

    it('returns false when folder lookup fails', async () => {
        const missingPath = join(tmpdir(), `missing-${randomUUID()}`);

        expect(await pathValidation.isAFolder(missingPath)).toBe(false);
    });

    it('returns false for an empty file path', async () => {
        expect(await pathValidation.isAFile('')).toBe(false);
    });

    it('returns true when the path points to a file', async () => {
        expect(await pathValidation.isAFile(fileURLToPath(import.meta.url))).toBe(true);
    });

    it('returns false when file lookup fails', async () => {
        const missingPath = join(tmpdir(), `missing-${randomUUID()}`);

        expect(await pathValidation.isAFile(missingPath)).toBe(false);
    });
});
