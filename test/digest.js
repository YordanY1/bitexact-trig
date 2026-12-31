/**
 * Runs the functions over fixed inputs and hashes every byte of every result.
 * One different bit anywhere gives a different digest. No imports, so the same
 * file runs in Node and in a browser page.
 */

/** Angles up to ±60 rad, directions within ±100: what a simulation feeds in. */
export const EVERYDAY = 'a3694b38';

/** Random signs, exponents and fractions: from the smallest doubles to the largest. */
export const FULL_RANGE = 'c47bc06b';

const bytes = new DataView(new ArrayBuffer(8));

/** 32-bit FNV-1a over the bytes of the numbers added. */
function createHash() {
    let hash = 0x811c9dc5;
    return {
        add(value) {
            bytes.setFloat64(0, value);
            for (let i = 0; i < 8; i++) {
                hash = Math.imul(hash ^ bytes.getUint8(i), 0x01000193);
            }
        },
        toHex: () => (hash >>> 0).toString(16).padStart(8, '0'),
    };
}

/** Numbers in [0, 1) from integer arithmetic; Math.random cannot be seeded. */
export function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
        return state / 4294967296;
    };
}

/** @param {Pick<Math, 'sin' | 'cos' | 'tan' | 'atan2'>} math */
export function everydayDigest(math) {
    const hash = createHash();
    const random = createRandom(0x9e3779b9);
    for (let i = 0; i < 20000; i++) {
        const angle = (random() * 2 - 1) * 60;
        hash.add(math.sin(angle));
        hash.add(math.cos(angle));
        hash.add(math.tan((random() * 2 - 1) * 1.4));
        hash.add(math.atan2(random() * 200 - 100, random() * 200 - 100));
        // A direction stored as two 32-bit floats and turned back into an angle.
        const heading = (random() * 2 - 1) * 3.2;
        hash.add(math.atan2(Math.fround(math.sin(heading)), Math.fround(math.cos(heading))));
    }
    return hash.toHex();
}

/** @param {Pick<Math, 'sin' | 'cos' | 'tan' | 'atan' | 'atan2'>} math */
export function fullRangeDigest(math) {
    const hash = createHash();
    const random = createRandom(0x2545f491);
    const randomDouble = () => {
        let value = NaN;
        while (value - value !== 0) {
            bytes.setUint32(0, random() * 4294967296);
            bytes.setUint32(4, random() * 4294967296);
            value = bytes.getFloat64(0);
        }
        return value;
    };
    for (let i = 0; i < 20000; i++) {
        const x = randomDouble();
        hash.add(math.sin(x));
        hash.add(math.cos(x));
        hash.add(math.tan(x));
        hash.add(math.atan(x));
        hash.add(math.atan2(randomDouble(), x));
    }
    // Both sides of the points where atan changes its formula.
    for (const edge of [0.4375, 0.6875, 1.1875, 2.4375]) {
        for (let i = 0; i < 500; i++) {
            hash.add(math.atan(edge + (random() - 0.5) * 0.01));
        }
    }
    return hash.toHex();
}

/**
 * What one engine answers: the digests of the library, and of its own Math.
 * Twenty rounds, so that interpreted and optimised code both get their turn.
 */
export function report(trig) {
    const everyday = new Set();
    const fullRange = new Set();
    for (let round = 0; round < 20; round++) {
        everyday.add(everydayDigest(trig));
        fullRange.add(fullRangeDigest(trig));
    }
    return {
        everyday: [...everyday].join(' and '),
        fullRange: [...fullRange].join(' and '),
        builtIn: everydayDigest(Math),
    };
}
