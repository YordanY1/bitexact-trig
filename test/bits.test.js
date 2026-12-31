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
    const inputs = [1e-9, 0.3, 0.7, 1, 1.3, 2.5, 100, 1647099, 1e9, 1e22, 1e300];
    for (let k = 1; k < 2000; k++) {
        inputs.push((k * Math.PI) / 4); // odd k: right between two quadrants
    }
    for (const x of inputs) {
        for (const name of ['sin', 'tan', 'atan']) {
            assert.equal(trig[name](-x), -trig[name](x), `${name}(±${x})`);
        }
        assert.equal(trig.cos(-x), trig.cos(x), `cos(±${x})`);
        assert.equal(trig.atan2(-x, -2), -trig.atan2(x, -2), `atan2(±${x}, -2)`);
    }
});

/** The library without its comments. */
const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

test('the source uses nothing that an engine may approximate', () => {
    assert.deepEqual([...new Set(source.match(/\bMath\b(\.\w+)?/g))].sort(), ['Math.abs', 'Math.round']);
    assert.doesNotMatch(source, /\*\*|%|\bimport\b|\bDate\b|\brequire\b|\bglobalThis\b/);
});

test('the constants have the bits written in the C source', () => {
    const expected = {
        // k_sin.c
        S1: 'bfc5555555555549',
        S2: '3f8111111110f8a6',
        S3: 'bf2a01a019c161d5',
        S4: '3ec71de357b1fe7d',
        S5: 'be5ae5e68a2b9ceb',
        S6: '3de5d93a5acfd57c',
        // k_cos.c
        C1: '3fa555555555554c',
        C2: 'bf56c16c16c15177',
        C3: '3efa01a019cb1590',
        C4: 'be927e4f809c52ad',
        C5: '3e21ee9ebdb4b1c4',
        C6: 'bda8fae9be8838d4',
        // s_atan.c
        ATAN_1_2_HI: '3fddac670561bb4f',
        ATAN_1_HI: '3fe921fb54442d18',
        ATAN_3_2_HI: '3fef730bd281f69b',
        HALF_PI: '3ff921fb54442d18',
        ATAN_1_2_LO: '3c7a2b7f222f65e2',
        ATAN_1_LO: '3c81a62633145c07',
        ATAN_3_2_LO: '3c7007887af0cbbd',
        HALF_PI_LO: '3c91a62633145c07',
        A0: '3fd555555555550d',
        A1: 'bfc999999998ebc4',
        A2: '3fc24924920083ff',
        A3: 'bfbc71c6fe231671',
        A4: '3fb745cdc54c206e',
        A5: 'bfb3b0f2af749a6d',
        A6: '3fb10d66a0d03d51',
        A7: 'bfadde2d52defd9a',
        A8: '3fa97b4b24760deb',
        A9: 'bfa2b4442c6a6c2f',
        A10: '3f90ad3ae322da11',
        // e_atan2.c
        PI: '400921fb54442d18',
        PI_LO: '3ca1a62633145c07',
        // e_rem_pio2.c
        TWO_OVER_PI: '3fe45f306dc9c883',
        PIO2_1: '3ff921fb54400000',
        PIO2_2: '3dd0b4611a600000',
        PIO2_3: '3ba3198a2e037073',
    };
    const bytes = new DataView(new ArrayBuffer(8));
    const found = {};
    for (const [, name, value] of source.matchAll(/^const (\w+) = (-?[\d.]+(?:e-?\d+)?);/gm)) {
        if (name in expected) {
            bytes.setFloat64(0, Number(value));
            found[name] = bytes.getBigUint64(0).toString(16);
        }
    }
    assert.deepEqual(found, expected);
});
