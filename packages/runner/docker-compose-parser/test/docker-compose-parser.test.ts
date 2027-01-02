import { resolve } from 'node:path';
import {
    afterEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';
import type * as FsPromises from 'fs/promises';
import type * as JsYaml from 'js-yaml';

const { readFileMock, yamlLoadMock } = vi.hoisted(() => ({
    readFileMock: vi.fn<typeof FsPromises.readFile>(),
    yamlLoadMock: vi.fn<typeof JsYaml.load>()
}));

vi.mock('fs/promises', async importOriginal => {
    const actual = await importOriginal<typeof FsPromises>();
    readFileMock.mockImplementation((...args) => actual.readFile(...args));

    return {
        ...actual,
        readFile: readFileMock
    };
});

vi.mock('js-yaml', async importOriginal => {
    const actual = await importOriginal<typeof JsYaml>();
    yamlLoadMock.mockImplementation(actual.load);

    return {
        ...actual,
        load: yamlLoadMock
    };
});

import type {
    ComposeYamlScalar,
    DockerComposeFile
} from '@el_velo/common';

import {
    asLogger,
    cleanupTempDirs,
    createTempDir,
    makeLogger,
    parserPath,
    rejectPathValidation,
    writeEnvFile,
    writeComposeFile
} from './mocks.js';
import { CODES } from '../src/config.js';
import { DockerComposeParser } from '../src/docker-compose-parser.js';

afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await cleanupTempDirs();
});

