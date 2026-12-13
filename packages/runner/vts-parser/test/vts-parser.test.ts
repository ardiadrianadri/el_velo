import {
    actionFixtures,
    cleanupTempDirs,
    createTempDir,
    expectation,
    failReaddirAt,
    makeLogger,
    makeParser,
    parsedSteps,
    parserPath,
    resetTestMocks,
    seedParser,
    step,
    stepGroup,
    validResources,
    writeResource
} from './mocks.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
    EXECUTOR_TYPE,
    OPERATORS,
    VTS_RESOURCE_TYPES,
    type TestDefinition,
    type TestPlan,
    type VTSResource
} from '@el_velo/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CODES } from '../src/config.js';
import { VTSParser } from '../src/vts-parser.js';

beforeEach(resetTestMocks);

afterEach(cleanupTempDirs);

describe('VTSParser file loading', () => {
    it('logs construction and parses VTS resources from YAML files end to end', async () => {
        const directory = await createTempDir();
        const logger = makeLogger();
        const parser = makeParser(parserPath(directory), logger);

        await writeResource(directory, 'context.yaml', {
            id: 'context', description: 'Docker context', type: VTS_RESOURCE_TYPES.CONTEXT,
            dockerComposeFilePath: 'compose.yaml'
        });
        await writeResource(directory, 'expectation.yml', {
            id: 'expectation', description: 'Successful response', type: VTS_RESOURCE_TYPES.EXPECTATION,
            property: 'payload.status', operator: OPERATORS.EQUALS, expected: 200
        });
        await writeResource(directory, 'group.yaml', {
            id: 'group', description: 'Command group', type: VTS_RESOURCE_TYPES.STEP_GROUP,
            executor: EXECUTOR_TYPE.CLI, stepRefs: ['step']
        });
        await writeResource(directory, 'step.yaml', {
            id: 'step', description: 'Run a command', type: VTS_RESOURCE_TYPES.STEP,
            action: { type: 'run-command', command: ['echo', 'hello'] }
        });
        await writeResource(directory, 'test.yaml', {
            id: 'test', description: 'Smoke test', type: VTS_RESOURCE_TYPES.TEST_DEFINITION,
            tags: ['smoke'], contextRef: 'context', constextRef: 'context',
            stepsGroupRef: 'group', expectationsRefs: ['expectation']
        });
        await writeResource(directory, 'plugin.yaml', {
            id: 'plugin', description: 'A plugin', type: VTS_RESOURCE_TYPES.PLUGIN_CONFIG,
            package: '@example/plugin', enabled: true, options: { mode: 'safe' }
        });
        await writeResource(directory, 'plan.yaml', {
            id: 'plan', description: 'Smoke plan', type: VTS_RESOURCE_TYPES.TEST_PLAN,
            tags: ['ci'], testRefs: ['test'], testsRefs: ['test'],
            plugins: { beforeRun: ['plugin'], beforeTest: ['plugin'], afterTest: ['plugin'], afterRun: ['plugin'] }
        });
        await writeFile(join(directory, 'ignored.txt'), 'not a VTS file');
        await mkdir(join(directory, 'nested'));

        const plans = await parser.parse();
        expect(plans).toEqual([{
            id: 'plan', description: 'Smoke plan', tags: ['ci'],
            tests: [{
                id: 'test', description: 'Smoke test', tags: ['smoke'],
                steps: {
                    id: 'group', description: 'Command group', executor: EXECUTOR_TYPE.CLI,
                    steps: [{
                        id: 'step', description: 'Run a command', action: { type: 'run-command', command: ['echo', 'hello'] }
                    }]
                },
                context: { id: 'context', description: 'Docker context', dockerComposeFilePath: 'compose.yaml' },
                expectations: [{
                    id: 'expectation', description: 'Successful response', property: 'payload.status',
                    operator: OPERATORS.EQUALS, expected: 200
                }]
            }],
            plugins: {
                beforeRun: [{ package: '@example/plugin', enabled: true, options: { mode: 'safe' } }],
                beforeTest: [{ package: '@example/plugin', enabled: true, options: { mode: 'safe' } }],
                afterTest: [{ package: '@example/plugin', enabled: true, options: { mode: 'safe' } }],
                afterRun: [{ package: '@example/plugin', enabled: true, options: { mode: 'safe' } }]
            }
        }]);
        expect(logger.info).toHaveBeenCalledTimes(2);
        expect(logger.debug).toHaveBeenCalled();
    });

    it('lists only YAML files and rejects invalid or empty directories', async () => {
        const directory = await createTempDir();
        const parser = makeParser();
        await writeFile(join(directory, 'one.yaml'), 'id: one');
        await writeFile(join(directory, 'two.yml'), 'id: two');
        await writeFile(join(directory, 'ignored.json'), '{}');
        await mkdir(join(directory, 'folder.yaml'));

        await expect(parser.getVTSFiles(directory)).resolves.toEqual([
            join(directory, 'one.yaml'),
            join(directory, 'two.yml')
        ]);
        await expect(parser.getVTSFiles(join(directory, 'missing'))).rejects.toMatchObject({ code: CODES.CANT_ACCESS_VTS_FOLDER });
        await expect(parser.getVTSFiles('')).rejects.toMatchObject({ code: CODES.CANT_ACCESS_VTS_FOLDER });
        await expect(parser.getVTSFiles(join(directory, 'one.yaml'))).rejects.toMatchObject({ code: CODES.CANT_ACCESS_VTS_FOLDER });

        const empty = await createTempDir();
        await expect(parser.getVTSFiles(empty)).rejects.toMatchObject({ code: CODES.VTS_FILES_NOT_FOUND });

        const noYaml = await createTempDir();
        await writeFile(join(noYaml, 'ignored.txt'), 'still a non-empty directory');
        await expect(parser.getVTSFiles(noYaml)).resolves.toEqual([]);
    });

    it('reads and parses YAML files, propagating malformed YAML and read failures', async () => {
        const directory = await createTempDir();
        const parser = makeParser();
        const validFile = join(directory, 'valid.yaml');
        const invalidFile = join(directory, 'invalid.yaml');
        await writeFile(validFile, 'id: resource\ntype: context@1.0.0');
        await writeFile(invalidFile, 'id: [unterminated');

        await expect(parser.getVTSResources([validFile])).resolves.toEqual([{
            id: 'resource', type: 'context@1.0.0'
        }]);
        await expect(parser.getVTSResources([invalidFile])).rejects.toBeInstanceOf(Error);
        await expect(parser.getVTSResources([join(directory, 'missing.yaml')])).rejects.toMatchObject({ code: 'ENOENT' });
        await expect(parser.getVTSResources([])).resolves.toEqual([]);
    });

    it('wraps non-Error values thrown while reading a folder', async () => {
        const directory = await createTempDir();
        const logger = makeLogger();
        const parser = makeParser('.', logger);
        failReaddirAt(directory, 'read failed');

        await expect(parser.getVTSFiles(directory)).rejects.toMatchObject({
            code: CODES.ERROR_READING_VTS_FOLDER,
            message: `Error reading folder ${directory}`
        });
        expect(logger.error).toHaveBeenCalledWith(VTSParser.name, 'getVTSFiles', expect.objectContaining({
            message: `Error reading folder ${directory}`
        }));
    });

});

