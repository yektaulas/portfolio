import { clamp, ease, mix, part } from '../../lib/math';

/** The free space between the title and the text at the bottom of the stage. */
export interface Gap {
  top: number;
  bottom: number;
}

export interface Pointer {
  x: number;
  strength: number;
}

export interface Wave {
  mid: number;
  amplitude: number;
  above: number;
  below: number;
  length: number;
  sharpness: number;
  time: number;
  square: number;
  pointer: Pointer;
}

const CLEARANCE = 10;
const TITLE_RISE = 0.22;
const FOOT_DROP = 40;

/** Where the hero text is at scroll progress p. The title is gone before the first window line is drawn (0.22). */
export function textAt(p: number, height: number) {
  const top = part(p, 0.07, 0.22);
  const foot = part(p, 0.03, 0.12);
  return {
    top: { opacity: 1 - ease(top), y: -top * height * TITLE_RISE },
    foot: { opacity: 1 - foot, y: foot * FOOT_DROP },
  };
}

/** Wave settings for one frame: a sine at p = 0 that turns into a digital signal by p = 0.24. */
export function waveAt(p: number, width: number, height: number, gap: Gap, time: number, pointer: Pointer): Wave {
  const square = ease(part(p, 0.04, 0.24));
  const grow = ease(clamp(time / 1.8));
  const room = Math.max(0, (gap.bottom - gap.top) / 2);
  const mid = mix(gap.top + room, height * 0.5, square);
  const text = textAt(p, height);
  return {
    mid,
    amplitude: mix(clamp(room - 18, 14, height * 0.14), height * 0.125, square) * grow,
    // The line never reaches the text, wherever the text has moved to.
    above: Math.max(0, mid - (gap.top + text.top.y) - CLEARANCE),
    below: Math.max(0, mix(gap.bottom + text.foot.y - mid - CLEARANCE, height, ease(part(p, 0.12, 0.2)))),
    length: Math.max(150, width / 8),
    sharpness: 0.35 + Math.pow(square, 3) * 40,
    time,
    square,
    pointer,
  };
}

/** Height of the line at x. `u` is the position along the line, 0 to 1. */
export function waveY(wave: Wave, x: number, u: number, phase: number): number {
  const { square, time, pointer } = wave;
  const near = pointer.strength > 0.001 ? Math.exp(-(((x - pointer.x) / 150) ** 2)) * pointer.strength * (1 - square) : 0;
  const envelope = mix(0.5 + 0.5 * Math.sin(u * 5.2 - time * 0.35 + 0.6), 1, square) * (1 + near * 1.1);
  const s = Math.sin((x / wave.length) * Math.PI * 2 - time * 1.25 * (1 - square * 0.6) + phase + near * 1.6);
  const swing = Math.tanh(wave.sharpness * s) / Math.tanh(wave.sharpness);
  return wave.mid - Math.min(wave.amplitude * envelope, swing > 0 ? wave.above : wave.below) * swing;
}
