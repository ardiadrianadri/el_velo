import type { Code } from '@el_velo/common';
import type { Schema } from '@cfworker/json-schema';

export const CODES: Record<string, Code> = {
    SUCCESS: {
        id: '0000',
        description: 'Operation completed successfully.',
    },
    INVALID_DOCKER_COMPOSE_FILE: {
        id: '6001',
        description: 'Invalid Docker Compose file.',
    },
    DOCKER_COMPOSE_FILE_NOT_FOUND: {
        id: '6002',
        description: 'Docker Compose file not found.',
    },
    DOCKER_COMPOSE_FILE_PARSE_ERROR: {
        id: '6003',
        description: 'Error parsing Docker Compose file.',
    },
    CANT_ACCESS_DOCKER_COMPOSE_FOLDER: {
        id: '6004',
        description: 'Cannot access Docker Compose folder.',
    },
    NO_SERVICE_DEFINED: {
        id: '6005',
        description: 'The parser couldn\'t define a valid service from the Docker compose file'
    },
    WRONG_MAPPING_PORTS_CONFIGURATION: {
        id: '6006',
        description: 'The parser couldn\'t define a valid mapping ports configuration from the Docker compose file'
    },
    COMPOSE_INTERPOLATION_ERROR: {
        id: '6007',
        description: 'A required Docker Compose interpolation variable is unavailable.'
    },
    EMPTY_ENVIRONMENT_VARIABLE: {
        id: '6008',
        description: 'A Docker Compose environment variable is empty.'
    },
    VOLUME_CONFIGURATION_INFERRED: {
        id: '6009',
        description: 'The parser inferred a volume configuration because the Docker compose file is not clear about it.'
    },
    ENV_FILE_NOT_FOUND: {
        id: '6010',
        description: 'The parser couldn\'t find the env_file specified in the Docker compose file.'
    },
    UNKNOWN_ERROR: {
        id: '6999',
        description: 'An unknown error occurred.',
    },
    ENV_VARIABLE_NOT_FOUND: {
        id: '6011',
        description: 'A required Docker Compose environment variable is not found.'
    },
    ENV_FILE_FORMAT_NOT_SUPPORTED: {
        id: '6012',
        description: 'The Docker Compose env_file format is not supported.'
    },
    NOT_SUPPORTED_BIND_VOLUME_MODE: {
        id: '6013',
        description: 'The Docker Compose bind volume mode is not supported.'
    },
    SOURCE_VOLUME_NOT_FOUND: {
        id: '6014',
        description: 'The Docker Compose source volume is not found.'
    }
};

const stringSchema: Schema = { type: 'string' };
const numberSchema: Schema = { type: 'number' };
const integerSchema: Schema = { type: 'integer' };
const booleanSchema: Schema = { type: 'boolean' };
const stringArraySchema: Schema = { type: 'array', items: stringSchema };
const stringOrNumberSchema: Schema = { anyOf: [stringSchema, numberSchema] };
const yamlScalarSchema: Schema = {
    anyOf: [stringSchema, numberSchema, booleanSchema, { type: 'null' }]
};
const yamlScalarMapSchema: Schema = {
    type: 'object',
    additionalProperties: yamlScalarSchema
};
const stringMapSchema: Schema = {
    type: 'object',
    additionalProperties: stringSchema
};
const labelsSchema: Schema = {
    anyOf: [stringArraySchema, stringMapSchema]
};
const ref = (definition: string): Schema => ({ $ref: `#/$defs/${definition}` });
const arrayOf = (items: Schema): Schema => ({ type: 'array', items });
const mapOf = (values: Schema): Schema => ({
    type: 'object',
    additionalProperties: values
});

/** Compose objects allow extension fields prefixed with `x-`. */
const composeObject = (
    properties: NonNullable<Schema['properties']>,
    required: string[] = []
): Schema => ({
    type: 'object',
    properties,
    ...(required.length > 0 ? { required } : {}),
    patternProperties: { '^x-': {} },
    additionalProperties: false
});