describe('VTSParser resource classification', () => {
    it('classifies each supported resource type and accepts an empty list', () => {
        const parser = makeParser();

        expect(() => { parser.classifyVTSResources(validResources); }).not.toThrow();
        expect(() => { parser.classifyVTSResources([]); }).not.toThrow();
        expect(parser.parsePluginConfigs()).toEqual({ plugin: { package: '@example/plugin', enabled: undefined, options: undefined } });
    });

    it.each([
        ['test plan', VTS_RESOURCE_TYPES.TEST_PLAN, { description: 'Plan' }],
        ['plugin config', VTS_RESOURCE_TYPES.PLUGIN_CONFIG, { description: 'Plugin' }],
        ['test definition', VTS_RESOURCE_TYPES.TEST_DEFINITION, { description: 'Test' }],
        ['expectation', VTS_RESOURCE_TYPES.EXPECTATION, { description: 'Expectation' }],
        ['context', VTS_RESOURCE_TYPES.CONTEXT, { description: 'Context' }],
        ['step group', VTS_RESOURCE_TYPES.STEP_GROUP, { description: 'Group' }],
        ['step', VTS_RESOURCE_TYPES.STEP, { description: 'Step' }]
    ])('rejects a malformed %s schema', (_label, type, resourceFields) => {
        const parser = makeParser();
        const resource = { id: 'bad-resource', type, ...resourceFields };

        expect(() => { parser.classifyVTSResources([resource]); }).toThrow(expect.objectContaining({ code: CODES.WRONG_VTS_SCHEMA }));
    });

    it('fails clearly when a resource has an unknown type', () => {
        const parser = makeParser();

        expect(() => { parser.classifyVTSResources([{
            id: 'unknown', description: 'Unknown', type: 'unknown@1.0.0'
        } as unknown as VTSResource]); }).toThrow(TypeError);
    });
});

