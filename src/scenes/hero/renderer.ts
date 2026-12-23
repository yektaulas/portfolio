import { clamp, ease, mix, part } from '../../lib/math';
import { waveAt, waveY, type Gap, type Pointer } from './wave';
import { windowDrawing, type Box, type WindowDrawing } from './window-path';

const POINTS = 640;
const LINES = [
  { width: 1.5, opacity: 0.38 },
  { width: 1.5, opacity: 0.62 },
  { width: 3, opacity: 1 },
];

export interface Picture extends Box {
  opacity: number;
}

/** Draws the three lines: wave, digital signal, then window. */
export class HeroRenderer {
  width = 0;
  height = 0;
  private gap: Gap = { top: 0, bottom: 0 };
  private drawing: WindowDrawing = { body: { x: 0, y: 0, w: 1, h: 1 }, paths: [] };
  private context: CanvasRenderingContext2D | null;
  private restingAt = -1;

  constructor(private canvas: HTMLCanvasElement) {
    this.context = canvas.getContext('2d');
  }

  resize(width: number, height: number, gap: Gap) {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.context?.setTransform(scale, 0, 0, scale, 0, 0);
    this.width = width;
    this.height = height;
    this.gap = gap;
    this.drawing = windowDrawing(width, height, POINTS);
    this.restingAt = -1;
  }

  /** The window body, growing from its drawn size to the full stage. */
  private frame(p: number): Box {
    const zoom = ease(part(p, 0.62, 0.92));
    const { x, y, w, h } = this.drawing.body;
    return { x: mix(x, -3, zoom), y: mix(y, -3, zoom), w: mix(w, this.width + 6, zoom), h: mix(h, this.height + 6, zoom) };
  }

  /** Where the picture sits inside the window. */
  picture(p: number): Picture {
    const box = this.frame(p);
    const x = Math.max(0, box.x);
    const y = Math.max(0, box.y);
    return { x, y, w: Math.min(this.width - x, box.w), h: Math.min(this.height - y, box.h), opacity: ease(part(p, 0.55, 0.64)) };
  }

  draw(p: number, time: number, pointer: Pointer) {
    const { context, width, height } = this;
    if (!context) return;
    // Once the window is complete nothing depends on time, so an unchanged frame is not drawn again.
    const complete = p >= 0.52;
    if (complete && this.restingAt === p) return;
    this.restingAt = complete ? p : -1;

    context.clearRect(0, 0, width, height);
    if (p >= 0.92) return;

    const wave = waveAt(p, width, height, this.gap, time, pointer);
    const move = part(p, 0.22, 0.52);
    const fade = 1 - ease(part(p, 0.55, 0.64));
    const { body, paths } = this.drawing;
    const box = this.frame(p);
    const scaleX = box.w / body.w;
    const scaleY = box.h / body.h;
    context.strokeStyle = '#ffffff';
    context.lineJoin = 'round';

    LINES.forEach((line, l) => {
      const thin = l < 2;
      const opacity = thin ? mix(line.opacity, 1, move) * fade : 1 - part(p, 0.86, 0.92);
      if (opacity <= 0) return;

      // The line is reeled in: its first part lies on the window, the rest is still signal trailing off to the right.
      const target = paths[l];
      const laid = clamp(move * 1.12 - (2 - l) * 0.06);
      const pen = Math.min(POINTS - 1, Math.round(laid * (POINTS - 1)));
      const hold = ease(part(laid, 0, 0.06));
      const from = mix(mix(-20, body.x + body.w + 24, ease(part(laid, 0, 0.3))), width + 24, part(laid, 0.3, 0.97));
      const penX = box.x + (target[pen * 2] - body.x) * scaleX;
      const penY = box.y + (target[pen * 2 + 1] - body.y) * scaleY;
      const phase = (l * Math.PI * 2) / 3;

      context.beginPath();
      for (let i = 0; i < POINTS; i++) {
        if (laid > 0 && i <= pen) {
          context.lineTo(box.x + (target[i * 2] - body.x) * scaleX, box.y + (target[i * 2 + 1] - body.y) * scaleY);
          continue;
        }
        const u = i / (POINTS - 1);
        const v = (u - laid) / (1 - laid);
        const x = mix(from, width + 24, v);
        const pull = hold * (1 - ease(clamp(v / 0.16)));
        context.lineTo(mix(x, penX, pull), mix(waveY(wave, x, u, phase), penY, pull));
      }
      context.globalAlpha = opacity;
      context.lineWidth = line.width;
      context.stroke();
    });
    context.globalAlpha = 1;
  }
}