describe('DockerComposeParser construction and file loading', () => {
    it('logs construction and resolves a valid Compose file', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: {
                api: { image: 'example/api' }
            }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser(parserPath(filePath), asLogger(logger));

        await expect(parser.getDockerComposeFile(filePath)).resolves.toEqual({
            services: {
                api: { image: 'example/api' }
            }
        });
        expect(logger.info).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'constructor',
            `dockerComposeFilePath: ${parserPath(filePath)}`
        );
        expect(logger.debug).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            'Starting docker compese file parsing'
        );
    });

    it('rejects a missing path and logs the file-not-found error', async () => {
        const logger = makeLogger();
        const parser = new DockerComposeParser('missing-compose.yaml', asLogger(logger));

        await expect(parser.getDockerComposeFile('/path/that/does/not/exist.yaml'))
            .rejects.toMatchObject({ code: CODES.DOCKER_COMPOSE_FILE_NOT_FOUND });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.objectContaining({ code: CODES.DOCKER_COMPOSE_FILE_NOT_FOUND })
        );
    });

    it('rejects a directory because a Compose path must refer to a file', async () => {
        const directory = await createTempDir();
        const parser = new DockerComposeParser('compose.yaml', asLogger(makeLogger()));

        await expect(parser.getDockerComposeFile(directory))
            .rejects.toMatchObject({ code: CODES.DOCKER_COMPOSE_FILE_NOT_FOUND });
    });

    it('returns a not-found error when path validation throws', async () => {
        rejectPathValidation();
        const parser = new DockerComposeParser('compose.yaml', asLogger(makeLogger()));

        await expect(parser.getDockerComposeFile('compose.yaml'))
            .rejects.toMatchObject({ code: CODES.DOCKER_COMPOSE_FILE_NOT_FOUND });
    });

    it('rejects a YAML document that does not match the Compose schema', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: {
                api: { image: 123 }
            }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));

        await expect(parser.getDockerComposeFile(filePath))
            .rejects.toMatchObject({ code: CODES.INVALID_DOCKER_COMPOSE_FILE });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.objectContaining({ code: CODES.INVALID_DOCKER_COMPOSE_FILE })
        );
    });

    it('propagates YAML syntax errors from the YAML loader', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, 'services: [');
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));

        await expect(parser.getDockerComposeFile(filePath)).rejects.toThrow();
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.any(Error),
            CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR
        );
    });

    it('wraps non-Error YAML loader failures using the parse error code', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        yamlLoadMock.mockImplementationOnce(() => {
            throw 'yaml parse failed' as unknown as Error;
        });

        await expect(parser.getDockerComposeFile(filePath)).rejects.toMatchObject({
            code: CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR
        });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.objectContaining({ code: CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR })
        );
    });

    it('falls back to the process environment when the .env file cannot be read', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/${COMPOSE_ENV_FALLBACK_TEST}' } }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        vi.stubEnv('COMPOSE_ENV_FALLBACK_TEST', 'from-process');
        readFileMock.mockResolvedValueOnce('services:\n  api:\n    image: example/${COMPOSE_ENV_FALLBACK_TEST}');
        readFileMock.mockRejectedValueOnce(new Error('env file access failed'));

        await expect(parser.getDockerComposeFile(filePath)).resolves.toMatchObject({
            services: { api: { image: 'example/from-process' } }
        });
        expect(logger.warn).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getInterpolationEnvironment',
            expect.stringContaining("Couldn't read .env file"),
            CODES.ENV_FILE_NOT_FOUND
        );
    });

    it('continues when reading the interpolation .env file rejects with a non-Error value', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        readFileMock.mockResolvedValueOnce('{"services":{"api":{"image":"example/api"}}}');
        readFileMock.mockRejectedValueOnce('env file access failed');

        await expect(parser.getDockerComposeFile(filePath)).resolves.toMatchObject({
            services: { api: { image: 'example/api' } }
        });
        expect(logger.warn).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getInterpolationEnvironment',
            "Couldn't read .env file",
            CODES.ENV_FILE_NOT_FOUND
        );
    });

    it('wraps unexpected interpolation failures with the interpolation error code', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        yamlLoadMock.mockReturnValueOnce({
            get services() {
                throw new Error('compose object access failed');
            }
        });

        await expect(parser.getDockerComposeFile(filePath)).rejects.toMatchObject({
            code: CODES.COMPOSE_INTERPOLATION_ERROR,
            message: "Couldn't load or interpolate Docker Compose variables"
        });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.objectContaining({ code: CODES.COMPOSE_INTERPOLATION_ERROR })
        );
    });

    it('interpolates Compose values from the environment before validation', async () => {
        const directory = await createTempDir();
        await writeEnvFile(directory, [
            'COMPOSE_INTERPOLATION_TAG_TEST=file-tag',
            'COMPOSE_INTERPOLATION_COMMAND_TEST=worker',
            'COMPOSE_INTERPOLATION_TOKEN_TEST=from-file'
        ].join('\n'));
        const filePath = await writeComposeFile(directory, {
            services: {
                api: {
                    image: 'repo/app:${COMPOSE_INTERPOLATION_TAG_TEST}',
                    command: '${COMPOSE_INTERPOLATION_COMMAND_TEST:-node} --message="${COMPOSE_INTERPOLATION_MESSAGE_TEST:-hello world}"',
                    environment: {
                        TOKEN: '${COMPOSE_INTERPOLATION_TOKEN_TEST}',
                        FALLBACK: '${COMPOSE_INTERPOLATION_MISSING_TEST:-fallback}',
                        LITERAL: '$${COMPOSE_INTERPOLATION_TOKEN_TEST}'
                    }
                }
            }
        });
        vi.stubEnv('COMPOSE_INTERPOLATION_TAG_TEST', 'host-tag');
        const parser = new DockerComposeParser('compose.yaml', asLogger(makeLogger()));

        await expect(parser.getDockerComposeFile(filePath)).resolves.toMatchObject({
            services: {
                api: {
                    image: 'repo/app:host-tag',
                    command: 'worker --message="hello world"',
                    environment: {
                        TOKEN: 'from-file',
                        FALLBACK: 'fallback',
                        LITERAL: '${COMPOSE_INTERPOLATION_TOKEN_TEST}'
                    }
                }
            }
        });
    });

    it('returns a structured error when a required interpolation variable is unavailable', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: {
                api: {
                    image: 'repo/app:${COMPOSE_REQUIRED_TEST:?Set COMPOSE_REQUIRED_TEST}'
                }
            }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        vi.stubEnv('COMPOSE_REQUIRED_TEST', '');

        await expect(parser.getDockerComposeFile(filePath)).rejects.toMatchObject({
            code: CODES.COMPOSE_INTERPOLATION_ERROR,
            message: "Required Compose variable 'COMPOSE_REQUIRED_TEST' is unset or empty: Set COMPOSE_REQUIRED_TEST"
        });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.objectContaining({ code: CODES.COMPOSE_INTERPOLATION_ERROR })
        );
    });

    it('reports read failures using the file access error code', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        readFileMock.mockRejectedValueOnce(new Error('read failed'));

        await expect(parser.getDockerComposeFile(filePath)).rejects.toThrow('read failed');
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.objectContaining({ message: 'read failed' }),
            CODES.CANT_ACCESS_DOCKER_COMPOSE_FOLDER
        );
    });

    it('wraps non-Error read failures using the file access error code', async () => {
        const directory = await createTempDir();
        const filePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        readFileMock.mockRejectedValueOnce('read failed');

        await expect(parser.getDockerComposeFile(filePath)).rejects.toMatchObject({
            code: CODES.CANT_ACCESS_DOCKER_COMPOSE_FOLDER
        });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getDockerComposeFile',
            expect.objectContaining({ code: CODES.CANT_ACCESS_DOCKER_COMPOSE_FOLDER })
        );
    });
});