describe('VTSParser step parsing', () => {
    it('validates and converts every supported CLI, HTTP and Playwright action', () => {
        const parser = makeParser();
        const vtsSteps = actionFixtures.map((action, index) => step(`step-${index}`, action));
        parser.classifyVTSResources(vtsSteps);

        const parsed = parser.parseSteps();
        expect(Object.keys(parsed)).toHaveLength(actionFixtures.length);
        actionFixtures.forEach((action, index) => {
            expect(parsed[`step-${index}`]).toEqual({
                id: `step-${index}`,
                description: `step-${index} description`,
                action
            });
        });
    });

    it('rejects duplicate step IDs and unsupported action objects', () => {
        const duplicateParser = makeParser();
        seedParser(duplicateParser, { vtsSteps: [step('same', actionFixtures[0]), step('same', actionFixtures[1])] });
        expect(() => duplicateParser.parseSteps()).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_DUPLICATE_ID }));

        const invalidParser = makeParser();
        seedParser(invalidParser, { vtsSteps: [step('invalid', { type: 'unknown-action' })] });
        expect(() => invalidParser.parseSteps()).toThrow(expect.objectContaining({ code: CODES.UNSUPPORTED_VTS_STEP_ACTION }));

        const emptyParser = makeParser();
        expect(emptyParser.parseSteps()).toEqual({});
    });
});

describe('VTSParser step groups', () => {
    it('builds typed groups, including nested groups declared later', () => {
        const parser = makeParser();
        seedParser(parser, {
            vtsStepGroups: [
                stepGroup('cli-all', EXECUTOR_TYPE.CLI, ['cli-run', 'cli-write', 'cli-read', 'cli-check', 'cli-nested']),
                stepGroup('cli-nested', EXECUTOR_TYPE.CLI, ['cli-run']),
                stepGroup('http-all', EXECUTOR_TYPE.HTTP, ['http-get', 'http-post', 'http-put', 'http-delete', 'http-nested']),
                stepGroup('http-nested', EXECUTOR_TYPE.HTTP, ['http-get']),
                stepGroup('pw-all', EXECUTOR_TYPE.PLAYWRIGHT, [
                    'pw-navigate', 'pw-click', 'pw-fill', 'pw-press', 'pw-hover', 'pw-focus', 'pw-check',
                    'pw-uncheck', 'pw-select', 'pw-upload', 'pw-drag', 'pw-wait', 'pw-nested'
                ]),
                stepGroup('pw-nested', EXECUTOR_TYPE.PLAYWRIGHT, ['pw-click'])
            ],
            vtsSteps: []
        });

        const parsed = parser.parseStepGroups(parsedSteps);
        expect(parsed['cli-all'].steps).toHaveLength(5);
        expect(parsed['cli-all'].steps[4]).toEqual(parsed['cli-nested']);
        expect(parsed['http-all'].steps).toHaveLength(5);
        expect(parsed['http-all'].steps[4]).toEqual(parsed['http-nested']);
        expect(parsed['pw-all'].steps).toHaveLength(13);
        expect(parsed['pw-all'].steps[12]).toEqual(parsed['pw-nested']);
    });

    it('rejects duplicate group IDs, missing references and collisions between a step and group', () => {
        const duplicate = makeParser();
        seedParser(duplicate, { vtsStepGroups: [stepGroup('same', EXECUTOR_TYPE.CLI, []), stepGroup('same', EXECUTOR_TYPE.CLI, [])] });
        expect(() => duplicate.parseStepGroups({})).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_DUPLICATE_ID }));

        const missing = makeParser();
        seedParser(missing, { vtsStepGroups: [stepGroup('group', EXECUTOR_TYPE.CLI, ['missing'])] });
        expect(() => missing.parseStepGroups({})).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_NOT_FOUND }));

        const collision = makeParser();
        seedParser(collision, { vtsStepGroups: [stepGroup('same', EXECUTOR_TYPE.CLI, ['same'])] });
        expect(() => collision.parseStepGroups({ same: parsedSteps['cli-run'] })).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_DUPLICATE_ID }));
    });

    it.each([
        ['CLI', EXECUTOR_TYPE.CLI, 'http-get'],
        ['HTTP', EXECUTOR_TYPE.HTTP, 'cli-run'],
        ['Playwright', EXECUTOR_TYPE.PLAYWRIGHT, 'http-get']
    ])('rejects a step incompatible with the %s executor', (_label, executor, stepRef) => {
        const parser = makeParser();
        seedParser(parser, { vtsStepGroups: [stepGroup('group', executor, [stepRef])] });

        expect(() => parser.parseStepGroups(parsedSteps)).toThrow(expect.objectContaining({ code: CODES.WRONG_VTS_SCHEMA }));
    });

    it.each([
        ['CLI', EXECUTOR_TYPE.CLI, EXECUTOR_TYPE.HTTP],
        ['HTTP', EXECUTOR_TYPE.HTTP, EXECUTOR_TYPE.CLI],
        ['Playwright', EXECUTOR_TYPE.PLAYWRIGHT, EXECUTOR_TYPE.HTTP]
    ])('rejects a nested group incompatible with the %s executor', (_label, executor, nestedExecutor) => {
        const parser = makeParser();
        seedParser(parser, {
            vtsStepGroups: [
                stepGroup('outer', executor, ['inner']),
                stepGroup('inner', nestedExecutor, [])
            ]
        });

        expect(() => parser.parseStepGroups({})).toThrow(expect.objectContaining({ code: CODES.WRONG_VTS_SCHEMA }));
    });
});

