/** Nanoseconds per call next to the built-in functions, for angles within ±60 rad. */
import { appendFileSync } from 'node:fs';

import * as trig from '../index.js';
import { createRandom } from './digest.js';

const COUNT = 1024;
const random = createRandom(1);
const angles = Float64Array.from({ length: COUNT }, () => (random() * 2 - 1) * 60);

let sink = 0;

/** The fastest of many short runs: the others were interrupted by something. */
function nanoseconds(run) {
    let best = Infinity;
    for (const end = performance.now() + 1000; performance.now() < end; ) {
        const start = performance.now();
        for (let round = 0; round < 8; round++) {
            sink += run();
        }
        best = Math.min(best, performance.now() - start);
    }
    return ((best * 1e6) / (8 * COUNT)).toFixed(1);
}

/** Compiled anew for each function, so that no measurement sees the types of another. */
const loop = (call) =>
    new Function('f', 'angles', `return () => {
        let sum = 0;
        for (let i = 0; i < ${COUNT}; i++) sum += ${call};
        return sum;
    }`);

const table = [
    `Nanoseconds per call (Node ${process.versions.node}, ${process.platform} ${process.arch}):`,
    '',
    '| | `bitexact-trig` | `Math` |',
    '|---|---|---|',
    ...['sin', 'cos', 'tan', 'atan', 'atan2'].map((name) => {
        const call = name === 'atan2' ? `f(angles[i], angles[${COUNT - 1} - i])` : 'f(angles[i])';
        const [library, builtIn] = [trig, Math].map((math) => nanoseconds(loop(call)(math[name], angles)));
        return `| ${name} | ${library} | ${builtIn} |`;
    }),
].join('\n');

console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
}
if (Number.isNaN(sink)) {
    process.exitCode = 1; // never: it keeps the loops from being optimised away
}
