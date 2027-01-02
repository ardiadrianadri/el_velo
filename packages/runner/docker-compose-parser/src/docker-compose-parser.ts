import {
    DockerComposeMountType,
    Logger,
    PathValidation,
    VeloError,
    parseCommandWords,
    parseRawEnvFile
} from '@el_velo/common';

import { DockerEnvironment } from '@el_velo/docker-orchestator';

import type {
    ComposeYamlScalar,
    DockerComposeEnvFile,
    DockerComposeFile,
    DockerComposeMount,
    DockerComposePort,
    Environment,
    Service
} from '@el_velo/common';

import { parse as parseDotEnv } from 'dotenv';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { readFile } from 'fs/promises';
import { load } from 'js-yaml';
import { Validator } from '@cfworker/json-schema';

import {
    CODES,
    dockerComposeSchema
} from './config.js';
import {
    ComposeInterpolationError,
    type ComposeInterpolationEnvironment,
    interpolateComposeValues
} from './compose-interpolation.js';


export class DockerComposeParser {

    private fullDockerComposeFilePath = '';

    constructor(dockerComposeFilePath: string, private logger: Logger = new Logger()) {
        const methodName = 'constructor';
        this.logger.info(DockerComposeParser.name, methodName, `dockerComposeFilePath: ${dockerComposeFilePath}`);
        this.fullDockerComposeFilePath = resolve(process.cwd(), dockerComposeFilePath);
    }

    private async validateDockerComposeFile(directory: string): Promise<boolean> {
        const methodName = 'validateDockerComposeFolder';
        this.logger.debug(DockerComposeParser.name, methodName, 'Validate Docker compose folder');

        try {
            const pathValidation = new PathValidation();

            return await pathValidation.validate(directory) && await pathValidation.isAFile(directory);
        }
        catch {
            return false;
        }
    }

    private async getInterpolationEnvironment(basePath: string): Promise<ComposeInterpolationEnvironment> {
        let envFileValues: Record<string, string> = {};

        try {
            const envFileContent = await readFile(join(basePath, '.env'), 'utf-8');
            envFileValues = parseDotEnv(envFileContent);
        } catch (error: unknown) {
            let errorMessage = 'Couldn\'t read .env file';
            if (error instanceof Error) {
                errorMessage = `${errorMessage}: ${error.message}`;
            }
            this.logger.warn(DockerComposeParser.name, 'getInterpolationEnvironment', errorMessage, CODES.ENV_FILE_NOT_FOUND);

            return {
                ...process.env
            };
        }

        return {
            ...envFileValues,
            ...process.env
        };
    }

    public async getDockerComposeFile(path: string): Promise<DockerComposeFile> {
        const methodName = 'getDockerComposeFile';
        this.logger.debug(DockerComposeParser.name, methodName, 'Starting docker compese file parsing');

        const isValidPath = await this.validateDockerComposeFile(path);

        if (!isValidPath) {
            const error = new VeloError(CODES.DOCKER_COMPOSE_FILE_NOT_FOUND, 'Not accesible or invalid yaml file');
            this.logger.error(DockerComposeParser.name, methodName, error);
            throw error;
        }

        let fileContent;
        try {
            fileContent = await readFile(path, 'utf-8');
        } catch (e: unknown) {
            let error;
            if (e instanceof Error) {
                error = e;
                this.logger.error(DockerComposeParser.name, methodName, error, CODES.CANT_ACCESS_DOCKER_COMPOSE_FOLDER);
            } else {
                error = new VeloError(CODES.CANT_ACCESS_DOCKER_COMPOSE_FOLDER, 'Can\'t read Docker Compose file');
                this.logger.error(DockerComposeParser.name, methodName, error);
            }

            throw error;
        }

        let dockerCompose: DockerComposeFile;
        try {
            dockerCompose = load(fileContent, { filename: path }) as DockerComposeFile;
        } catch (e: unknown) {
            let error;

            if (e instanceof Error) {
                error = e;
                this.logger.error(DockerComposeParser.name, methodName, error, CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR);
            } else {
                error = new VeloError(CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR, 'Couldn\'t parse Docker Compose file');
                this.logger.error(DockerComposeParser.name, methodName, error);
            }

            throw error;
        }

        try {
            const interpolationEnvironment = await this.getInterpolationEnvironment(dirname(path));
            dockerCompose = interpolateComposeValues(dockerCompose, interpolationEnvironment);
        } catch (e: unknown) {
            const message = e instanceof ComposeInterpolationError
                ? e.message
                : 'Couldn\'t load or interpolate Docker Compose variables';
            const error = new VeloError(CODES.COMPOSE_INTERPOLATION_ERROR, message);
            this.logger.error(DockerComposeParser.name, methodName, error);
            throw error;
        }

        const validator = new Validator(dockerComposeSchema);
        const dockerCompseValidation = validator.validate(dockerCompose);

        if (!dockerCompseValidation.valid) {
            const error = new VeloError(CODES.INVALID_DOCKER_COMPOSE_FILE, `Invalid docker compose object: ${JSON.stringify(dockerCompseValidation.errors, null, 2)}`);
            this.logger.error(DockerComposeParser.name, methodName, error);
            throw error;
        }

        return dockerCompose;
    }

