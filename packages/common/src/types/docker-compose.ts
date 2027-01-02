/** Values that can appear in the YAML document before Compose interpolation. */
export type ComposeYamlScalar = string | number | boolean | null;

export type ComposeYamlValue =
    | ComposeYamlScalar
    | ComposeYamlValue[]
    | { [key: string]: ComposeYamlValue };

/** Compose permits arbitrary YAML values on extension fields whose names start with `x-`. */
export type ComposeExtensions = Record<`x-${string}`, ComposeYamlValue>;

export interface DockerComposeFileDefinition {
    /** Obsolete and informational in the current Compose Specification. */
    version?: string;
    /** Compose project name. */
    name?: string;
    services: Record<string, DockerComposeService>;
    /** Jobs are present in recent revisions of the Compose Specification. */
    jobs?: Record<string, DockerComposeJob>;
    networks?: Record<string, DockerComposeNetwork>;
    volumes?: Record<string, DockerComposeVolume>;
    configs?: Record<string, DockerComposeConfig>;
    secrets?: Record<string, DockerComposeSecret>;
    models?: Record<string, DockerComposeModel>;
    include?: string | DockerComposeInclude | (string | DockerComposeInclude)[];
}

/** Parsed Docker Compose YAML document. */
export type DockerComposeFile = DockerComposeFileDefinition & ComposeExtensions;

export type DockerComposeSpecification = DockerComposeFile;

export interface DockerComposeIncludeDefinition {
    path: string | string[];
    project_directory?: string;
    env_file?: string | string[];
}

export type DockerComposeInclude = DockerComposeIncludeDefinition & ComposeExtensions;

export enum PullPolicy {
    Always = 'always',
    Never = 'never',
    Missing = 'missing',
    Build = 'build'
}

export enum cgroupMode {
    Host = 'host',
    Private = 'private'
}

export interface DockerComposeServiceDefinition {
    image: string;
    container_name?: string;
    hostname?: string;
    domainname?: string;
    user?: string;
    working_dir?: string;
    entrypoint?: string | string[] | null;
    command?: string | string[] | null;
    init?: boolean;
    tty?: boolean;
    stdin_open?: boolean;
    attach?: boolean;
    privileged?: boolean;
    read_only?: boolean;
    restart?: string;
    stop_signal?: string;
    stop_grace_period?: string;
    stop_timeout?: number;
    scale?: number;
    pull_policy?: PullPolicy | string;
    platform?: string;
    profiles?: string[];

    environment?: Record<string, ComposeYamlScalar> | string[];
    env_file?: string | DockerComposeEnvFile | (string | DockerComposeEnvFile)[];
    labels?: Record<string, string> | string[];
    annotations?: Record<string, string> | string[];

    ports?: (string | number | DockerComposePort)[];
    expose?: (string | number)[];
    volumes?: (string | DockerComposeMount)[];
    volumes_from?: string[];
    tmpfs?: string | string[];
    configs?: (string | DockerComposeServiceConfig)[];
    secrets?: (string | DockerComposeServiceSecret)[];
    networks?: string[] | Record<string, DockerComposeServiceNetwork | null>;
    network_mode?: string;
    links?: string[];
    external_links?: string[];
    depends_on?: string[] | Record<string, DockerComposeDependency>;
    extends?: string | DockerComposeExtends;

    healthcheck?: DockerComposeHealthcheck;
    logging?: DockerComposeLogging;
    deploy?: DockerComposeDeploy;
    develop?: DockerComposeDevelop;
    models?: string[] | Record<string, DockerComposeServiceModel>;
    provider?: DockerComposeProvider;
    post_start?: DockerComposeLifecycleHook[];
    pre_stop?: DockerComposeLifecycleHook[];

    cap_add?: string[];
    cap_drop?: string[];
    group_add?: (string | number)[];
    blkio_config?: DockerComposeBlkioConfig;
    cgroup?: cgroupMode | string;
    cgroup_parent?: string;
    cpu_count?: number;
    cpu_percent?: number;
    cpu_period?: number;
    cpu_quota?: number;
    cpu_rt_period?: number | string;
    cpu_rt_runtime?: number | string;
    cpu_shares?: number;
    cpus?: number | string;
    cpuset?: string;
    mem_limit?: number | string;
    mem_reservation?: number | string;
    mem_swappiness?: number;
    memswap_limit?: number | string;
    oom_kill_disable?: boolean;
    oom_score_adj?: number;
    pids_limit?: number | string;
    shm_size?: number | string;
    storage_opt?: Record<string, string | number>;
    ulimits?: Record<string, number | DockerComposeUlimit>;