describe('VTSParser context, expectation and definition parsing', () => {
    it('maps contexts and rejects duplicate context IDs', () => {
        const parser = makeParser();
        seedParser(parser, {
            vtsContexts: [{ id: 'ctx', description: 'Context', dockerComposeFilePath: 'compose.yaml' }]
        });
        expect(parser.parseContext()).toEqual({
            ctx: { id: 'ctx', description: 'Context', dockerComposeFilePath: 'compose.yaml' }
        });

        seedParser(parser, { vtsContexts: [
            { id: 'ctx', description: 'Context', dockerComposeFilePath: 'compose.yaml' },
            { id: 'ctx', description: 'Duplicate', dockerComposeFilePath: 'other.yaml' }
        ] });
        expect(() => parser.parseContext()).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_DUPLICATE_ID }));
    });

    it('preserves expected values only for operators that compare a value', () => {
        const parser = makeParser();
        const operators = Object.values(OPERATORS);
        seedParser(parser, { vtsExpectations: operators.map((operator, index) => expectation(`expect-${index}`, operator)) });

        const parsed = parser.parseExpectations();
        expect(Object.keys(parsed)).toHaveLength(operators.length);
        expect(parsed['expect-0']).toHaveProperty('expected', 200);
        expect(parsed['expect-7']).not.toHaveProperty('expected');

        seedParser(parser, { vtsExpectations: [expectation('duplicate', OPERATORS.EXISTS), expectation('duplicate', OPERATORS.NOT_EXISTS)] });
        expect(() => parser.parseExpectations()).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_DUPLICATE_ID }));
    });

    it('resolves test dependencies and reports duplicate or missing references', () => {
        const parser = makeParser();
        const context = { id: 'ctx', description: 'Context', dockerComposeFilePath: 'compose.yaml' };
        const steps = { id: 'group', description: 'Group', executor: EXECUTOR_TYPE.CLI, steps: [] } as const;
        const expected = expectation('expect', OPERATORS.EXISTS);
        const test = {
            id: 'test', description: 'Test', tags: ['smoke'], contextRef: 'ctx', stepsGroupRef: 'group', expectationsRefs: ['expect']
        };
        seedParser(parser, { vtsTestDefinitions: [test] });

        expect(parser.parseTestDefinitions({ group: steps } as never, { ctx: context }, { expect: expected })).toEqual({
            test: { id: 'test', description: 'Test', tags: ['smoke'], steps, context, expectations: [expected] }
        });
        seedParser(parser, { vtsTestDefinitions: [] });
        expect(parser.parseTestDefinitions({}, {}, {})).toEqual({});

        seedParser(parser, { vtsTestDefinitions: [test, { ...test, description: 'Duplicate' }] });
        expect(() => parser.parseTestDefinitions({ group: steps } as never, { ctx: context }, { expect: expected }))
            .toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_DUPLICATE_ID }));

        seedParser(parser, { vtsTestDefinitions: [test] });
        expect(() => parser.parseTestDefinitions({ group: steps } as never, {}, { expect: expected }))
            .toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_NOT_FOUND }));
        expect(() => parser.parseTestDefinitions({}, { ctx: context }, { expect: expected }))
            .toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_NOT_FOUND }));
        expect(() => parser.parseTestDefinitions({ group: steps } as never, { ctx: context }, {}))
            .toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_NOT_FOUND }));
    });
});

