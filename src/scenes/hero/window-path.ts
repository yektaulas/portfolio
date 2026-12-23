import { clamp, mix } from '../../lib/math';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WindowDrawing {
  /** The part below the title bar, where the picture appears. */
  body: Box;
  /** Bars, rows and frame: one evenly sampled x, y list per wave. */
  paths: Float32Array[];
}

type Point = [number, number];

const BARS = [0.42, 0.6, 0.5, 0.74, 0.66, 0.9, 0.78, 1, 0.92];

/** Three single-stroke targets that together make an application window. */
export function windowDrawing(width: number, height: number, points: number): WindowDrawing {
  const small = width < 760;
  const w = small ? width - 40 : Math.min(width * 0.62, height * 1.25);
  const h = small ? Math.min(height * 0.5, w * 1.15) : w * 0.56;
  const left = (width - w) / 2;
  const y = (height - h) / 2;
  const right = left + w;
  const bottom = y + h;
  const top = y + h * 0.1;
  const side = left + w * (small ? 0.26 : 0.2);

  const frame: Point[] = [[left, top], [left, y], [right, y], [right, top], [left, top], [left, bottom], [right, bottom], [right, top]];

  const firstRow = top + (bottom - top) * 0.58;
  const step = (bottom - firstRow) / 3;
  const rows: Point[] = [[side, top], [side, bottom], [side, firstRow]];
  for (let i = 0; i < 3; i++) {
    rows.push([right, firstRow + step * i], [side, firstRow + step * i]);
    if (i < 2) rows.push([side, firstRow + step * (i + 1)]);
  }

  const chart = side + w * 0.05;
  const base = firstRow - h * 0.06;
  const room = base - top - h * 0.07;
  const count = small ? 6 : 9;
  const bar = (right - chart - w * 0.05) / (count * 2 - 1);
  const bars: Point[] = [[chart, base]];
  BARS.slice(0, count).forEach((value, i) => {
    const x = chart + i * 2 * bar;
    bars.push([x, base], [x, base - room * value], [x + bar, base - room * value], [x + bar, base]);
  });

  return {
    body: { x: left, y: top, w, h: bottom - top },
    paths: [bars, rows, frame].map((path) => sample(path, points)),
  };
}

function sample(path: Point[], points: number): Float32Array {
  const distance = [0];
  for (let i = 1; i < path.length; i++) {
    distance.push(distance[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  }
  const total = distance[distance.length - 1];
  const out = new Float32Array(points * 2);
  let j = 1;
  for (let i = 0; i < points; i++) {
    const at = (total * i) / (points - 1);
    while (j < path.length - 1 && distance[j] < at) j++;
    const t = clamp((at - distance[j - 1]) / (distance[j] - distance[j - 1] || 1));
    out[i * 2] = mix(path[j - 1][0], path[j][0], t);
    out[i * 2 + 1] = mix(path[j - 1][1], path[j][1], t);
  }
  return out;
}
