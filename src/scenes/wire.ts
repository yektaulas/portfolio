import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { find, findAll } from '../lib/dom';
import { clamp } from '../lib/math';

const CLEARANCE = 16;
const NARROW = 980;
/** The tip of the wire runs at this height of the screen. */
const TIP = 0.7;

interface Segment {
  path: SVGPathElement;
  start: number;
  end: number;
  length: number;
  drawn: number;
}

/**
 * The wire through the projects: it splits around each picture and joins again,
 * like a parallel circuit. On narrow screens it runs straight down the left edge.
 */
export function createWire() {
  const work = find<HTMLElement>('[data-work]');
  const segments: Segment[] = findAll<SVGPathElement>('[data-seg]', work).map((path) => ({ path, start: 0, end: 1, length: 0, drawn: 1 }));
  let stopDrawing: (() => void) | null = null;

  const route = () => {
    const origin = work.getBoundingClientRect();
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { l: r.left - origin.left, r: r.right - origin.left, t: r.top - origin.top, b: r.bottom - origin.top };
    };
    const articles = findAll('article', work).map(box);
    const shots = findAll('[data-shot]', work).map(box);
    const cuts = [0, ...articles.slice(1).map((a, i) => (articles[i].b + a.t) / 2), work.offsetHeight];
    const narrow = work.offsetWidth < NARROW;

    let from = 0;
    shots.forEach((shot, i) => {
      const x = (shot.l + shot.r) / 2;
      const [start, end] = [cuts[i], cuts[i + 1]];
      [shot.l - CLEARANCE, shot.r + CLEARANCE].forEach((side, branch) => {
        const segment = segments[i * 2 + branch];
        const d = narrow
          ? `M14 ${start}V${end}`
          : `M${i ? from : x} ${start}H${x}V${shot.t - CLEARANCE}H${side}V${shot.b + CLEARANCE}H${x}V${end}`;
        segment.path.setAttribute('d', d);
        Object.assign(segment, { start, end, length: segment.path.getTotalLength(), drawn: -1 });
      });
      from = x;
    });
  };

  const drawTo = (tip: number) => {
    for (const segment of segments) {
      const { path, start, end, length } = segment;
      const drawn = clamp((tip - start) / (end - start));
      if (drawn === segment.drawn) continue;
      segment.drawn = drawn;
      path.style.visibility = drawn > 0 ? 'visible' : 'hidden';
      path.style.strokeDasharray = drawn >= 1 ? 'none' : `${length} ${length}`;
      path.style.strokeDashoffset = drawn >= 1 ? '0' : String(length * (1 - drawn));
    }
  };

  const start = () => {
    let top = 0;
    let running = false;
    const measure = () => (top = work.getBoundingClientRect().top + window.scrollY);
    const goal = () => clamp(window.scrollY + window.innerHeight * TIP - top, 0, work.offsetHeight);
    measure();
    let tip = goal();

    const render = (_time: number, delta: number) => {
      const to = goal();
      tip += (to - tip) * (1 - Math.pow(0.82, clamp(delta / 16.7, 0, 3)));
      if (Math.abs(to - tip) < 0.5) tip = to;
      drawTo(tip);
      if (!scene.isActive && tip === to) run(false);
    };
    const run = (on: boolean) => {
      if (on === running) return;
      running = on;
      if (on) gsap.ticker.add(render);
      else gsap.ticker.remove(render);
    };

    ScrollTrigger.addEventListener('refreshInit', measure);
    const scene = ScrollTrigger.create({
      trigger: work,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: () => run(true),
      onRefresh: () => run(true),
    });
    run(true);

    stopDrawing = () => {
      run(false);
      scene.kill();
      ScrollTrigger.removeEventListener('refreshInit', measure);
      drawTo(Infinity);
    };
  };

  return {
    route,
    start,
    stop() {
      stopDrawing?.();
      stopDrawing = null;
    },
  };
}
