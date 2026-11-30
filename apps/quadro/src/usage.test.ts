import { expect, test } from 'vitest';
import { getUsage } from './usage.js';

test('usage names the quadro binary', () => {
    expect(getUsage()).toMatch(/^Usage: quadro /);
});