    private async getEnvironmentVariablesFromRecord(environment: Record<string, ComposeYamlScalar> | string[] | undefined): Promise<Record<string, string>> {
        const methodName = 'getEnvironmentVariablesFromRecord';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the environment variables from record');
        if (!environment) {
            return {};
        }

        const interpolationEnvironment = await this.getInterpolationEnvironment(process.cwd());

        if (Array.isArray(environment)) {
            return environment.reduce((acc, value) => {
                let key;
                let val;

                const separatorIndex = value.indexOf('=');
                if (separatorIndex !== -1) {
                    key = value.slice(0, separatorIndex);
                    val = value.slice(separatorIndex + 1);
                } else if (interpolationEnvironment[value] !== undefined) {
                    key = value;
                    val = interpolationEnvironment[value];
                } else {
                    this.logger.warn(DockerComposeParser.name, methodName, `The environment variable ${value} is not defined`, CODES.ENV_VARIABLE_NOT_FOUND);
                    return acc;
                }

                return {
                    ...acc,
                    [key]: val
                };
            }, {});
        }


        return Object.entries(environment).reduce((acc, [key, value]) => {
            let result = acc;

            if (value !== null) {
                result = {
                    ...acc,
                    [key]: String(value)
                };
            }

            if (interpolationEnvironment[key] !== undefined) {
                result = {
                    ...result,
                    [key]: interpolationEnvironment[key]
                };
            }

            if (value === null && interpolationEnvironment[key] === undefined) {
                this.logger.warn(DockerComposeParser.name, methodName, `The environment variable ${key} is empty`, CODES.EMPTY_ENVIRONMENT_VARIABLE);
            }

            return result;
        }, {});
    }

    public async getEnvironmentVariablesFromEnvFiles (envFiles: string | DockerComposeEnvFile | (string | DockerComposeEnvFile)[] | undefined): Promise<Record<string, string>> {
        const methodName = 'getEnvironmentVariablesFromEnvFiles';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the environment variables from env files');

        if (!envFiles) {
            return {};
        }

        let envFilesArray: (string | DockerComposeEnvFile)[] = [];

        if (typeof envFiles === 'string') {
            envFilesArray.push(envFiles);
        } else if (Array.isArray(envFiles)) {
            envFilesArray = envFiles;
        } else if (envFiles.path) {
            envFilesArray.push(envFiles);
        }

        let interpolationEnvironmentPromise: Promise<ComposeInterpolationEnvironment> | undefined;

        return envFilesArray.reduce(async (accPromise: Promise<Record<string, string>>, envFileEntry) => {
            const acc = await accPromise;
            const envFile: DockerComposeEnvFile = typeof envFileEntry === 'string'
                ? { path: envFileEntry }
                : envFileEntry;
            if (!envFile.path) {
                return acc;
            }

            if (envFile.format !== undefined && envFile.format !== 'raw') {
                const error = new VeloError(
                    CODES.ENV_FILE_FORMAT_NOT_SUPPORTED,
                    `Unsupported env_file format '${envFile.format}' for ${envFile.path}`
                );
                this.logger.error(DockerComposeParser.name, methodName, error);
                throw error;
            }

            const resolvedEnvFilePath = resolve(dirname(this.fullDockerComposeFilePath), envFile.path);
            try {
                const envFileContent = await readFile(resolvedEnvFilePath, 'utf-8');
                const parsedEnvFile = envFile.format === 'raw'
                    ? parseRawEnvFile(envFileContent)
                    : interpolateComposeValues(
                        parseDotEnv(envFileContent),
                        await (interpolationEnvironmentPromise ??= this.getInterpolationEnvironment(
                            dirname(this.fullDockerComposeFilePath)
                        ))
                    );
                return { ...acc, ...parsedEnvFile };
            } catch (error: unknown) {
                if (error instanceof ComposeInterpolationError) {
                    const veloError = new VeloError(CODES.COMPOSE_INTERPOLATION_ERROR, error.message);
                    this.logger.error(DockerComposeParser.name, methodName, veloError);
                    throw veloError;
                }

                if (
                    envFile.required === false
                    && error instanceof Error
                    && 'code' in error
                    && error.code === 'ENOENT'
                ) {
                    return acc;
                }

                let errorMessage = `Couldn't read env file at ${resolvedEnvFilePath}`;
                if (error instanceof Error) {
                    errorMessage = `${errorMessage}: ${error.message}`;
                }
                const veloError = new VeloError(CODES.ENV_FILE_NOT_FOUND, errorMessage);
                this.logger.error(DockerComposeParser.name, methodName, veloError);
                throw veloError;
            }
        }, Promise.resolve({}));
    }


