import {
    afterEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

describe('timeoutDuration', () => {
    const originalTimeout = process.env.ENVIRONMENT_TIMEOUT;

    afterEach(() => {
        if (originalTimeout === undefined) {
            delete process.env.ENVIRONMENT_TIMEOUT;
        } else {
            process.env.ENVIRONMENT_TIMEOUT = originalTimeout;
        }

        vi.resetModules();
    });

    it('uses the default timeout when the environment variable is unset', async () => {
        delete process.env.ENVIRONMENT_TIMEOUT;
        vi.resetModules();

        const { timeoutDuration } = await import('../../src/types/globalConfig.js');

        expect(timeoutDuration).toBe(360000);
    });

    it('uses the timeout from the environment variable when it is set', async () => {
        process.env.ENVIRONMENT_TIMEOUT = '1200';
        vi.resetModules();

        const { timeoutDuration } = await import('../../src/types/globalConfig.js');

        expect(timeoutDuration).toBe(1200);
    });
});