    devices?: (string | DockerComposeDevice)[];
    device_cgroup_rules?: string[];
    gpus?: string | number | (string | DockerComposeGpu)[];
    ipc?: string;
    pid?: string;
    uts?: string;
    runtime?: string;
    isolation?: string;
    userns_mode?: string;
    security_opt?: string[];
    sysctls?: Record<string, ComposeYamlScalar> | string[];
    extra_hosts?: Record<string, string> | string[];
    dns?: string | string[];
    dns_opt?: string[];
    dns_search?: string | string[];
    mac_address?: string;
    use_api_socket?: boolean;
    credential_spec?: Record<string, string>;
}

export type DockerComposeService = DockerComposeServiceDefinition & ComposeExtensions;

export interface DockerComposeJobDefinition extends DockerComposeServiceDefinition {
    triggers?: DockerComposeJobTriggers;
}

export type DockerComposeJob = DockerComposeJobDefinition & ComposeExtensions;

export enum DockerComposeEnvFormat {
    Raw = 'raw'
}

export interface DockerComposeEnvFile {
    path: string;
    required?: boolean;
    format?: DockerComposeEnvFormat | string;
}

export enum NetWorkProtocol {
    TCP = 'tcp',
    UDP = 'udp',
    SCTP = 'sctp'
}

export enum DockerComposePortMode {
    Host = 'host',
    Ingress = 'ingress'
}

export interface DockerComposePortDefinition {
    target: number;
    published?: string | number;
    host_ip?: string;
    protocol?: NetWorkProtocol | string;
    app_protocol?: string;
    mode?: DockerComposePortMode | string;
    name?: string;
}

export type DockerComposePort = DockerComposePortDefinition & ComposeExtensions;

export enum DockerComposeMountType {
    Bind = 'bind',
    Volume = 'volume',
    Tmpfs = 'tmpfs',
    Image = 'image',
    Npipe = 'npipe',
    Cluster = 'cluster'
}

export interface DockerComposeMountDefinition {
    type?: DockerComposeMountType | string;
    source?: string;
    target: string;
    read_only?: boolean;
    consistency?: string;
    bind?: DockerComposeBindOptions;
    volume?: DockerComposeVolumeMountOptions;
    tmpfs?: DockerComposeTmpfsOptions;
    image?: DockerComposeImageMountOptions;
}

export type DockerComposeMount = DockerComposeMountDefinition & ComposeExtensions;

export enum DcokerComposeSelinuxMode {
    Z = 'Z',
    z = 'z'
}

export enum DockerComposeBindRecursionMode {
    Enabled = 'enabled',
    Disabled = 'disabled',
    Writable = 'writable'
}

export interface DockerComposeBindOptions {
    propagation?: string;
    create_host_path?: boolean;
    selinux?: DcokerComposeSelinuxMode | string;
    recursive?: DockerComposeBindRecursionMode | string;
}

export interface DockerComposeVolumeMountOptions {
    nocopy?: boolean;
    subpath?: string;
}

export interface DockerComposeTmpfsOptions {
    size?: number | string;
    mode?: number | string;
}

export interface DockerComposeImageMountOptions {
    subpath?: string;
}

export interface DockerComposeHealthcheck {
    test?: string | string[];
    interval?: string;
    timeout?: string;
    start_period?: string;
    start_interval?: string;
    retries?: number;
    disable?: boolean;
}

export interface DockerComposeLogging {
    driver?: string;
    options?: Record<string, string>;
}

export enum DockerComposeDependencyConditionMode {
    ServiceStarted = 'service_started',
    ServiceHealthy = 'service_healthy',
    ServiceCompletedSuccessfully = 'service_completed_successfully'
}

export interface DockerComposeDependency {
    condition?: DockerComposeDependencyConditionMode | string;
    restart?: boolean;
    required?: boolean;
}

export interface DockerComposeExtends {
    service: string;
    file?: string;
}

export interface DockerComposeServiceNetwork {
    aliases?: string[];
    ipv4_address?: string;
    ipv6_address?: string;
    link_local_ips?: string[];
    interface_name?: string;
    mac_address?: string;
    priority?: number;
    gw_priority?: number;
    driver_opts?: Record<string, string>;
}

export interface DockerComposeServiceConfig {
    source: string;
    target?: string;
    uid?: string;
    gid?: string;
    mode?: number;
}

export type DockerComposeServiceSecret = DockerComposeServiceConfig;

export interface DockerComposeDeploy {
    mode?: string;
    replicas?: number;
    endpoint_mode?: string;
    labels?: Record<string, string> | string[];
    placement?: DockerComposePlacement;
    resources?: DockerComposeResources;
    restart_policy?: DockerComposeRestartPolicy;
    rollback_config?: DockerComposeUpdateConfig;
    update_config?: DockerComposeUpdateConfig;
}

export interface DockerComposePlacement {
    constraints?: string[];
    preferences?: Record<string, string>[];
    max_replicas_per_node?: number;
}

export interface DockerComposeResources {
    limits?: DockerComposeResourceValues;
    reservations?: DockerComposeResourceValues;
}

