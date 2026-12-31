/*!
 * bitexact-trig
 * Copyright (c) 2026 Yordan Yordanov. MIT License.
 *
 * The polynomial kernels, their coefficients and the three-part π/2 are from
 * fdlibm:
 *
 * ====================================================
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 *
 * Developed at SunSoft, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 * ====================================================
 */

/*
 * Everything below is made of + − × /, comparisons, Math.abs, Math.round and
 * BigInt arithmetic. ECMAScript defines the result of each of them to the last
 * bit, so there is nothing left for an engine to approximate. The order of the
 * operations is part of the result: rewriting an expression into an
 * algebraically equal one changes bits.
 */

// π/2 in three parts. The first two carry 33 bits each, so n·PIO2_1 and
// n·PIO2_2 are exact for |n| ≤ 2^20.
const PIO2_1 = 1.57079632673412561417;
const PIO2_2 = 6.07710050630396597660e-11;
const PIO2_3 = 2.02226624879595063154e-21;
const TWO_OVER_PI = 6.36619772367581382433e-1;
const MAX_FAST_QUADRANT = 1048576;

// sin(x) ≈ x + S1·x³ + S2·x⁵ + … on [−π/4, π/4]
const S1 = -1.66666666666666324348e-1;
const S2 = 8.33333333332248946124e-3;
const S3 = -1.98412698298579493134e-4;
const S4 = 2.75573137070700676789e-6;
const S5 = -2.50507602534068634195e-8;
const S6 = 1.58969099521155010221e-10;

// cos(x) ≈ 1 − x²/2 + C1·x⁴ + C2·x⁶ + … on [−π/4, π/4]
const C1 = 4.16666666666666019037e-2;
const C2 = -1.38888888888741095749e-3;
const C3 = 2.48015872894767294178e-5;
const C4 = -2.75573143513906633035e-7;
const C5 = 2.08757232129817482790e-9;
const C6 = -1.13596475577881948265e-11;

// atan(½), atan(1), atan(3/2) and atan(∞), each as a double and its tail
const ATAN_1_2_HI = 4.63647609000806093515e-1;
const ATAN_1_2_LO = 2.26987774529616870924e-17;
const ATAN_1_HI = 7.85398163397448278999e-1;
const ATAN_1_LO = 3.06161699786838301793e-17;
const ATAN_3_2_HI = 9.82793723247329054082e-1;
const ATAN_3_2_LO = 1.39033110312309984516e-17;
const HALF_PI = 1.57079632679489655800;
const HALF_PI_LO = 6.12323399573676603587e-17;

// atan(x) ≈ x − x·(A0·x² + A1·x⁴ + …) on [−7/16, 7/16]
const A0 = 3.33333333333329318027e-1;
const A1 = -1.99999999998764832476e-1;
const A2 = 1.42857142725034663711e-1;
const A3 = -1.11111104054623557880e-1;
const A4 = 9.09088713343650656196e-2;
const A5 = -7.69187620504482999495e-2;
const A6 = 6.66107313738753120669e-2;
const A7 = -5.83357013379057348645e-2;
const A8 = 4.97687799461593236017e-2;
const A9 = -3.65315727442169155270e-2;
const A10 = 1.62858201153657823623e-2;

const PI = 3.14159265358979311600;
const PI_LO = 1.22464679914735317720e-16;

/** Below 2^-27, sin x, tan x and atan x all round to x. */
const TINY = 7.450580596923828e-9;

/** Above 2^66, atan x rounds to π/2. */
const HUGE = 73786976294838206464;

// The result of the last reduction: x = n·π/2 + (hi + lo), quadrant = n mod 4.
// Module variables instead of a returned object, so that a call allocates nothing.
let quadrant = 0;
let hi = 0;
let lo = 0;

/** Finds the nearest multiple of π/2 and the remainder, |hi| ≲ π/4. */
function reduce(x) {
    const n = Math.round(x * TWO_OVER_PI);
    if (n > MAX_FAST_QUADRANT || n < -MAX_FAST_QUADRANT) {
        reduceExactly(x);
        return;
    }
    const first = x - n * PIO2_1;
    let tail = n * PIO2_2;
    const second = first - tail;
    tail = n * PIO2_3 - (first - second - tail);
    hi = second - tail;
    lo = second - hi - tail;
    quadrant = n & 3;

    // So close to a multiple of π/2 that the subtractions cancelled more bits
    // than the three parts can replace (n · 2^-63). A handful of doubles.
    if (Math.abs(hi) < Math.abs(n) * 1.0842021724855044e-19) {
        reduceExactly(x);
    }
}

// 2/π to 1216 fractional bits and π/2 to 190: enough for the largest double,
// even when its remainder starts with 61 zero bits.
const WIDE_TWO_OVER_PI = BigInt(
    '0xa2f9836e4e441529fc2757d1f534ddc0db6295993c439041fe5163abdebbc561' +
        'b7246e3a424dd2e006492eea09d1921cfe1deb1cb129a73ee88235f52ebb4484' +
        'e99c7026b45f7e413991d639835339f49c845f8bbdf9283b1ff897ffde05980f' +
        'ef2f118b5a0a6d1f6d367ecf27cb09b74f463f669e5fea2d7527bac7ebe5f17b' +
        '3d0739f78a5292ea6bfb5fb11f8d5d0856033046fc7b6bab'
);
const WIDE_HALF_PI = BigInt('0x6487ed5110b4611a62633145c06e0e68948127044533e63a');
const TWO_POW_MINUS_380 = 4.060706939705039e-115;