    public async buildEnvironment(environment: Record<string, ComposeYamlScalar> | string[] | undefined, envFiles?: string | DockerComposeEnvFile | (string | DockerComposeEnvFile)[]): Promise<Record<string, ComposeYamlScalar>> {
        const methodName = 'buildEnvironment';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the environment variables');
        let fullEnvironment: Record<string, string> = envFiles
            ? await this.getEnvironmentVariablesFromEnvFiles(envFiles)
            : {};

        fullEnvironment = {
            ...fullEnvironment,
            ...(await this.getEnvironmentVariablesFromRecord(environment))
        };

        return fullEnvironment;
    }

    public buildCommand(command: string | string[] | null | undefined): string[] {
        const methodName = 'buildCommand';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the command to run on the container');
        if (!command) {
            return [];
        }

        return Array.isArray(command)
            ? command
            : parseCommandWords(command);
    }

    public buildPortsMapping(ports: (string | number | DockerComposePort)[] | undefined): string[] {
        const methodName = 'buildPortsMapping';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the ports mapping for the container');
        if (!ports) {
            return [];
        }

        const rejectPortMapping = (port: string | number | DockerComposePort, reason: string): never => {
            const error = new VeloError(
                CODES.WRONG_MAPPING_PORTS_CONFIGURATION,
                `The port mapping configuration is invalid. ${reason}: ${JSON.stringify(port)}`
            );
            this.logger.error(DockerComposeParser.name, methodName, error);
            throw error;
        };

        return ports.map(port => {
            if (typeof (port) === 'object') {
                if (!port.published) {
                    return rejectPortMapping(port, 'There is no published port defined');
                }

                if (port.host_ip !== undefined && port.host_ip !== '0.0.0.0') {
                    return rejectPortMapping(port, 'Host IP binding is not supported');
                }

                if (port.protocol !== undefined && port.protocol !== 'tcp') {
                    return rejectPortMapping(port, `Protocol '${port.protocol}' is not supported; only TCP is supported`);
                }

                return `${port.published}:${port.target}`;
            } else if (typeof (port) === 'string' && port.includes(':')) {
                const protocolSeparatorIndex = port.lastIndexOf('/');
                const protocol = protocolSeparatorIndex === -1
                    ? undefined
                    : port.slice(protocolSeparatorIndex + 1);
                if (protocol !== undefined && protocol !== 'tcp') {
                    return rejectPortMapping(port, `Protocol '${protocol}' is not supported; only TCP is supported`);
                }

                const mapping = protocolSeparatorIndex === -1
                    ? port
                    : port.slice(0, protocolSeparatorIndex);
                const mappingParts = mapping.split(':');
                if (mappingParts.length > 2) {
                    if (mappingParts.length === 3 && mappingParts[0] === '0.0.0.0' && mappingParts[1] && mappingParts[2]) {
                        return `${mappingParts[1]}:${mappingParts[2]}`;
                    }

                    return rejectPortMapping(port, 'Host IP binding is not supported');
                }

                return mapping;
            } else {
                return rejectPortMapping(port, 'There is no published port defined');
            }
        });
    }