describe('VTSParser plugin and plan parsing', () => {
    it('maps plugin configuration and rejects duplicate plugin IDs', () => {
        const parser = makeParser();
        const plugin = { id: 'plugin', package: '@example/plugin', enabled: true, options: { retries: 2 } };
        seedParser(parser, { vtsPluginConfigs: [plugin] });
        expect(parser.parsePluginConfigs()).toEqual({ plugin: { package: '@example/plugin', enabled: true, options: { retries: 2 } } });

        seedParser(parser, { vtsPluginConfigs: [plugin, { ...plugin, enabled: false }] });
        expect(() => parser.parsePluginConfigs()).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_DUPLICATE_ID }));
    });

    it('resolves tests and every plugin hook, omitting plugins when none are configured', () => {
        const parser = makeParser();
        const test = { id: 'test' } as TestDefinition;
        const plugin = { package: '@example/plugin', enabled: true };
        const plans = [
            { id: 'with-hooks', description: 'Hooks', tags: [], testsRefs: ['test'], plugins: {
                beforeRun: ['plugin'], beforeTest: ['plugin'], afterTest: ['plugin'], afterRun: ['plugin']
            } },
            { id: 'empty-hooks', description: 'Empty hooks', tags: [], testsRefs: ['test'], plugins: {} },
            { id: 'without-plugins', description: 'No plugins', tags: [], testsRefs: ['test'] }
        ] as unknown as TestPlan[];
        seedParser(parser, { vtsTestPlans: plans });

        expect(parser.parseTestPlans({ test }, { plugin })).toEqual([
            { id: 'with-hooks', description: 'Hooks', tags: [], tests: [test], plugins: {
                beforeRun: [plugin], beforeTest: [plugin], afterTest: [plugin], afterRun: [plugin]
            } },
            { id: 'empty-hooks', description: 'Empty hooks', tags: [], tests: [test], plugins: undefined },
            { id: 'without-plugins', description: 'No plugins', tags: [], tests: [test], plugins: undefined }
        ]);
        seedParser(parser, { vtsTestPlans: [] });
        expect(parser.parseTestPlans({}, {})).toEqual([]);
    });

    it('rejects missing tests and plugin references at each hook', () => {
        const missingTestParser = makeParser();
        seedParser(missingTestParser, { vtsTestPlans: [{ id: 'plan', testsRefs: ['missing'] }] });
        expect(() => missingTestParser.parseTestPlans({}, {})).toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_NOT_FOUND }));

        for (const hook of ['beforeRun', 'beforeTest', 'afterTest', 'afterRun'] as const) {
            const parser = makeParser();
            seedParser(parser, { vtsTestPlans: [{
                id: 'plan', testsRefs: [], plugins: { [hook]: ['missing-plugin'] }
            }] });
            expect(() => parser.parseTestPlans({}, {}), `${hook} should reject a missing plugin`)
                .toThrow(expect.objectContaining({ code: CODES.VTS_OBJECT_NOT_FOUND }));
        }
    });
});