const float = new Float64Array(1);
const word = new BigUint64Array(float.buffer);

/** The same reduction in integers, for any finite x with |x| ≥ 1. About 1 µs. */
function reduceExactly(x) {
    if (x - x !== 0) {
        hi = NaN; // ±∞
        return;
    }
    float[0] = x;
    const exponent = ((word[0] >> 52n) & 0x7ffn) - 1075n;
    const mantissa = (word[0] & 0xfffffffffffffn) | 0x10000000000000n;

    // x·2/π in units of 2^-shift, split into the nearest integer and the rest.
    const shift = 1216n - exponent;
    const turns = (x < 0 ? -mantissa : mantissa) * WIDE_TWO_OVER_PI;
    const n = (turns + (1n << (shift - 1n))) >> shift;
    const rest = (turns - (n << shift)) >> (shift - 190n);

    const angle = rest * WIDE_HALF_PI; // in units of 2^-380
    const head = Number(angle);
    hi = head * TWO_POW_MINUS_380;
    lo = Number(angle - BigInt(head)) * TWO_POW_MINUS_380;
    quadrant = Number(n & 3n);
}

/** sin(x + tail) for |x| ≲ π/4. */
function kernelSin(x, tail) {
    const z = x * x;
    const w = z * z;
    const r = S2 + z * (S3 + z * S4) + z * w * (S5 + z * S6);
    const v = z * x;

    return x - (z * (0.5 * tail - v * r) - tail - v * S1);
}

/** cos(x + tail) for |x| ≲ π/4. */
function kernelCos(x, tail) {
    const z = x * x;
    const w = z * z;
    const r = z * (C1 + z * (C2 + z * C3)) + w * w * (C4 + z * (C5 + z * C6));
    const half = 0.5 * z;
    const one = 1 - half;

    return one + (1 - one - half + (z * r - x * tail));
}

export function sin(x) {
    if (x > -TINY && x < TINY) {
        return x; // also keeps −0
    }
    reduce(x);
    switch (quadrant) {
        case 0:
            return kernelSin(hi, lo);
        case 1:
            return kernelCos(hi, lo);
        case 2:
            return -kernelSin(hi, lo);
        default:
            return -kernelCos(hi, lo);
    }
}

export function cos(x) {
    reduce(x);
    switch (quadrant) {
        case 0:
            return kernelCos(hi, lo);
        case 1:
            return -kernelSin(hi, lo);
        case 2:
            return -kernelCos(hi, lo);
        default:
            return kernelSin(hi, lo);
    }
}

export function tan(x) {
    if (x > -TINY && x < TINY) {
        return x;
    }
    reduce(x);
    const s = kernelSin(hi, lo);
    const c = kernelCos(hi, lo);

    // A quarter turn further, tan becomes −cot.
    return (quadrant & 1) === 0 ? s / c : -c / s;
}

export function atan(x) {
    const a = Math.abs(x);
    if (a >= HUGE) {
        return x < 0 ? -HALF_PI : HALF_PI;
    }
    if (a < 0.4375) {
        return a < TINY ? x : x - x * atanSeries(x);
    }

    // atan a = atan c + atan((a − c) / (1 + a·c)), with c = ½, 1, 3/2 or ∞.
    let t = 0;
    let result = 0;
    if (a < 0.6875) {
        t = (2 * a - 1) / (2 + a);
        result = ATAN_1_2_HI - (t * atanSeries(t) - ATAN_1_2_LO - t);
    } else if (a < 1.1875) {
        t = (a - 1) / (a + 1);
        result = ATAN_1_HI - (t * atanSeries(t) - ATAN_1_LO - t);
    } else if (a < 2.4375) {
        t = (a - 1.5) / (1 + 1.5 * a);
        result = ATAN_3_2_HI - (t * atanSeries(t) - ATAN_3_2_LO - t);
    } else {
        t = -1 / a; // NaN ends up here and stays NaN
        result = HALF_PI - (t * atanSeries(t) - HALF_PI_LO - t);
    }

    return x < 0 ? -result : result;
}

/** 1 − atan(t)/t for |t| ≤ 7/16. */
function atanSeries(t) {
    const z = t * t;
    const w = z * z;
    const even = z * (A0 + w * (A2 + w * (A4 + w * (A6 + w * (A8 + w * A10)))));
    const odd = w * (A1 + w * (A3 + w * (A5 + w * (A7 + w * A9))));

    return even + odd;
}

export function atan2(y, x) {
    const height = Math.abs(y);
    const width = Math.abs(x);
    if (height !== height || width !== width) {
        return NaN;
    }
    // 1 / x tells −0 from 0.
    const left = x < 0 || (x === 0 && 1 / x < 0);
    const below = y < 0 || (y === 0 && 1 / y < 0);

    let angle = 0;
    if (height === 0) {
        angle = left ? PI : 0;
    } else if (height === Infinity && width === Infinity) {
        angle = left ? PI - (ATAN_1_HI - PI_LO) : ATAN_1_HI;
    } else {
        const ratio = height / width;
        if (ratio > 18446744073709551616) {
            angle = HALF_PI; // steeper than 2^64, or x is 0
        } else {
            const acute = atan(ratio);
            angle = left ? PI - (acute - PI_LO) : acute;
        }
    }

    return below ? -angle : angle;
}
