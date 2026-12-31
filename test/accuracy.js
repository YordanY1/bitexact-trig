/**
 * Looks for the inputs with the largest error against the exact value:
 *
 *   npm run accuracy -- 1000000
 */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import * as trig from '../index.js';
import { createRandom } from './digest.js';
import * as oracle from './oracle.js';

const bytes = new DataView(new ArrayBuffer(8));

/** The double `steps` places after x. */
function neighbour(x, steps) {
    bytes.setFloat64(0, x);
    bytes.setBigInt64(0, bytes.getBigInt64(0) + BigInt(steps));
    return bytes.getFloat64(0);
}

/**
 * The doubles that lie closest to a multiple of π/2, where the remainder is
 * hardest to get right. Math picks them, not the library: a wrong result must
 * not hide its own input.
 */
function* nearMultiplesOfHalfPi() {
    yield 6381956970095103 * 2 ** 797; // the closest one of all doubles
    for (let n = 1; n <= 4300000; n++) {
        for (const steps of [-1, 0, 1]) {
            const x = neighbour(n * (Math.PI / 2), steps);
            if (Math.abs(n % 2 === 0 ? Math.sin(x) : Math.cos(x)) < 2 ** -40) {
                yield x;
                yield -x;
            }
        }
    }
}

/**
 * @param {number} samples random inputs per function
 * @returns {Record<string, {library: {error: number, at: number[]}, builtIn: {error: number, at: number[]}}>}
 */
export function largestErrors(samples) {
    const random32 = createRandom(20261231);
    const random = () => random32() + random32() / 4294967296;
    const between = (limit) => (random() * 2 - 1) * limit;
    /** A random double with a random exponent: 2^from ≤ |x| < 2^to. */
    const anywhere = (from, to) =>
        (random() < 0.5 ? -1 : 1) * (1 + random()) * 2 ** (from + Math.floor(random() * (to - from)));

    const worst = {};
    const compare = (name, exact, ...args) => {
        worst[name] ??= { library: { error: 0, at: [] }, builtIn: { error: 0, at: [] } };
        for (const [key, math] of [['library', trig], ['builtIn', Math]]) {
            const error = oracle.ulpError(math[name](...args), exact);
            if (error > worst[name][key].error) {
                worst[name][key] = { error, at: args };
            }
        }
    };
    const compareCircular = (x) => {
        const { sin, cos } = oracle.sinCos(x);
        compare('sin', sin, x);
        compare('cos', cos, x);
        compare('tan', oracle.quotient(sin, cos), x);
    };

    for (const x of nearMultiplesOfHalfPi()) {
        compareCircular(x);
    }
    for (let i = 0; i < samples; i++) {
        compareCircular([between(1), between(60), between(1647099), anywhere(-26, 1023)][i % 4]);

        const slope = [between(3), between(100), anywhere(-26, 66)][i % 3];
        compare('atan', oracle.atan(slope), slope);

        const y = i % 2 === 0 ? between(100) : anywhere(-10, 10);
        const x = i % 2 === 0 ? between(100) : anywhere(-10, 10);
        compare('atan2', oracle.atan2(y, x), y, x);
    }
    return worst;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const samples = Number(process.argv[2] ?? 100000);
    const table = [
        `Largest error in ${samples} random inputs per function, in units of the last place (Node ${process.versions.node}):`,
        '',
        '| | `bitexact-trig` | at | `Math` | at |',
        '|---|---|---|---|---|',
        ...Object.entries(largestErrors(samples)).map(
            ([name, { library, builtIn }]) =>
                `| ${name} | ${library.error.toFixed(3)} | ${library.at.join(', ')} | ${builtIn.error.toFixed(3)} | ${builtIn.at.join(', ')} |`
        ),
    ].join('\n');

    console.log(table);
    if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
    }
}