describe('DockerComposeParser value builders', () => {
    const parser = new DockerComposeParser('compose.yaml', asLogger(makeLogger()));

    it('builds environment variables from arrays, objects and absent values', async () => {
        vi.stubEnv('FEATURE', 'enabled');
        vi.stubEnv('COMPOSE_TEST_MISSING_ENV', '');
        vi.stubEnv('OPTIONAL', 'set-in-process');
        vi.stubEnv('COMPOSE_TEST_EMPTY_ENV', 'from-process');
        await expect(parser.buildEnvironment(undefined)).resolves.toEqual({});
        await expect(parser.buildEnvironment([
            'FEATURE',
            'COMPOSE_TEST_MISSING_ENV',
            'COMPOSE_TEST_UNSET_ENV_EXPECTED_ABSENT',
            'MODE=test',
            'TOKEN=part=two',
            'EMPTY='
        ])).resolves.toEqual({
            FEATURE: 'enabled',
            COMPOSE_TEST_MISSING_ENV: '',
            MODE: 'test',
            TOKEN: 'part=two',
            EMPTY: ''
        });

        const environment: Record<string, ComposeYamlScalar> = {
            MODE: 'test',
            RETRIES: 3,
            ENABLED: true,
            OPTIONAL: null,
            COMPOSE_TEST_EMPTY_ENV: ''
        };
        await expect(parser.buildEnvironment(environment, undefined)).resolves.toEqual({
            MODE: 'test',
            RETRIES: '3',
            ENABLED: 'true',
            OPTIONAL: 'set-in-process',
            COMPOSE_TEST_EMPTY_ENV: 'from-process'
        });
        await expect(parser.buildEnvironment({ MODE: 'test' })).resolves.toEqual({ MODE: 'test' });

        const logger = makeLogger();
        const warningParser = new DockerComposeParser('compose.yaml', asLogger(logger));
        await expect(warningParser.buildEnvironment({ COMPOSE_TEST_UNSET_NULL_VALUE: null }, undefined))
            .resolves.toEqual({});
        expect(logger.warn).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getEnvironmentVariablesFromRecord',
            'The environment variable COMPOSE_TEST_UNSET_NULL_VALUE is empty',
            CODES.EMPTY_ENVIRONMENT_VARIABLE
        );
    });

    it('loads env_file paths from strings and objects, in order, and merges them into the service environment', async () => {
        const directory = await createTempDir();
        const composePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        await writeEnvFile(directory, 'SHARED=first\nFIRST_ONLY=first');
        const secondEnvPath = resolve(directory, 'second.env');
        const { writeFile } = await import('node:fs/promises');
        await writeFile(secondEnvPath, 'SHARED=second\nSECOND_ONLY=second', 'utf-8');

        const parser = new DockerComposeParser(composePath, asLogger(makeLogger()));

        await expect(parser.getEnvironmentVariablesFromEnvFiles([
            '.env',
            { path: 'second.env' },
            { path: '' }
        ])).resolves.toEqual({
            SHARED: 'second',
            FIRST_ONLY: 'first',
            SECOND_ONLY: 'second'
        });
        await expect(parser.getEnvironmentVariablesFromEnvFiles({ path: '.env' }))
            .resolves.toEqual({ SHARED: 'first', FIRST_ONLY: 'first' });
        await expect(parser.getEnvironmentVariablesFromEnvFiles({ path: '' })).resolves.toEqual({});
        await expect(parser.getEnvironmentVariablesFromEnvFiles(undefined)).resolves.toEqual({});
        await expect(parser.buildEnvironment({ SHARED: 'service' }, '.env')).resolves.toEqual({
            SHARED: 'service',
            FIRST_ONLY: 'first'
        });
    });

    it('preserves raw env_file values, including quotes and dollar expressions', async () => {
        const directory = await createTempDir();
        const composePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const rawEnvPath = resolve(directory, 'raw.env');
        const { writeFile } = await import('node:fs/promises');
        await writeFile(rawEnvPath, [
            '# comment',
            '',
            'QUOTED="hello world"',
            'DOLLAR=${HOST_VALUE}',
            'INLINE=left # remains in raw mode',
            'EMPTY=',
            'NO_EQUALS',
            '=ignored'
        ].join('\n'), 'utf-8');
        const parser = new DockerComposeParser(composePath, asLogger(makeLogger()));

        await expect(parser.getEnvironmentVariablesFromEnvFiles({ path: 'raw.env', format: 'raw' }))
            .resolves.toEqual({
                QUOTED: '"hello world"',
                DOLLAR: '${HOST_VALUE}',
                INLINE: 'left # remains in raw mode',
                EMPTY: '',
                NO_EQUALS: ''
            });
    });

    it('interpolates default env_files while leaving raw env_files unchanged', async () => {
        const directory = await createTempDir();
        const composePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        await writeEnvFile(directory, 'COMPOSE_ENV_FILE_PROJECT_TOKEN=project-value');
        const { writeFile } = await import('node:fs/promises');
        await writeFile(resolve(directory, 'default.env'), [
            'TOKEN=${COMPOSE_ENV_FILE_HOST_TOKEN}',
            'DEFAULT=${COMPOSE_ENV_FILE_MISSING_TOKEN:-fallback-value}',
            'ESCAPED=$$COMPOSE_ENV_FILE_HOST_TOKEN',
            'PROJECT=${COMPOSE_ENV_FILE_PROJECT_TOKEN}'
        ].join('\n'), 'utf-8');
        await writeFile(resolve(directory, 'raw.env'), [
            'RAW_TOKEN=${COMPOSE_ENV_FILE_HOST_TOKEN}',
            'RAW_DEFAULT=${COMPOSE_ENV_FILE_MISSING_TOKEN:-fallback-value}',
            'RAW_ESCAPED=$$COMPOSE_ENV_FILE_HOST_TOKEN',
            'RAW_PROJECT=${COMPOSE_ENV_FILE_PROJECT_TOKEN}'
        ].join('\n'), 'utf-8');
        vi.stubEnv('COMPOSE_ENV_FILE_HOST_TOKEN', 'host-value');
        vi.stubEnv('COMPOSE_ENV_FILE_MISSING_TOKEN', '');
        const parser = new DockerComposeParser(composePath, asLogger(makeLogger()));

        await expect(parser.getEnvironmentVariablesFromEnvFiles([
            { path: 'default.env' },
            { path: 'raw.env', format: 'raw' }
        ])).resolves.toEqual({
            TOKEN: 'host-value',
            DEFAULT: 'fallback-value',
            ESCAPED: '$COMPOSE_ENV_FILE_HOST_TOKEN',
            PROJECT: 'project-value',
            RAW_TOKEN: '${COMPOSE_ENV_FILE_HOST_TOKEN}',
            RAW_DEFAULT: '${COMPOSE_ENV_FILE_MISSING_TOKEN:-fallback-value}',
            RAW_ESCAPED: '$$COMPOSE_ENV_FILE_HOST_TOKEN',
            RAW_PROJECT: '${COMPOSE_ENV_FILE_PROJECT_TOKEN}'
        });
    });

    it('returns a structured interpolation error for a required env_file variable', async () => {
        const directory = await createTempDir();
        const composePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const { writeFile } = await import('node:fs/promises');
        await writeFile(resolve(directory, 'required.env'), 'TOKEN=${COMPOSE_ENV_FILE_REQUIRED_TOKEN:?Set the token}', 'utf-8');
        vi.stubEnv('COMPOSE_ENV_FILE_REQUIRED_TOKEN', '');
        const logger = makeLogger();
        const parser = new DockerComposeParser(composePath, asLogger(logger));

        await expect(parser.getEnvironmentVariablesFromEnvFiles('required.env')).rejects.toMatchObject({
            code: CODES.COMPOSE_INTERPOLATION_ERROR,
            message: "Required Compose variable 'COMPOSE_ENV_FILE_REQUIRED_TOKEN' is unset or empty: Set the token"
        });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getEnvironmentVariablesFromEnvFiles',
            expect.objectContaining({ code: CODES.COMPOSE_INTERPOLATION_ERROR })
        );
    });

    it('rejects unsupported env_file formats with a structured error', async () => {
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));

        await expect(parser.getEnvironmentVariablesFromEnvFiles({ path: 'vars.env', format: 'yaml' }))
            .rejects.toMatchObject({
                code: CODES.ENV_FILE_FORMAT_NOT_SUPPORTED,
                message: "Unsupported env_file format 'yaml' for vars.env"
            });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getEnvironmentVariablesFromEnvFiles',
            expect.objectContaining({ code: CODES.ENV_FILE_FORMAT_NOT_SUPPORTED })
        );
    });

    it('throws for unreadable required env_files and silently skips optional missing files', async () => {
        const directory = await createTempDir();
        const composePath = await writeComposeFile(directory, {
            services: { api: { image: 'example/api' } }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser(composePath, asLogger(logger));

        readFileMock.mockRejectedValueOnce(new Error('permission denied'));
        const requiredReadError = await parser.getEnvironmentVariablesFromEnvFiles({ path: 'missing.env' })
            .then(() => undefined, (error: unknown) => error);
        expect(requiredReadError).toMatchObject({ code: CODES.ENV_FILE_NOT_FOUND });
        expect(requiredReadError).toBeInstanceOf(Error);
        if (requiredReadError instanceof Error) {
            expect(requiredReadError.message).toContain('permission denied');
        }
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getEnvironmentVariablesFromEnvFiles',
            expect.objectContaining({ code: CODES.ENV_FILE_NOT_FOUND })
        );

        logger.error.mockClear();
        readFileMock.mockRejectedValueOnce(Object.assign(new Error('file not found'), { code: 'ENOENT' }));
        await expect(parser.getEnvironmentVariablesFromEnvFiles({
            path: 'optional.env',
            required: false
        })).resolves.toEqual({});
        expect(logger.error).not.toHaveBeenCalled();

        readFileMock.mockRejectedValueOnce(Object.assign(new Error('permission denied'), { code: 'EACCES' }));
        await expect(parser.getEnvironmentVariablesFromEnvFiles({
            path: 'optional-but-not-readable.env',
            required: false
        })).rejects.toMatchObject({ code: CODES.ENV_FILE_NOT_FOUND });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getEnvironmentVariablesFromEnvFiles',
            expect.objectContaining({ code: CODES.ENV_FILE_NOT_FOUND })
        );

        logger.error.mockClear();
        readFileMock.mockRejectedValueOnce('read failed');
        await expect(parser.getEnvironmentVariablesFromEnvFiles('non-error-failure.env'))
            .rejects.toMatchObject({ code: CODES.ENV_FILE_NOT_FOUND });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'getEnvironmentVariablesFromEnvFiles',
            expect.objectContaining({ code: CODES.ENV_FILE_NOT_FOUND })
        );
    });

    it('builds commands from strings, arrays and absent values', () => {
        expect(parser.buildCommand(undefined)).toEqual([]);
        expect(parser.buildCommand(null)).toEqual([]);
        expect(parser.buildCommand('')).toEqual([]);
        expect(parser.buildCommand('node server.js')).toEqual(['node', 'server.js']);

        const command = ['node', 'server.js'];
        expect(parser.buildCommand(command)).toBe(command);
    });

    it('preserves shell-style quoting and escaping without evaluating shell syntax', () => {
        expect(parser.buildCommand('node --message="hello world"')).toEqual([
            'node',
            '--message=hello world'
        ]);
        expect(parser.buildCommand(String.raw`node escaped\ whitespace "" ''`)).toEqual([
            'node',
            'escaped whitespace',
            '',
            ''
        ]);
        expect(parser.buildCommand(String.raw`sh -c 'printf "%s" "$HOME"'`)).toEqual([
            'sh',
            '-c',
            'printf "%s" "$HOME"'
        ]);
    });

    it('builds published port mappings and rejects entries without a published port', () => {
        expect(parser.buildPortsMapping(undefined)).toEqual([]);
        expect(parser.buildPortsMapping([
            { target: 80, published: 8080, host_ip: '0.0.0.0', protocol: 'tcp' },
            '9000:90',
            '9001:91/tcp',
            '0.0.0.0:9002:92'
        ])).toEqual(['8080:80', '9000:90', '9001:91', '9002:92']);

        expect(() => parser.buildPortsMapping([{ target: 443 }])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping(['3000'])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping([53])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping([{ target: 80, published: 8080, protocol: 'udp' }])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping([{ target: 80, published: 8080, protocol: 'sctp' }])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping([{ target: 80, published: 8080, host_ip: '127.0.0.1' }])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping(['8080:80/udp'])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping(['8080:80/sctp'])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
        expect(() => parser.buildPortsMapping(['127.0.0.1:8080:80'])).toThrow(
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );
    });

    it('converts exposed ports to strings', () => {
        expect(parser.buildExposePorts(undefined)).toEqual([]);
        expect(parser.buildExposePorts([80, '443', 3000])).toEqual(['80', '443', '3000']);
    });

    it('builds volume mappings for mount objects and string declarations', () => {
        expect(parser.buildVolumesMapping(undefined)).toEqual([]);
        expect(parser.buildVolumesMapping([
            { type: 'bind', target: '/data', source: './data' },
            { type: 'volume', target: '/cache' },
            './logs:/var/log',
            '/scratch:/scratch:rw',
            'cache:/cache',
            '../shared:/shared:ro',
            '/host/data:/host-data:ro',
            { type: 'bind', target: '/readonly', source: '/var/data', read_only: true }
        ])).toEqual([
            `${resolve(process.cwd(), 'data')}:/data:rw`,
            `${resolve(process.cwd(), 'logs')}:/var/log`,
            '/scratch:/scratch:rw',
            'cache:/cache',
            `${resolve(process.cwd(), '../shared')}:/shared:ro`,
            '/host/data:/host-data:ro',
            '/var/data:/readonly:ro'
        ]);

        expect(() => parser.buildVolumesMapping(['/scratch'])).toThrow(
            expect.objectContaining({ code: CODES.VOLUME_CONFIGURATION_INFERRED })
        );
    });

    it('warns and omits unsupported volume types and bind mounts without a source', () => {
        const logger = makeLogger();
        const volumeParser = new DockerComposeParser('compose.yaml', asLogger(logger));

        expect(volumeParser.buildVolumesMapping([
            { type: 'volume', target: '/named-volume' },
            { type: 'bind', target: '/missing-source' }
        ])).toEqual([]);
        expect(logger.warn).toHaveBeenNthCalledWith(
            1,
            DockerComposeParser.name,
            'buildVolumesMapping',
            "The volume type 'volume' is not supported; only bind mounts are supported",
            CODES.NOT_SUPPORTED_BIND_VOLUME_MODE
        );
        expect(logger.warn).toHaveBeenNthCalledWith(
            2,
            DockerComposeParser.name,
            'buildVolumesMapping',
            "The source for volume '/missing-source' is not defined",
            CODES.SOURCE_VOLUME_NOT_FOUND
        );
    });
});

