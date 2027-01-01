import {
    DockerComposeMountType,
    Logger,
    PathValidation,
    VeloError,
    parseCommandWords
} from '@el_velo/common';

import { DockerEnvironment } from '@el_velo/docker-orchestator';

import type {
    ComposeYamlScalar,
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

    constructor (dockerComposeFilePath: string, private logger: Logger = new Logger()) {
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

    private async getInterpolationEnvironment(composeFilePath: string): Promise<ComposeInterpolationEnvironment> {
        let envFileValues: Record<string, string> = {};

        try {
            const envFileContent = await readFile(join(dirname(composeFilePath), '.env'), 'utf-8');
            envFileValues = parseDotEnv(envFileContent);
        } catch (error: unknown) {
            if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
                throw error;
            }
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
        } catch (e:  unknown) {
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
            dockerCompose = load(fileContent, {filename: path }) as DockerComposeFile;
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
            const interpolationEnvironment = await this.getInterpolationEnvironment(path);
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

    public buildEnvironment( environment: Record<string, ComposeYamlScalar> | string[] | undefined): Record<string, ComposeYamlScalar> {
        const methodName = 'buildEnvironment';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the environment variables');
        if (!environment) {
            return {};
        }

        return Array.isArray(environment)
            ? environment.reduce((acc, value) => {
                let key;
                let val;

                const separatorIndex = value.indexOf('=');
                if (separatorIndex !== -1) {
                    key = value.slice(0, separatorIndex);
                    val = value.slice(separatorIndex + 1);
                } else {
                    key = value;
                    val = process.env[value] ?? '';
                }

                if (!val) {
                    this.logger.warn(DockerComposeParser.name, methodName, `The environment variable ${key} is empty`, CODES.EMPTY_ENVIRONMENT_VARIABLE);
                }

                return {
                    ...acc,
                    [key]: val
                };
            }, {})
            : environment;
    }

    public buildCommand (command: string | string[] | null | undefined): string[] {
        const methodName = 'buildCommand';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the command to run on the container');
        if (!command) {
            return [];
        }

        return Array.isArray(command)
            ? command
            : parseCommandWords(command);
    }

    public buildPortsMapping (ports: (string | number | DockerComposePort)[] | undefined): string[] {
        const mehtodName = 'buildPortsMapping';
        this.logger.debug(DockerComposeParser.name, mehtodName, 'Building the ports mapping for the container');
        if (!ports) {
            return [];
        }


        return ports.map(port => {
            if (typeof(port)==='object') {
                if (!port.published) {
                    const error = new VeloError(CODES.WRONG_MAPPING_PORTS_CONFIGURATION, `The port mapping configuration is invalid. There is no published port defined for: ${JSON.stringify(port)}`);
                    this.logger.error(DockerComposeParser.name, mehtodName, error);
                    throw error;
                }

                return `${port.published}:${port.target}`;
            } else if (typeof(port) === 'string' && port.includes(':')) {
                return port;
            } else {
                const error = new VeloError(CODES.WRONG_MAPPING_PORTS_CONFIGURATION, `The port mapping configuration is invalid. There is no published port defined for: ${JSON.stringify(port)}`);
                this.logger.error(DockerComposeParser.name, mehtodName, error);
                throw error;
            }
        });
    }

    public buildExposePorts(ports: (string | number)[] | undefined): string[] {
        const methodName='buildExposePorts';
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

    public buildVolumesMapping (volumes:  (string | DockerComposeMount)[] | undefined): string[] {
        const methodName = 'buildVolumesMapping';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the volumes mapping between host and container');

        if (!volumes) {
            return [];
        }

        return volumes.map(volume => {
            if (typeof(volume) === 'object') {
                if (volume.type !== DockerComposeMountType.Bind) {
                    return null;
                }

                const source = this.resolveBindMountSource(volume.source ?? volume.target);
                return `${source}:${volume.target}:${volume.read_only ? 'ro' : 'rw'}`;
            } else {
                const sourceSeparatorIndex = volume.indexOf(':');
                if (sourceSeparatorIndex !== -1) {
                    const source = volume.slice(0, sourceSeparatorIndex);
                    if (source.startsWith('.')) {
                        return `${this.resolveBindMountSource(source)}${volume.slice(sourceSeparatorIndex)}`;
                    }

                    return volume;
                }

                const source = this.resolveBindMountSource(volume);
                const error = new VeloError(CODES.VOLUME_CONFIGURATION_INFERRED, 'There is not container path or read/write permission defined for the volume. The volume will be mounted with the same path and read/write permissions');
                this.logger.warn(DockerComposeParser.name, methodName, error.message, error.code);
                return `${source}:${source}:rw`;
            }
        }).filter(volume => volume !== null);
    }

    public dockerComposeToEnvironment(compose: DockerComposeFile): Environment {
        const methodName = 'dockerComposeToEnvironment';
        this.logger.debug(DockerComposeParser.name, methodName, 'Creaiting environment');

        const services: Service[] = Object.entries(compose.services).map(([serviceName, dockerComposeService]): Service => {
            return {
                name: serviceName,
                image: dockerComposeService.image,
                environment: this.buildEnvironment(dockerComposeService.environment),
                command: this.buildCommand(dockerComposeService.command),
                portsMapping: this.buildPortsMapping(dockerComposeService.ports),
                exposePorts: this.buildExposePorts(dockerComposeService.expose),
                volumes: this.buildVolumesMapping(dockerComposeService.volumes)
            };
        });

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
