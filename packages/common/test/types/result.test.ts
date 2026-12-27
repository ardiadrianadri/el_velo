import { describe, expect, it } from 'vitest';

import { Result } from '../../src/types/result.js';

describe('Result', () => {
    it('stores the response code and payload', () => {
        const code = { id: 'OK001', description: 'Operation completed' };
        const payload = { value: 'ready' };

        const result = new Result(code, payload);

        expect(result.code).toBe(code);
        expect(result.payload).toBe(payload);
    });
});