describe('DockerComposeParser environment conversion', () => {
    it('converts services and selects the first service as the entrypoint', async () => {
        const parser = new DockerComposeParser('compose.yaml', asLogger(makeLogger()));
        const compose: DockerComposeFile = {
            services: {
                api: {
                    image: 'example/api',
                    environment: { MODE: 'test' },
                    command: ['node', 'server.js'],
                    ports: ['8080:80', { target: 443, published: 8443 }],
                    expose: [80, '443'],
                    volumes: ['./data:/data', { type: 'bind', target: '/cache' }]
                },
                worker: { image: 'example/worker' }
            }
        };

        await expect(parser.dockerComposeToEnvironment(compose)).resolves.toMatchObject({
            entrypoint: 'api',
            services: [
                {
                    name: 'api',
                    image: 'example/api',
                    environment: { MODE: 'test' },
                    command: ['node', 'server.js'],
                    portsMapping: ['8080:80', '8443:443'],
                    exposePorts: ['80', '443'],
                    volumes: [`${resolve(process.cwd(), 'data')}:/data`]
                },
                {
                    name: 'worker',
                    image: 'example/worker',
                    environment: {},
                    command: [],
                    portsMapping: [],
                    exposePorts: [],
                    volumes: []
                }
            ]
        });
    });

    it('rejects a Compose file that has no services to run', async () => {
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));

        await expect(parser.dockerComposeToEnvironment({ services: {} })).rejects.toMatchObject(
            expect.objectContaining({ code: CODES.NO_SERVICE_DEFINED })
        );
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'dockerComposeToEnvironment',
            expect.objectContaining({ code: CODES.NO_SERVICE_DEFINED })
        );
    });

    it('rejects a service with an empty name', async () => {
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));

        await expect(parser.dockerComposeToEnvironment({ services: { '': { image: 'example/api' } } }))
            .rejects.toMatchObject({ code: CODES.NO_SERVICE_DEFINED });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'dockerComposeToEnvironment',
            expect.objectContaining({ code: CODES.NO_SERVICE_DEFINED })
        );
    });

    it('propagates service conversion errors and wraps unexpected failures', async () => {
        const logger = makeLogger();
        const parser = new DockerComposeParser('compose.yaml', asLogger(logger));
        const compose: DockerComposeFile = {
            services: { api: { image: 'example/api', ports: ['80'] } }
        };

        await expect(parser.dockerComposeToEnvironment(compose)).rejects.toMatchObject({
            code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION
        });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'dockerComposeToEnvironment',
            expect.objectContaining({ code: CODES.WRONG_MAPPING_PORTS_CONFIGURATION })
        );

        vi.spyOn(parser, 'buildCommand').mockImplementation(() => {
            throw new Error('unexpected command conversion failure');
        });
        await expect(parser.dockerComposeToEnvironment({
            services: { api: { image: 'example/api' } }
        })).rejects.toMatchObject({ code: CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR });
        expect(logger.error).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'dockerComposeToEnvironment',
            expect.objectContaining({ code: CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR })
        );
    });

    it('parses a Compose file end to end', async () => {
        const directory = await createTempDir();
        const envFilePath = resolve(directory, 'service.env');
        const { writeFile } = await import('node:fs/promises');
        await writeFile(envFilePath, 'FEATURE=from-env-file\nDATABASE_URL="postgres://localhost/app"\nLITERAL=${HOST_VALUE}', 'utf-8');
        const filePath = await writeComposeFile(directory, {
            services: {
                api: {
                    image: 'example/api',
                    environment: ['FEATURE=test', 'MODE=test'],
                    env_file: { path: 'service.env', required: true, format: 'raw' },
                    command: 'node server.js',
                    ports: ['8080:80'],
                    expose: [80],
                    volumes: ['/tmp/data:/tmp/data:rw']
                }
            }
        });
        const logger = makeLogger();
        const parser = new DockerComposeParser(filePath, asLogger(logger));

        expect(await parser.parse()).toMatchObject({
            entrypoint: 'api',
            services: [{
                name: 'api',
                image: 'example/api',
                environment: {
                    FEATURE: 'test',
                    MODE: 'test',
                    DATABASE_URL: '"postgres://localhost/app"',
                    LITERAL: '${HOST_VALUE}'
                },
                command: ['node', 'server.js'],
                portsMapping: ['8080:80'],
                exposePorts: ['80'],
                volumes: ['/tmp/data:/tmp/data:rw']
            }]
        });
        expect(logger.info).toHaveBeenCalledWith(
            DockerComposeParser.name,
            'parse',
            'Building environment for test'
        );
    });
});
