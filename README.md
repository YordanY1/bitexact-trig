# bitexact-trig

`sin`, `cos`, `tan`, `atan` and `atan2` that return the same 64 bits in every JavaScript engine.

```
> Math.sin(2.5)          // Node 25
0.5984721441039564
> Math.sin(2.5)          // Chrome 159
0.5984721441039565
```

Both answers are fine. The language only asks engines for an approximation, and they do not agree on the last bit. That is a problem as soon as two machines have to arrive at the same state on their own: replay validation, lockstep multiplayer, rollback, seeded generation, golden-file tests.

## Where it comes from

I build a browser racing game for [padok.bg](https://padok.bg). The browser cannot be trusted with lap times, so the server runs every race again in Node from the recorded inputs, at 120 steps a second, and keeps its own result.

To see what one bit does, I recorded a race at Monza in Chrome and replayed the same inputs in Node, both with the built-in `Math`. After a minute the rivals were a micron apart, after two minutes a metre, and a little after three minutes a hundred metres. The player finished third in Chrome and fourth in Node. With these functions the difference over the whole race is zero.

## Use

```
npm install github:YordanY1/bitexact-trig
```

```js
import { sin, cos, tan, atan, atan2 } from 'bitexact-trig';

sin(2.5); // 0.5984721441039564, everywhere
```

One file, no dependencies, types included. It works from a `<script type="module">` as it is.

It fixes trigonometry, not a whole simulation. `Math.hypot`, `pow`, `exp` and `log` are approximations too, and so is `**`. Keep them, `Math.random` and the clock out of the deterministic part. `Math.sqrt` is safe in practice: engines use the processor's own instruction, which rounds correctly.

## How it works

`+ − × /` on doubles are defined to the last bit, by IEEE 754 and by ECMAScript. So are `Math.round`, `Math.abs` and all of `BigInt`. The library uses nothing else, which a test enforces on the source.

- The angle is brought into [−π/4, π/4] by subtracting a multiple of π/2, with π/2 split into three doubles so that no bits are lost.
- Beyond 2²⁰ quarter turns, and for the few doubles that land almost exactly on one, the same step runs in `BigInt` with 1216 bits of 2/π. `sin(1e22)` is right as well.
- The polynomials are those of [fdlibm](https://www.netlib.org/fdlibm/), written at Sun in 1993 and still at the bottom of many C libraries.

## Is it really the same everywhere?

On every push, [CI](https://github.com/YordanY1/bitexact-trig/actions/workflows/ci.yml) hashes the results of 200,000 calls, twenty times over so that the optimising compilers get their turn, and compares the hash with a pinned one. It does so in Node 22, 24 and 26 on Linux x64, Linux arm64, Windows and macOS, and in Chromium, Firefox and WebKit.

## How accurate is it?

`npm run accuracy` measures the distance to the exact value, which the tests compute with 320-bit integers and their own π. `npm run speed` compares the time per call with the built-in functions.

## Alternatives

[stdlib](https://github.com/stdlib-js/stdlib) has JavaScript ports of the same kernels, one package per function, and covers far more of mathematics. If all you need is a tolerance, compare with one and keep `Math`.

## License

MIT for this code. The kernels from fdlibm carry Sun's own notice, which allows free use as long as it is kept. It is in [LICENSE](LICENSE) and at the top of `index.js`.
