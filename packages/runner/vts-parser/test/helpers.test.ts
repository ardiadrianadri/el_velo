import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTempDirs, createTempDir } from './mocks.js';
import { readYamlFilesInDirectory } from '../src/helpers.js';

afterEach(cleanupTempDirs);

describe('readYamlFilesInDirectory', () => {
    it('returns only regular YAML and YML files', async () => {
        const directory = await createTempDir('vts-parser-helpers-');
        await writeFile(join(directory, 'first.yaml'), 'id: first');
        await writeFile(join(directory, 'second.yml'), 'id: second');
        await writeFile(join(directory, 'notes.txt'), 'ignored');
        await mkdir(join(directory, 'nested.yaml'));

        await expect(readYamlFilesInDirectory(directory)).resolves.toEqual([
            join(directory, 'first.yaml'),
            join(directory, 'second.yml')
        ]);
    });

    it('returns an empty list when there are no YAML files', async () => {
        const directory = await createTempDir('vts-parser-helpers-');
        await writeFile(join(directory, 'notes.txt'), 'ignored');

        await expect(readYamlFilesInDirectory(directory)).resolves.toEqual([]);
    });

    it('passes directory read errors to the caller', async () => {
        const directory = await createTempDir('vts-parser-helpers-');

        await expect(readYamlFilesInDirectory(join(directory, 'missing'))).rejects.toMatchObject({ code: 'ENOENT' });
    });
});
