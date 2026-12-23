import gsap from 'gsap';
import { find } from '../lib/dom';
import { clamp } from '../lib/math';

const REST = 28;

interface Pluck {
  path: SVGPathElement;
  width: number;
  amplitude: number;
  x: number;
  time: number;
}

/** The dividers between the services swing like a plucked string and die down. */
export function startStrings() {
  const section = find<HTMLElement>('#services');
  const plucked = new Map<Element, Pluck>();

  const render = (_time: number, delta: number) => {
    const dt = clamp(delta / 16.7, 0, 3);
    plucked.forEach((pluck, string) => {
      pluck.time += dt;
      pluck.amplitude *= Math.pow(0.955, dt);
      const { path, width, amplitude, x, time } = pluck;
      if (amplitude < 0.3) {
        settle(string, path);
        return;
      }
      const y = REST + amplitude * Math.cos(time * 0.75);
      path.setAttribute('d', `M0 ${REST}Q${x * width * 0.5} ${y} ${x * width} ${y}T${width} ${REST}`);
    });
  };

  const settle = (string: Element, path: SVGPathElement) => {
    path.setAttribute('d', `M0 ${REST}H3000`);
    plucked.delete(string);
    if (!plucked.size) gsap.ticker.remove(render);
  };

  const onMove = (event: PointerEvent) => {
    const string = (event.target as Element).closest('[data-string]');
    const path = string?.querySelector('path');
    if (!string || !path) return;
    const box = string.getBoundingClientRect();
    if (!plucked.size) gsap.ticker.add(render);
    plucked.set(string, {
      path,
      width: box.width,
      amplitude: clamp(Math.abs(event.movementY) * 2 + 7, 0, 24),
      x: (event.clientX - box.left) / box.width,
      time: 0,
    });
  };

  section.addEventListener('pointermove', onMove);
  return () => {
    section.removeEventListener('pointermove', onMove);
    plucked.forEach((pluck, string) => settle(string, pluck.path));
  };
}