    public buildExposePorts(ports: (string | number)[] | undefined): string[] {
        const methodName = 'buildExposePorts';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the exposed ports for the container');

        if (!ports) {
            return [];
        }

        return ports.map(port => `${port}`);
    }

    private resolveBindMountSource(source: string): string {
        return isAbsolute(source)
            ? source
            : resolve(dirname(this.fullDockerComposeFilePath), source);
    }

    public buildVolumesMapping(volumes: (string | DockerComposeMount)[] | undefined): string[] {
        const methodName = 'buildVolumesMapping';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the volumes mapping between host and container');

        if (!volumes) {
            return [];
        }

        return volumes.map(volume => {
            if (typeof (volume) === 'object') {
                if (volume.type !== DockerComposeMountType.Bind) {
                    this.logger.warn(DockerComposeParser.name, methodName, `The volume type '${volume.type}' is not supported; only bind mounts are supported`, CODES.NOT_SUPPORTED_BIND_VOLUME_MODE);
                    return null;
                }

                if (!volume.source) {
                    this.logger.warn(DockerComposeParser.name, methodName, `The source for volume '${volume.target}' is not defined`, CODES.SOURCE_VOLUME_NOT_FOUND);
                    return null;
                }

                const source = this.resolveBindMountSource(volume.source);
                return `${source}:${volume.target}:${volume.read_only ? 'ro' : 'rw'}`;
            } else {
                const sourceSeparatorIndex = volume.indexOf(':');
                if (sourceSeparatorIndex === -1) {
                    const error = new VeloError(CODES.VOLUME_CONFIGURATION_INFERRED, 'There is not container path or read/write permission defined for the volume. The volume will be mounted with the same path and read/write permissions');
                    this.logger.error(DockerComposeParser.name, methodName, error);
                    throw error;
                }


                const source = volume.slice(0, sourceSeparatorIndex);
                if (source.startsWith('.')) {
                    return `${this.resolveBindMountSource(source)}${volume.slice(sourceSeparatorIndex)}`;
                }

                return volume;
            }
        }).filter(volume => volume !== null);
    }

    public async dockerComposeToEnvironment(compose: DockerComposeFile): Promise<Environment> {
        const methodName = 'dockerComposeToEnvironment';
        this.logger.debug(DockerComposeParser.name, methodName, 'Creaiting environment');
        let services: Service[] = [];

        try {
            services = await Promise.all(Object.entries(compose.services).map(async ([serviceName, dockerComposeService]): Promise<Service> => {
                return {
                    name: serviceName,
                    image: dockerComposeService.image,
                    environment: await this.buildEnvironment(dockerComposeService.environment, dockerComposeService.env_file),
                    command: this.buildCommand(dockerComposeService.command),
                    portsMapping: this.buildPortsMapping(dockerComposeService.ports),
                    exposePorts: this.buildExposePorts(dockerComposeService.expose),
                    volumes: this.buildVolumesMapping(dockerComposeService.volumes)
                };
            }));
        }
        catch (e: unknown) {
            let error;
            if (e instanceof VeloError) {
                error = e;
                this.logger.error(DockerComposeParser.name, methodName, error);
            } else {
                error = new VeloError(CODES.DOCKER_COMPOSE_FILE_PARSE_ERROR, 'Couldn\'t parse Docker Compose file');
                this.logger.error(DockerComposeParser.name, methodName, error);
            }

            throw error;
        }

        if (services.length === 0 || !services[0].name) {
            const error = new VeloError(CODES.NO_SERVICE_DEFINED, 'There isn\'t any valid service after parsing the Docker Compose file');
            this.logger.error(DockerComposeParser.name, methodName, error);
            throw error;
        }

        return new DockerEnvironment(services, services[0].name);
    }

    public async parse(): Promise<Environment> {
        const methodName = 'parse';
        this.logger.info(DockerComposeParser.name, methodName, 'Building environment for test');

        const dockerComposeObject = await this.getDockerComposeFile(this.fullDockerComposeFilePath);

        return this.dockerComposeToEnvironment(dockerComposeObject);
    }
}
