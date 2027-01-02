export function parseRawEnvFile(content: string): Record<string, string> {
    const environment: Record<string, string> = {};

    for (const line of content.split(/\r?\n/)) {
        const trimmedLine = line.trim();
        if (trimmedLine.length === 0 || trimmedLine.startsWith('#')) {
            continue;
        }

        const separatorIndex = line.indexOf('=');
        const key = (separatorIndex === -1 ? line : line.slice(0, separatorIndex)).trim();
        if (key.length === 0) {
            continue;
        }

        environment[key] = separatorIndex === -1 ? '' : line.slice(separatorIndex + 1);
    }

    return environment;
}