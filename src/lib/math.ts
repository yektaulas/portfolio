export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** How far p has travelled from a to b, 0 to 1. */
export const part = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

export const ease = (x: number) => x * x * (3 - 2 * x);

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
