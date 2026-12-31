/**
 * The true values, to about 300 bits, from exact integer arithmetic only.
 *
 * A double is a fraction m·2^e, so it converts to a fixed-point BigInt without
 * error. π comes from Machin's formula, sin and cos from their Taylor series,
 * atan2 from one correction step on the engine's own guess. Nothing here is
 * shared with index.js: not the constants, not the method.
 */

/** Fractional bits of every fixed-point value below. */
const P = 320n;
const ONE = 1n << P;

/** Extra bits of π, so that x mod π/2 is still exact to P bits for x near 2^1024. */
const WIDE = P + 1100n;

const bits = new DataView(new ArrayBuffer(8));

/** x = mantissa · 2^exponent, exactly. */
function split(x) {
    bits.setFloat64(0, x);
    const raw = bits.getBigUint64(0);
    const biased = (raw >> 52n) & 0x7ffn;
    const fraction = raw & 0xfffffffffffffn;
    const mantissa = biased === 0n ? fraction : fraction | (1n << 52n);
    return {
        mantissa: raw >> 63n ? -mantissa : mantissa,
        exponent: (biased === 0n ? 1n : biased) - 1075n,
    };
}

/** x as a fixed-point number with `precision` fractional bits; drops what lies below them. */
function toFixed(x, precision = P) {
    const { mantissa, exponent } = split(x);
    const shift = exponent + precision;
    return shift >= 0n ? mantissa << shift : mantissa >> -shift;
}

/** atan(1/n) with `precision` fractional bits. */
function arctanInverse(n, precision) {
    const square = n * n;
    let power = (1n << precision) / n;
    let sum = power;
    for (let k = 3n, sign = -1n; power !== 0n; k += 2n, sign = -sign) {
        power /= square;
        sum += (sign * power) / k;
    }
    return sum;
}

/** π by Machin's formula, 16·atan(1/5) − 4·atan(1/239), with 64 guard bits. */
function computePi(precision) {
    const guard = precision + 64n;
    return (16n * arctanInverse(5n, guard) - 4n * arctanInverse(239n, guard)) >> 64n;
}

export const PI = computePi(P);
const HALF_PI_WIDE = computePi(WIDE) >> 1n;

/** sin and cos of a fixed-point angle in [−π/4, π/4], by Taylor series. */
function taylor(angle) {
    const square = (angle * angle) >> P;
    let term = ONE;
    let cos = 0n;
    let sin = 0n;
    for (let k = 1n; term !== 0n && term !== -1n; k += 2n) {
        cos += term;
        const odd = (term * angle) >> P;
        sin += odd / k;
        term = (-term * square) >> P;
        term /= k * (k + 1n);
    }
    return { sin, cos };
}

/** The exact sin and cos of a double, as fixed-point numbers. */
export function sinCos(x) {
    const wide = toFixed(x, WIDE);
    const quadrant = (2n * wide + HALF_PI_WIDE) / (2n * HALF_PI_WIDE) - (2n * wide + HALF_PI_WIDE < 0n ? 1n : 0n);
    const { sin, cos } = taylor((wide - quadrant * HALF_PI_WIDE) >> (WIDE - P));
    switch (quadrant & 3n) {
        case 0n:
            return { sin, cos };
        case 1n:
            return { sin: cos, cos: -sin };
        case 2n:
            return { sin: -sin, cos: -cos };
        default:
            return { sin: -cos, cos: sin };
    }
}

/** a / b of two fixed-point numbers. */
export const quotient = (a, b) => (a << P) / b;

/**
 * atan2 as guess + δ, where tan δ = (y·cos g − x·sin g) / (x·cos g + y·sin g).
 * The guess is good to ~50 bits, so δ − δ³/3 is exact to far more than P/2.
 */
export function atan2(y, x) {
    const guess = Math.atan2(y, x);
    const { sin, cos } = sinCos(guess);
    const a = split(y);
    const b = split(x);
    const low = a.exponent < b.exponent ? a.exponent : b.exponent;
    const Y = a.mantissa << (a.exponent - low);
    const X = b.mantissa << (b.exponent - low);
    const delta = ((Y * cos - X * sin) << P) / (X * cos + Y * sin);
    const cube = (((delta * delta) >> P) * delta) >> P;
    return toFixed(guess) + delta - cube / 3n;
}

export const atan = (x) => atan2(x, 1);

/** How far `value` lies from the exact result, in units of the last place of that result. */
export function ulpError(value, exact) {
    const magnitude = exact < 0n ? -exact : exact;
    // The exponent of the binade the exact result lies in: 2^top ≤ |exact| < 2^(top + 1).
    const top = BigInt(magnitude.toString(2).length) - 1n - P;
    const distance = toFixed(value) - exact;
    const unit = top - 52n + P;
    if (unit < 64n) {
        throw new RangeError('The exact result is too small for the precision of the oracle.');
    }
    return Math.abs(Number(distance)) / Number(1n << unit);
}