export interface DockerComposeResourceValues {
    cpus?: number | string;
    memory?: number | string;
    pids?: number;
    devices?: Record<string, ComposeYamlValue>[];
}

export enum DockerComposeRestartPolicyCondition {
    None = 'none',
    OnFailure = 'on-failure',
    Any = 'any'
}

export interface DockerComposeRestartPolicy {
    condition?: DockerComposeRestartPolicyCondition | string;
    delay?: string;
    max_attempts?: number;
    window?: string;
}

export interface DockerComposeUpdateConfig {
    parallelism?: number;
    delay?: string;
    failure_action?: string;
    monitor?: string;
    max_failure_ratio?: number;
    order?: string;
}

export interface DockerComposeDevelop {
    watch?: DockerComposeWatchRule[];
}

export enum DockerComposeWatchAction {
    Sync = 'sync',
    SyncRestart = 'sync+restart',
    SyncExec = 'sync+exec',
    Rebuild = 'rebuild'
}

export interface DockerComposeWatchRule {
    path: string;
    action: DockerComposeWatchAction | string;
    target?: string;
    ignore?: string[];
    initial_sync?: boolean;
    exec?: DockerComposeWatchExec;
}

export interface DockerComposeWatchExec {
    command: string | string[];
    user?: string;
    working_dir?: string;
    environment?: Record<string, ComposeYamlScalar>;
}

export interface DockerComposeModel {
    model: string;
    context_size?: number;
    runtime_flags?: string[];
}

export interface DockerComposeServiceModel {
    endpoint_var?: string;
    model_var?: string;
}

export interface DockerComposeProvider {
    type: string;
    options?: Record<string, ComposeYamlValue>;
}

export interface DockerComposeLifecycleHook {
    command: string | string[];
    user?: string;
    privileged?: boolean;
    working_dir?: string;
    environment?: Record<string, ComposeYamlScalar>;
}

export interface DockerComposeUlimit {
    soft?: number;
    hard?: number;
}

export interface DockerComposeGpu {
    count?: number | 'all';
    device_ids?: string[];
    driver?: string;
    capabilities?: string[][];
    options?: Record<string, string>;
}

export interface DockerComposeDevice {
    source: string;
    target?: string;
    permissions?: string;
}

export interface DockerComposeBlkioConfig {
    weight?: number;
    weight_device?: { path: string; weight: number }[];
    device_read_bps?: { path: string; rate: number | string }[];
    device_write_bps?: { path: string; rate: number | string }[];
    device_read_iops?: { path: string; rate: number }[];
    device_write_iops?: { path: string; rate: number }[];
}

export interface DockerComposeNetworkDefinition {
    name?: string;
    driver?: string;
    driver_opts?: Record<string, string>;
    attachable?: boolean;
    enable_ipv4?: boolean;
    enable_ipv6?: boolean;
    external?: boolean | { name?: string };
    internal?: boolean;
    ipam?: DockerComposeIpam;
    labels?: Record<string, string> | string[];
}

export type DockerComposeNetwork = DockerComposeNetworkDefinition & ComposeExtensions;

export interface DockerComposeIpam {
    driver?: string;
    config?: DockerComposeIpamConfig[];
    options?: Record<string, string>;
}

export interface DockerComposeIpamConfig {
    subnet?: string;
    ip_range?: string;
    gateway?: string;
    aux_addresses?: Record<string, string>;
}

export interface DockerComposeVolumeDefinition {
    name?: string;
    driver?: string;
    driver_opts?: Record<string, string>;
    external?: boolean | { name?: string };
    labels?: Record<string, string> | string[];
}

export type DockerComposeVolume = DockerComposeVolumeDefinition & ComposeExtensions;

export interface DockerComposeConfigDefinition {
    name?: string;
    file?: string;
    environment?: string;
    content?: string;
    external?: boolean | { name?: string };
    labels?: Record<string, string> | string[];
    driver?: string;
    driver_opts?: Record<string, string>;
    template_driver?: string;
}

export type DockerComposeConfig = DockerComposeConfigDefinition & ComposeExtensions;

export type DockerComposeSecretDefinition = DockerComposeConfigDefinition;

export type DockerComposeSecret = DockerComposeSecretDefinition & ComposeExtensions;

export interface DockerComposeJobTriggers {
    manual?: boolean;
    schedule?: (string | DockerComposeSchedule)[];
}

export enum DockerComposeScheduleConcurrency {
    Forbid = 'forbid',
    Queue = 'queue'
}

export enum DockerComposeScheduleMissedFires {
    One = 'one',
    Skip = 'skip'
}

export interface DockerComposeSchedule {
    cron: string;
    timezone?: string;
    concurrency?: DockerComposeScheduleConcurrency | string;
    missed_fires?: DockerComposeScheduleMissedFires | string;
}