const serviceProperties: NonNullable<Schema['properties']> = {
    image: stringSchema,
    container_name: stringSchema,
    hostname: stringSchema,
    domainname: stringSchema,
    user: stringSchema,
    working_dir: stringSchema,
    entrypoint: {
        anyOf: [stringSchema, stringArraySchema, { type: 'null' }]
    },
    command: {
        anyOf: [stringSchema, stringArraySchema, { type: 'null' }]
    },
    init: booleanSchema,
    tty: booleanSchema,
    stdin_open: booleanSchema,
    attach: booleanSchema,
    privileged: booleanSchema,
    read_only: booleanSchema,
    restart: stringSchema,
    stop_signal: stringSchema,
    stop_grace_period: stringSchema,
    stop_timeout: integerSchema,
    scale: integerSchema,
    pull_policy: stringSchema,
    platform: stringSchema,
    profiles: stringArraySchema,

    environment: {
        anyOf: [yamlScalarMapSchema, stringArraySchema]
    },
    env_file: {
        anyOf: [
            stringSchema,
            ref('envFile'),
            arrayOf({ anyOf: [stringSchema, ref('envFile')] })
        ]
    },
    labels: labelsSchema,
    annotations: labelsSchema,

    ports: arrayOf({ anyOf: [stringSchema, numberSchema, ref('port')] }),
    expose: arrayOf({ anyOf: [stringSchema, numberSchema] }),
    volumes: arrayOf({ anyOf: [stringSchema, ref('mount')] }),
    volumes_from: stringArraySchema,
    tmpfs: { anyOf: [stringSchema, stringArraySchema] },
    configs: arrayOf({ anyOf: [stringSchema, ref('serviceConfig')] }),
    secrets: arrayOf({ anyOf: [stringSchema, ref('serviceSecret')] }),
    networks: {
        anyOf: [
            stringArraySchema,
            mapOf({ anyOf: [ref('serviceNetwork'), { type: 'null' }] })
        ]
    },
    network_mode: stringSchema,
    links: stringArraySchema,
    external_links: stringArraySchema,
    depends_on: {
        anyOf: [stringArraySchema, mapOf(ref('dependency'))]
    },
    extends: { anyOf: [stringSchema, ref('extends')] },

    healthcheck: ref('healthcheck'),
    logging: ref('logging'),
    deploy: ref('deploy'),
    develop: ref('develop'),
    models: {
        anyOf: [stringArraySchema, mapOf(ref('serviceModel'))]
    },
    provider: ref('provider'),
    post_start: arrayOf(ref('lifecycleHook')),
    pre_stop: arrayOf(ref('lifecycleHook')),

    cap_add: stringArraySchema,
    cap_drop: stringArraySchema,
    group_add: arrayOf({ anyOf: [stringSchema, numberSchema] }),
    blkio_config: ref('blkioConfig'),
    cgroup: stringSchema,
    cgroup_parent: stringSchema,
    cpu_count: numberSchema,
    cpu_percent: numberSchema,
    cpu_period: numberSchema,
    cpu_quota: numberSchema,
    cpu_rt_period: stringOrNumberSchema,
    cpu_rt_runtime: stringOrNumberSchema,
    cpu_shares: numberSchema,
    cpus: stringOrNumberSchema,
    cpuset: stringSchema,
    mem_limit: stringOrNumberSchema,
    mem_reservation: stringOrNumberSchema,
    mem_swappiness: numberSchema,
    memswap_limit: stringOrNumberSchema,
    oom_kill_disable: booleanSchema,
    oom_score_adj: integerSchema,
    pids_limit: stringOrNumberSchema,
    shm_size: stringOrNumberSchema,
    storage_opt: {
        type: 'object',
        additionalProperties: { anyOf: [stringSchema, numberSchema] }
    },
    ulimits: mapOf({ anyOf: [numberSchema, ref('ulimit')] }),

    devices: arrayOf({ anyOf: [stringSchema, ref('device')] }),
    device_cgroup_rules: stringArraySchema,
    gpus: {
        anyOf: [
            stringSchema,
            numberSchema,
            arrayOf({ anyOf: [stringSchema, ref('gpu')] })
        ]
    },
    ipc: stringSchema,
    pid: stringSchema,
    uts: stringSchema,
    runtime: stringSchema,
    isolation: stringSchema,
    userns_mode: stringSchema,
    security_opt: stringArraySchema,
    sysctls: { anyOf: [yamlScalarMapSchema, stringArraySchema] },
    extra_hosts: { anyOf: [stringMapSchema, stringArraySchema] },
    dns: { anyOf: [stringSchema, stringArraySchema] },
    dns_opt: stringArraySchema,
    dns_search: { anyOf: [stringSchema, stringArraySchema] },
    mac_address: stringSchema,
    use_api_socket: booleanSchema,
    credential_spec: stringMapSchema
};

const serviceSchema = composeObject(serviceProperties, ['image']);
const jobSchema = composeObject({
    ...serviceProperties,
    triggers: ref('jobTriggers')
}, ['image']);

