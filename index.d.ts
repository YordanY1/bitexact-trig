/** Sine of an angle in radians. Any finite double; ±∞ and NaN give NaN. */
export function sin(x: number): number;

/** Cosine of an angle in radians. Any finite double; ±∞ and NaN give NaN. */
export function cos(x: number): number;

/** Tangent of an angle in radians. Any finite double; ±∞ and NaN give NaN. */
export function tan(x: number): number;

/** The angle in [−π/2, π/2] whose tangent is x. */
export function atan(x: number): number;

/** The angle in [−π, π] from the positive x axis to the point (x, y). Note the order: y first, as in Math.atan2. */
export function atan2(y: number, x: number): number;
