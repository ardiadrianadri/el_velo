import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import type { Logger } from '@el_velo/common';
import { PathValidation } from '@el_velo/common';
import { vi } from 'vitest';

vi.mock('@el_velo/docker-orchestator', () => ({
    DockerEnvironment: class {
        public readonly services: unknown[];
        public readonly entrypoint: string;

        constructor(services: unknown[], entrypoint: string) {
            this.services = services;
            this.entrypoint = entrypoint;
        }
    }
}));

const temporaryDirectories: string[] = [];

export function makeLogger(): {
    debug: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warn: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
} {
    return {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    };
}

export async function createTempDir(): Promise<string> {
    const directory = await mkdtemp(join(tmpdir(), 'docker-compose-parser-'));
    temporaryDirectories.push(directory);
    return directory;
}

export async function writeComposeFile(directory: string, content: object | string): Promise<string> {
    const filePath = join(directory, 'compose.yaml');
    const fileContent = typeof content === 'string' ? content : JSON.stringify(content);

    await writeFile(filePath, fileContent, 'utf-8');
    return filePath;
}

export async function writeEnvFile(directory: string, content: string): Promise<void> {
    await writeFile(join(directory, '.env'), content, 'utf-8');
}

export function parserPath(filePath: string): string {
    return relative(process.cwd(), filePath);
}

export function rejectPathValidation(): void {
    vi.spyOn(PathValidation.prototype, 'validate').mockRejectedValueOnce(new Error('path access failed'));
}

export function asLogger(logger: ReturnType<typeof makeLogger>): Logger {
    return logger as unknown as Logger;
}

export async function cleanupTempDirs(): Promise<void> {
    await Promise.all(temporaryDirectories.splice(0).map(directory => rm(directory, { recursive: true, force: true })));
}