const dockerComposeDefinitions: Record<string, Schema> = {
    service: serviceSchema,
    job: jobSchema,
    envFile: composeObject({
        path: stringSchema,
        required: booleanSchema,
        format: stringSchema
    }, ['path']),
    port: composeObject({
        target: integerSchema,
        published: stringOrNumberSchema,
        host_ip: stringSchema,
        protocol: stringSchema,
        app_protocol: stringSchema,
        mode: stringSchema,
        name: stringSchema
    }, ['target']),
    mount: composeObject({
        type: stringSchema,
        source: stringSchema,
        target: stringSchema,
        read_only: booleanSchema,
        consistency: stringSchema,
        bind: ref('bindOptions'),
        volume: ref('volumeMountOptions'),
        tmpfs: ref('tmpfsOptions'),
        image: ref('imageMountOptions')
    }, ['target']),
    bindOptions: composeObject({
        propagation: stringSchema,
        create_host_path: booleanSchema,
        selinux: stringSchema,
        recursive: stringSchema
    }),
    volumeMountOptions: composeObject({
        nocopy: booleanSchema,
        subpath: stringSchema
    }),
    tmpfsOptions: composeObject({
        size: stringOrNumberSchema,
        mode: stringOrNumberSchema
    }),
    imageMountOptions: composeObject({ subpath: stringSchema }),
    healthcheck: composeObject({
        test: { anyOf: [stringSchema, stringArraySchema] },
        interval: stringSchema,
        timeout: stringSchema,
        start_period: stringSchema,
        start_interval: stringSchema,
        retries: integerSchema,
        disable: booleanSchema
    }),
    logging: composeObject({
        driver: stringSchema,
        options: stringMapSchema
    }),
    dependency: composeObject({
        condition: stringSchema,
        restart: booleanSchema,
        required: booleanSchema
    }),
    extends: composeObject({
        service: stringSchema,
        file: stringSchema
    }, ['service']),
    serviceNetwork: composeObject({
        aliases: stringArraySchema,
        ipv4_address: stringSchema,
        ipv6_address: stringSchema,
        link_local_ips: stringArraySchema,
        interface_name: stringSchema,
        mac_address: stringSchema,
        priority: integerSchema,
        gw_priority: integerSchema,
        driver_opts: stringMapSchema
    }),
    serviceConfig: composeObject({
        source: stringSchema,
        target: stringSchema,
        uid: stringSchema,
        gid: stringSchema,
        mode: integerSchema
    }, ['source']),
    serviceSecret: composeObject({
        source: stringSchema,
        target: stringSchema,
        uid: stringSchema,
        gid: stringSchema,
        mode: integerSchema
    }, ['source']),
    deploy: composeObject({
        mode: stringSchema,
        replicas: integerSchema,
        endpoint_mode: stringSchema,
        labels: labelsSchema,
        placement: ref('placement'),
        resources: ref('resources'),
        restart_policy: ref('restartPolicy'),
        rollback_config: ref('updateConfig'),
        update_config: ref('updateConfig')
    }),
    placement: composeObject({
        constraints: stringArraySchema,
        preferences: arrayOf({
            type: 'object',
            minProperties: 1,
            additionalProperties: stringSchema
        }),
        max_replicas_per_node: integerSchema
    }),
    resources: composeObject({
        limits: ref('resourceValues'),
        reservations: ref('resourceValues')
    }),
    resourceValues: composeObject({
        cpus: stringOrNumberSchema,
        memory: stringOrNumberSchema,
        pids: integerSchema,
        devices: arrayOf({
            type: 'object',
            additionalProperties: true
        })
    }),
    restartPolicy: composeObject({
        condition: stringSchema,
        delay: stringSchema,
        max_attempts: integerSchema,
        window: stringSchema
    }),
    updateConfig: composeObject({
        parallelism: integerSchema,
        delay: stringSchema,
        failure_action: stringSchema,
        monitor: stringSchema,
        max_failure_ratio: numberSchema,
        order: stringSchema
    }),
    develop: composeObject({ watch: arrayOf(ref('watchRule')) }),
    watchRule: composeObject({
        path: stringSchema,
        action: stringSchema,
        target: stringSchema,
        ignore: stringArraySchema,
        initial_sync: booleanSchema,
        exec: ref('watchExec')
    }, ['path', 'action']),
    watchExec: composeObject({
        command: { anyOf: [stringSchema, stringArraySchema] },
        user: stringSchema,
        working_dir: stringSchema,
        environment: yamlScalarMapSchema
    }, ['command']),
    model: composeObject({
        model: stringSchema,
        context_size: integerSchema,
        runtime_flags: stringArraySchema
    }, ['model']),
    serviceModel: composeObject({
        endpoint_var: stringSchema,
        model_var: stringSchema
    }),
    provider: composeObject({
        type: stringSchema,
        options: {
            type: 'object',
            additionalProperties: true
        }
    }, ['type']),
    lifecycleHook: composeObject({
        command: { anyOf: [stringSchema, stringArraySchema] },
        user: stringSchema,
        privileged: booleanSchema,
        working_dir: stringSchema,
        environment: yamlScalarMapSchema
    }, ['command']),
    ulimit: composeObject({
        soft: integerSchema,
        hard: integerSchema
    }),
    device: composeObject({
        source: stringSchema,
        target: stringSchema,
        permissions: stringSchema
    }, ['source']),
    gpu: composeObject({
        count: { anyOf: [integerSchema, { const: 'all' }] },
        device_ids: stringArraySchema,
        driver: stringSchema,
        capabilities: arrayOf(stringArraySchema),
        options: stringMapSchema
    }),
    network: composeObject({
        name: stringSchema,
        driver: stringSchema,
        driver_opts: stringMapSchema,
        attachable: booleanSchema,
        enable_ipv4: booleanSchema,
        enable_ipv6: booleanSchema,
        external: { anyOf: [booleanSchema, composeObject({ name: stringSchema })] },
        internal: booleanSchema,
        ipam: ref('ipam'),
        labels: labelsSchema
    }),
    ipam: composeObject({
        driver: stringSchema,
        config: arrayOf(ref('ipamConfig')),
        options: stringMapSchema
    }),
    ipamConfig: composeObject({
        subnet: stringSchema,
        ip_range: stringSchema,
        gateway: stringSchema,
        aux_addresses: stringMapSchema
    }),
    volume: composeObject({
        name: stringSchema,
        driver: stringSchema,
        driver_opts: stringMapSchema,
        external: { anyOf: [booleanSchema, composeObject({ name: stringSchema })] },
        labels: labelsSchema
    }),
    config: composeObject({
        name: stringSchema,
        file: stringSchema,
        environment: stringSchema,
        content: stringSchema,
        external: { anyOf: [booleanSchema, composeObject({ name: stringSchema })] },
        labels: labelsSchema,
        driver: stringSchema,
        driver_opts: stringMapSchema,
        template_driver: stringSchema
    }),
    secret: composeObject({
        name: stringSchema,
        file: stringSchema,
        environment: stringSchema,
        content: stringSchema,
        external: { anyOf: [booleanSchema, composeObject({ name: stringSchema })] },
        labels: labelsSchema,
        driver: stringSchema,
        driver_opts: stringMapSchema,
        template_driver: stringSchema
    }),
    include: composeObject({
        path: { anyOf: [stringSchema, stringArraySchema] },
        project_directory: stringSchema,
        env_file: { anyOf: [stringSchema, stringArraySchema] }
    }, ['path']),
    jobTriggers: composeObject({
        manual: booleanSchema,
        schedule: arrayOf({ anyOf: [stringSchema, ref('schedule')] })
    }),
    schedule: composeObject({
        cron: stringSchema,
        timezone: stringSchema,
        concurrency: stringSchema,
        missed_fires: stringSchema
    }, ['cron'])
};

/** Validates the parsed object representation of a Docker Compose file. */
export const dockerComposeSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'dockerComposeSchema',
    title: 'Docker Compose file',
    description: 'Schema for a parsed Docker Compose document.',
    ...composeObject({
        version: stringSchema,
        name: stringSchema,
        services: mapOf(ref('service')),
        jobs: mapOf(ref('job')),
        networks: mapOf(ref('network')),
        volumes: mapOf(ref('volume')),
        configs: mapOf(ref('config')),
        secrets: mapOf(ref('secret')),
        models: mapOf(ref('model')),
        include: {
            anyOf: [
                stringSchema,
                ref('include'),
                arrayOf({ anyOf: [stringSchema, ref('include')] })
            ]
        }
    }, ['services']),
    $defs: dockerComposeDefinitions
};

export const dockerComposeFileSchema = dockerComposeSchema;

const componentSchema = (definition: string, title: string): Schema => ({
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `dockerCompose${title}Schema`,
    title,
    $ref: `#/$defs/${definition}`,
    $defs: dockerComposeDefinitions
});

export const dockerComposeServiceSchema = componentSchema('service', 'Service');
export const dockerComposeJobSchema = componentSchema('job', 'Job');

