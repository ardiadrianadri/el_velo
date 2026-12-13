import { defineConfig, mergeConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import baseConfig from '../../../vitest.base.ts';

export default mergeConfig(
    baseConfig,
    defineConfig({
        resolve: {
            alias: {
                '@el_velo/common': fileURLToPath(new URL('../../common/src/index.ts', import.meta.url))
            }
        },
        test: {
            setupFiles: [
                './test/setup.ts'
            ]
        }
    })
);
