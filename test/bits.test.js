import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as trig from '../index.js';
import { EVERYDAY, FULL_RANGE, everydayDigest, fullRangeDigest } from './digest.js';

test('every bit is pinned, before and after the optimising compiler steps in', () => {
    for (let round = 0; round < 20; round++) {
        assert.equal(everydayDigest(trig), EVERYDAY, `everyday inputs, round ${round}`);
        assert.equal(fullRangeDigest(trig), FULL_RANGE, `the full range, round ${round}`);
    }
});

test('zeros, infinities and NaN give what Math gives, signs included', () => {
    const special = [0, 1, 3, 5e-324, 1e-300, 1e300, Number.MAX_VALUE, Infinity].flatMap((x) => [x, -x]);
    special.push(NaN);

    for (const x of [0, -0, 5e-324, -5e-324, Infinity, -Infinity, NaN]) {
        for (const name of ['sin', 'cos', 'tan', 'atan']) {
            assert.ok(Object.is(trig[name](x), Math[name](x)), `${name}(${x}) = ${trig[name](x)}`);
        }
    }
    for (const y of special) {
        for (const x of special) {
            // Both non-zero and finite is an ordinary input: accuracy.test.js has those.
            if (Number.isFinite(y) && Number.isFinite(x) && y !== 0 && x !== 0) {
                continue;
            }
            assert.ok(Object.is(trig.atan2(y, x), Math.atan2(y, x)), `atan2(${y}, ${x}) = ${trig.atan2(y, x)}`);
        }
    }
});

test('odd functions are odd and cos is even, bit for bit', () => {
    for (const x of [1e-9, 0.3, 0.7, 1, 1.3, 2.5, 100, 1647099, 1e9, 1e22, 1e300]) {
        for (const name of ['sin', 'tan', 'atan']) {
            assert.equal(trig[name](-x), -trig[name](x), `${name}(±${x})`);
        }
        assert.equal(trig.cos(-x), trig.cos(x), `cos(±${x})`);
        assert.equal(trig.atan2(-x, -2), -trig.atan2(x, -2), `atan2(±${x}, -2)`);
    }
});

test('the source uses nothing that an engine may approximate', () => {
    const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');

    assert.deepEqual([...new Set(source.match(/\bMath\.\w+/g))].sort(), ['Math.abs', 'Math.round']);
    assert.doesNotMatch(source, /\*\*|%|\bimport\b|\bDate\b|\brequire\b/);
});
