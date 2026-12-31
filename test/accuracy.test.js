import assert from 'node:assert/strict';
import { test } from 'node:test';

import { largestErrors } from './accuracy.js';
import * as oracle from './oracle.js';

test('the oracle knows published values of its own', () => {
    // sin(10^22), the classic check of an argument reduction, and π itself.
    const digits = (value) => ((value * 10n ** 30n) >> 320n).toString();
    assert.equal(digits(oracle.PI), '3141592653589793238462643383279');
    assert.equal(digits(-oracle.sinCos(1e22).sin), '852200849767188801772705893753');
});

test('the largest error stays where it was measured', () => {
    const worst = largestErrors(8000);
    const limits = { sin: 1, cos: 1, tan: 2.5, atan: 1, atan2: 1.75 };
    for (const [name, limit] of Object.entries(limits)) {
        const { error, at } = worst[name].library;
        assert.ok(error < limit, `${name}(${at.join(', ')}) is ${error.toFixed(3)} ulp off, the limit is ${limit}`);
    }
});
