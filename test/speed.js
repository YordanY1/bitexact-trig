/** Nanoseconds per call next to the built-in functions, best of seven runs. */
import { appendFileSync } from 'node:fs';

import * as trig from '../index.js';
import { createRandom } from './digest.js';

const random = createRandom(1);
const angles = Float64Array.from({ length: 4096 }, () => (random() * 2 - 1) * 60);

let sink = 0;
function nanoseconds(run) {
    let best = Infinity;
    for (let attempt = 0; attempt < 7; attempt++) {
        const start = performance.now();
        for (let round = 0; round < 400; round++) {
            sink += run();
        }
        best = Math.min(best, (performance.now() - start) / (400 * angles.length));
    }
    return (best * 1e6).toFixed(1);
}

// One loop per function and implementation: a shared one would be measured
// with calls the compiler cannot inline.
const loops = {
    sin: [
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += trig.sin(angles[i]); return sum; },
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += Math.sin(angles[i]); return sum; },
    ],
    cos: [
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += trig.cos(angles[i]); return sum; },
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += Math.cos(angles[i]); return sum; },
    ],
    tan: [
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += trig.tan(angles[i]); return sum; },
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += Math.tan(angles[i]); return sum; },
    ],
    atan: [
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += trig.atan(angles[i]); return sum; },
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += Math.atan(angles[i]); return sum; },
    ],
    atan2: [
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += trig.atan2(angles[i], angles[4095 - i]); return sum; },
        () => { let sum = 0; for (let i = 0; i < 4096; i++) sum += Math.atan2(angles[i], angles[4095 - i]); return sum; },
    ],
};

const table = [
    `Nanoseconds per call (Node ${process.versions.node}, ${process.platform} ${process.arch}):`,
    '',
    '| | `bitexact-trig` | `Math` |',
    '|---|---|---|',
    ...Object.entries(loops).map(([name, [library, builtIn]]) => `| ${name} | ${nanoseconds(library)} | ${nanoseconds(builtIn)} |`),
].join('\n');

console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
}
if (Number.isNaN(sink)) {
    process.exitCode = 1;
}
