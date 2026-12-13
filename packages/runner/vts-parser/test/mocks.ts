import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import type * as FsPromises from 'node:fs/promises';
import {
    EXECUTOR_TYPE,
    OPERATORS,
    VTS_RESOURCE_TYPES,
    type Expectation,
    type Logger,
    type VTSResource,
    type VTSStepGroup,
    type VTSStep
} from '@el_velo/common';
import { vi } from 'vitest';

import { VTSParser } from '../src/vts-parser.js';

interface ReaddirMockState {
    failurePath: string | undefined;
    failure: unknown;
}

const readdirMockState = vi.hoisted((): ReaddirMockState => ({
    failurePath: undefined,
    failure: undefined
}));

vi.mock('node:fs/promises', async (importOriginal): Promise<typeof FsPromises> => {
    const actual = await importOriginal<typeof FsPromises>();

    return {
        ...actual,
        readdir: async (
            path: Parameters<typeof actual.readdir>[0],
            options?: Parameters<typeof actual.readdir>[1]
        ): Promise<Awaited<ReturnType<typeof actual.readdir>>> => {
            if (path === readdirMockState.failurePath) {
                throw readdirMockState.failure;
            }

            return actual.readdir(path, options);
        }
    };
});

const temporaryDirectories: string[] = [];

export const actionFixtures: Record<string, unknown>[] = [
    { type: 'run-command', command: ['echo', 'hello'] },
    { type: 'write-file', filePath: '/tmp/out', content: 'hello' },
    { type: 'read-file', filePath: '/tmp/out' },
    { type: 'check-process', processName: 'node' },
    { type: 'get', url: '/health', headers: { accept: 'application/json' } },
    { type: 'post', url: '/items', body: { name: 'item' } },
    { type: 'put', url: '/items/1', body: { name: 'updated' } },
    { type: 'delete', url: '/items/1' },
    { type: 'navigate', url: 'https://example.test' },
    { type: 'click', selector: '#submit' },
    { type: 'fill', selector: '#name', value: 'Velo' },
    { type: 'press', selector: '#name', key: 'Enter' },
    { type: 'hover', selector: '#menu' },
    { type: 'focus', selector: '#name' },
    { type: 'check', selector: '#enabled' },
    { type: 'uncheck', selector: '#enabled' },
    { type: 'select', selector: '#country', values: ['ES'] },
    { type: 'upload', selector: '#file', filePaths: ['/tmp/file.txt'] },
    { type: 'dragAndDrop', sourceSelector: '#source', targetSelector: '#target' },
    { type: 'scroll', selector: '#results' },
    { type: 'scroll', x: 10, y: 20 },
    { type: 'wait', selector: '#loaded', timeout: 500 }
];

export const parsedSteps = {
    'cli-run': { id: 'cli-run', description: 'CLI', action: { type: 'run-command', command: ['echo'] } },
    'cli-write': { id: 'cli-write', description: 'CLI', action: { type: 'write-file', filePath: '/tmp/a', content: 'a' } },
    'cli-read': { id: 'cli-read', description: 'CLI', action: { type: 'read-file', filePath: '/tmp/a' } },
    'cli-check': { id: 'cli-check', description: 'CLI', action: { type: 'check-process', processName: 'node' } },
    'http-get': { id: 'http-get', description: 'HTTP', action: { type: 'get', url: '/' } },
    'http-post': { id: 'http-post', description: 'HTTP', action: { type: 'post', url: '/', body: {} } },
    'http-put': { id: 'http-put', description: 'HTTP', action: { type: 'put', url: '/', body: {} } },
    'http-delete': { id: 'http-delete', description: 'HTTP', action: { type: 'delete', url: '/' } },
    'pw-navigate': { id: 'pw-navigate', description: 'PW', action: { type: 'navigate', url: '/' } },
    'pw-click': { id: 'pw-click', description: 'PW', action: { type: 'click', selector: '#x' } },
    'pw-fill': { id: 'pw-fill', description: 'PW', action: { type: 'fill', selector: '#x', value: 'x' } },
    'pw-press': { id: 'pw-press', description: 'PW', action: { type: 'press', selector: '#x', key: 'Enter' } },
    'pw-hover': { id: 'pw-hover', description: 'PW', action: { type: 'hover', selector: '#x' } },
    'pw-focus': { id: 'pw-focus', description: 'PW', action: { type: 'focus', selector: '#x' } },
    'pw-check': { id: 'pw-check', description: 'PW', action: { type: 'check', selector: '#x' } },
    'pw-uncheck': { id: 'pw-uncheck', description: 'PW', action: { type: 'uncheck', selector: '#x' } },
    'pw-select': { id: 'pw-select', description: 'PW', action: { type: 'select', selector: '#x', values: ['a'] } },
    'pw-upload': { id: 'pw-upload', description: 'PW', action: { type: 'upload', selector: '#x', filePaths: ['a'] } },
    'pw-drag': { id: 'pw-drag', description: 'PW', action: { type: 'dragAndDrop', sourceSelector: '#a', targetSelector: '#b' } },
    'pw-wait': { id: 'pw-wait', description: 'PW', action: { type: 'wait', selector: '#x' } }
} as unknown as Parameters<VTSParser['parseStepGroups']>[0];

