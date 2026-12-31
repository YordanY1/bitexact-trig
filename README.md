# bitexact-trig

`sin`, `cos`, `tan`, `atan` and `atan2` that return the same bits in every JavaScript engine.

The built-in ones do not. On one and the same computer:

```
> Math.sin(2.5)     // Node 25
0.5984721441039564
> Math.sin(2.5)     // Chrome 159
0.5984721441039565
```

Both answers are fine: the language asks engines for an approximation, and they disagree on the last bit. It starts to matter when two machines have to arrive at the same state on their own: replay validation, lockstep multiplayer, rollback, seeded generation, golden-file tests.

## Nine answers and one

Each hash covers every bit of 100,000 results, from the same calls in every engine.

| Engine | `Math` | `bitexact-trig` |
|---|---|---|
| Node 22, 24 and 26 on x64, Linux and Windows | `cef0b719` | `a3694b38` |
| Node 22 and 24 on arm64, Linux | `7d3d37f2` | `a3694b38` |
| Node 26 on arm64, Linux; Node 22, 24 and 26 on arm64, macOS | `a79a3b0e` | `a3694b38` |
| Chromium 161 on Linux, Windows and macOS | `5bbce681` | `a3694b38` |
| Firefox 162 on Linux and macOS | `f6b05b98` | `a3694b38` |
| Firefox 162 on Windows | `61aad493` | `a3694b38` |
| WebKit 27.2 on Linux | `2c73a257` | `a3694b38` |
| WebKit 27.2 on Windows | `f75b41f7` | `a3694b38` |
| WebKit 27.2 on macOS | `6c0249a4` | `a3694b38` |

Even the same version of Node disagrees with itself between an Intel and an ARM processor. [CI](https://github.com/YordanY1/bitexact-trig/actions/workflows/ci.yml) repeats the comparison on every push, twenty times over so that the optimising compilers get their turn, and once more with inputs from the whole range of doubles.

## Where it comes from

I build a browser racing game for [padok.bg](https://padok.bg). A browser cannot be trusted with lap times, so the server runs every race again in Node from the recorded inputs, at 120 steps a second, and keeps its own result.

To see what one bit does, I recorded a race at Monza in Chrome and replayed the same inputs in Node, both with the built-in `Math`. After a minute the rivals were a micron apart, after two minutes a metre, and shortly after the third a hundred metres. The player finished third in Chrome and fourth in Node. With deterministic functions the difference over the whole race is zero.

## Use

One file without dependencies. Copy [index.js](index.js) into your project, with [index.d.ts](index.d.ts) for TypeScript, or load it from a CDN:

```js
import { sin, cos, tan, atan, atan2 } from 'https://cdn.jsdelivr.net/gh/YordanY1/bitexact-trig@1.0.0/index.js';

sin(2.5); // 0.5984721441039564, everywhere
```

It runs in every supported version of Node and in browsers since Chrome 67, Firefox 68 and Safari 15.

It fixes trigonometry, not a whole simulation. `Math.hypot`, `pow`, `exp` and `log` are approximations too, and so is `**`. Keep them, `Math.random` and the clock out of the deterministic part. `Math.sqrt` is safe in practice: engines use the processor's own instruction, which rounds correctly.

## How it works

`+ − × /` on doubles are defined to the last bit, by IEEE 754 and by ECMAScript. So are `Math.round`, `Math.abs`, the `&` operator, all of `BigInt`, the conversions between the two kinds of number, and the bits a typed array shows for a finite double. The library is made of nothing else.

- The angle is brought into [−π/4, π/4] by subtracting a multiple of π/2. π/2 is split into three doubles, the first two short enough for their products to be exact.
- Beyond 2²⁰ quarter turns, and for the 1,846 smaller doubles that land almost exactly on one, the same step runs in `BigInt` with 1216 bits of 2/π. `sin(1e22)` is right as well.
- The polynomials are those of [fdlibm](https://www.netlib.org/fdlibm/), written at Sun in 1993 and still at the bottom of many C libraries, in the form FreeBSD gave them.

The one thing left open is NaN. JavaScript lets an engine choose the bits inside it, so `sin(Infinity)` is NaN everywhere, but not necessarily the same NaN.

## Accuracy and speed

| | Largest error, ulp | `Math` | Time per call, ns | `Math` |
|---|---|---|---|---|
| `sin` | 0.783 | 0.842 | 6.7 | 6.0 |
| `cos` | 0.768 | 0.837 | 11.4 | 12.8 |
| `tan` | 2.205 | 0.857 | 20.1 | 16.6 |
| `atan` | 0.836 | 0.836 | 12.5 | 12.0 |
| `atan2` | 1.493 | 1.493 | 11.7 | 6.5 |

One ulp is the distance between two neighbouring doubles, and a perfectly rounded result is at most 0.5 away. The errors are the largest among 10 million random inputs per function and the doubles closest to a multiple of π/2, measured against exact values computed in 320-bit integers. The times are for angles within ±60 rad. Both come from Node 24 on a Linux x64 machine of GitHub; `npm run accuracy` and `npm run speed` repeat them. `tan` is `sin` divided by `cos`, which costs it some accuracy.

## Alternatives

[stdlib](https://github.com/stdlib-js/stdlib) has JavaScript ports of the same kernels, one package per function, and covers far more of mathematics. If a tolerance is all you need, compare with one and keep `Math`.

## License

MIT for this code. The kernels from fdlibm carry Sun's own notice, which allows free use as long as it is kept. It is in [NOTICE](NOTICE) and at the top of `index.js`.
