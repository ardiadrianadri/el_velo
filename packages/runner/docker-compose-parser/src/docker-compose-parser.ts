import {
    Logger,
    PathValidation,
    VeloError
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

import { join } from 'node:path';
import { readFile } from 'fs/promises';
import { load } from 'js-yaml';
import { Validator } from '@cfworker/json-schema';

import {
    CODES,
    dockerComposeSchema
} from './config.js';

export class DockerComposeParser {

    private fullDockerComposeFilePath = '';

    constructor (dockerComposeFilePath: string, private logger: Logger = new Logger()) {
        const methodName = 'constructor';
        this.logger.info(DockerComposeParser.name, methodName, `dockerComposeFilePath: ${dockerComposeFilePath}`);
        this.fullDockerComposeFilePath = join(process.cwd(), dockerComposeFilePath);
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

    public async getDockerComposeFile(path: string): Promise<DockerComposeFile> {
        const methodName = 'getDockerComposeFile';
        this.logger.debug(DockerComposeParser.name, methodName, 'Starting docker compese file parsing');

        const isValidPath = await this.validateDockerComposeFile(path);

        if (!isValidPath) {
            const error = new VeloError(CODES.DOCKER_COMPOSE_FILE_NOT_FOUND, 'Not accesible or invalid yaml file');
            this.logger.error(DockerComposeParser.name, methodName, error);
            throw error;
        }

        const fileContent = await readFile(path, 'utf-8');
        const dockerCompose: DockerComposeFile = load(fileContent, {filename: path }) as DockerComposeFile;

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
                return {
                    ...acc,
                    [value]: null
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
            : command.split(' ');
    }

    public buildPortsMapping (ports: (string | number | DockerComposePort)[] | undefined): string[] {
        const mehtodName = 'buildPortsMapping';
        this.logger.debug(DockerComposeParser.name, mehtodName, 'Building the ports mapping for the container');
        if (!ports) {
            return [];
        }


        return ports.map(port => {
            return typeof(port) === 'object'
                ? `${port.target}:${port.published ?? port.target}`
                : typeof(port) === 'string' && port.includes(':')
                    ? port
                    : `${port}:${port}`;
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

    public buildVolumesMapping (volumes:  (string | DockerComposeMount)[] | undefined): string[] {
        const methodName = 'buildVolumesMapping';
        this.logger.debug(DockerComposeParser.name, methodName, 'Building the volumes mapping between host and container');

        if (!volumes) {
            return [];
        }

        return volumes.map(volume => {
            return typeof(volume) === 'object'
                ? `${volume.target}:${volume.source ?? volume.target}`
                : volume.includes(':')
                    ? volume
                    : `${volume}:${volume}`;
        });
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

        return new DockerEnvironment(services, services[0].name);
    }

    public async parse(): Promise<Environment> {
        const methodName = 'parse';
        this.logger.info(DockerComposeParser.name, methodName, 'Building environment for test');

        const dockerComposeObject = await this.getDockerComposeFile(this.fullDockerComposeFilePath);

        return this.dockerComposeToEnvironment(dockerComposeObject);
    }
}