export function makeLogger(): {
    debug: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
} {
    return {
        debug: vi.fn(),
        info: vi.fn(),
        error: vi.fn()
    };
}

export function makeParser(folder = '.', logger = makeLogger()): VTSParser {
    return new VTSParser(folder, logger as unknown as Logger);
}

export function seedParser(parser: VTSParser, state: Record<string, unknown>): void {
    Object.assign(parser as unknown as Record<string, unknown>, state);
}

export async function createTempDir(prefix = 'vts-parser-'): Promise<string> {
    const directory = await mkdtemp(join(tmpdir(), prefix));
    temporaryDirectories.push(directory);
    return directory;
}

export async function cleanupTempDirs(): Promise<void> {
    await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
}

export function parserPath(directory: string): string {
    return relative(process.cwd(), directory);
}

export async function writeResource(directory: string, name: string, resource: object): Promise<void> {
    await writeFile(join(directory, name), JSON.stringify(resource));
}

export function step(id: string, action: Record<string, unknown>): VTSStep {
    return {
        id,
        description: `${id} description`,
        type: VTS_RESOURCE_TYPES.STEP,
        action
    } as unknown as VTSStep;
}

export function expectation(id: string, operator: OPERATORS): Expectation {
    const shared = {
        id,
        description: `${id} description`,
        property: 'payload.status',
        operator
    };

    if ([OPERATORS.EXISTS, OPERATORS.NOT_EXISTS, OPERATORS.IS_EMPTY, OPERATORS.IS_NOT_EMPTY].includes(operator)) {
        return shared as Expectation;
    }

    return { ...shared, expected: 200 } as Expectation;
}

export function stepGroup(id: string, executor: EXECUTOR_TYPE, stepRefs: string[]): VTSStepGroup {
    return { id, description: `${id} description`, type: VTS_RESOURCE_TYPES.STEP_GROUP, executor, stepRefs };
}

export function resetReaddirMock(): void {
    readdirMockState.failurePath = undefined;
    readdirMockState.failure = undefined;
}

export function resetTestMocks(): void {
    vi.clearAllMocks();
    resetReaddirMock();
}

export function failReaddirAt(path: string, failure: unknown): void {
    readdirMockState.failurePath = path;
    readdirMockState.failure = failure;
}

export const validResources: VTSResource[] = [
    {
        id: 'plan', description: 'Plan', type: VTS_RESOURCE_TYPES.TEST_PLAN,
        testRefs: ['test'], testsRefs: ['test']
    } as unknown as VTSResource,
    {
        id: 'plugin', description: 'Plugin', type: VTS_RESOURCE_TYPES.PLUGIN_CONFIG, package: '@example/plugin'
    } as VTSResource,
    {
        id: 'test', description: 'Test', type: VTS_RESOURCE_TYPES.TEST_DEFINITION,
        constextRef: 'context', contextRef: 'context', stepsGroupRef: 'group', expectationsRefs: []
    } as unknown as VTSResource,
    {
        id: 'expectation', description: 'Expectation', type: VTS_RESOURCE_TYPES.EXPECTATION,
        property: 'status', operator: 'exists'
    } as VTSResource,
    {
        id: 'context', description: 'Context', type: VTS_RESOURCE_TYPES.CONTEXT,
        dockerComposeFilePath: 'compose.yaml'
    } as VTSResource,
    {
        id: 'group', description: 'Group', type: VTS_RESOURCE_TYPES.STEP_GROUP,
        executor: EXECUTOR_TYPE.CLI, stepRefs: []
    } as VTSResource,
    {
        id: 'step', description: 'Step', type: VTS_RESOURCE_TYPES.STEP,
        action: { type: 'run-command', command: ['echo'] }
    } as unknown as VTSResource
];

