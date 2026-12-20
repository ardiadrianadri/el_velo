import { isDeepStrictEqual } from 'node:util';
import { VTSParser } from '@el_velo/vts-parser';

import { expectedTestPlans } from './expected-test-plans.js';

async function main (): Promise<void> {
    const vtsFolder = 'vts-files';
    const parser = new VTSParser(vtsFolder);

    const testPlans = await parser.parse();
    
    if (!isDeepStrictEqual(testPlans, expectedTestPlans)) {
        console.error('Test plans do not match expected output.');
        process.exit(1);
    }

    console.log('Parsed test plans:', testPlans);

    console.log('All test plans match expected output.');
}


main().then(() => {
    console.log('Parsing completed successfully.');
}).catch((error) => {
    console.error('An error occurred during parsing:', error);
    process.exit(1);
});