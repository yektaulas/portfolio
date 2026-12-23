import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { find } from '../../lib/dom';
import { clamp } from '../../lib/math';
import { Dock } from './dock';
import { HeroRenderer } from './renderer';
import { textAt, type Pointer } from './wave';

const MIN_HEIGHT = 420;
const MIN_GAP = 120;
const REST_TIME = 9;

const elements = () => ({
  track: find<HTMLElement>('[data-track]'),
  stage: find<HTMLElement>('[data-stage]'),
  top: find<HTMLElement>('[data-top]'),
  foot: find<HTMLElement>('[data-foot]'),
  slot: find<HTMLElement>('[data-shot]'),
  dock: find<HTMLElement>('[data-dock]'),
  caption: find<HTMLElement>('[data-shot] + .project-text'),
});

export type Hero = ReturnType<typeof createHero>;

export function createHero() {
  const el = elements();
  const renderer = new HeroRenderer(find<HTMLCanvasElement>('[data-canvas]'));
  const dock = new Dock(el.dock);
  let stopLive: (() => void) | null = null;
  let endOfScene = 0;

  const resize = () =>
    renderer.resize(el.stage.clientWidth, el.stage.clientHeight, { top: el.top.offsetHeight, bottom: el.foot.offsetTop });

  /** Pinning needs a screen that holds the title, the wave and the text at once. */
  const fits = () => {
    const probe = document.createElement('div');
    probe.className = 'viewport-probe';
    document.body.append(probe);
    const height = probe.offsetHeight;
    probe.remove();
    return height > MIN_HEIGHT && el.top.offsetHeight + MIN_GAP + el.foot.offsetHeight <= height;
  };

  /** Everything in its finished place: the wave is still and the picture sits in the list. */
  const drawAtRest = () => {
    resize();
    renderer.draw(0, REST_TIME, { x: 0, strength: 0 });
  };

  const start = (smoothedByLenis: boolean) => {
    document.documentElement.classList.add('is-live');
    const slot = { x: 0, y: 0, w: 1, h: 1 };
    const range = { pinEnd: 0, settleEnd: 0, captionEnd: 0 };
    const pointer: Pointer = { x: -999, strength: 0 };
    let hovering = 0;
    let p = 0;
    let settle = 0;
    let caption = 0;
    let elapsed = 0;
    let running = false;
    // Lenis already smooths the wheel; touch scrolling is raw and gets the design's own follow.
    const followPin = smoothedByLenis ? 0.6 : 0.86;
    const followSettle = smoothedByLenis ? 0.5 : 0.8;

    const measure = () => {
      resize();
      const { width, height } = renderer;
      dock.resize(width, height);
      const box = el.slot.getBoundingClientRect();
      Object.assign(slot, { x: box.left, y: box.top + window.scrollY, w: box.width, h: box.height });
      const pinEnd = el.track.offsetTop + el.track.offsetHeight - height;
      // From here the slot still has to travel this far to reach the middle of the screen.
      const reach = slot.y - pinEnd - (height - slot.h) / 2;
      range.pinEnd = pinEnd;
      range.settleEnd = pinEnd + reach * 0.94;
      range.captionEnd = Math.min(range.settleEnd + height * 0.14, Math.max(range.settleEnd + 24, pinEnd + height * 0.98));
      endOfScene = range.captionEnd;
    };

    const follow = (value: number, to: number, rate: number, dt: number) => {
      const next = value + (to - value) * (1 - Math.pow(rate, dt));
      return Math.abs(to - next) < 0.0005 ? to : next;
    };

    const render = (_time: number, delta: number) => {
      const dt = clamp(delta / 16.7, 0, 3);
      elapsed += Math.min(delta, 50) / 1000;
      const settleTo = settling.progress;
      p = follow(p, pin.progress, followPin, dt);
      settle = follow(settle, settleTo, followSettle, dt);
      // The text waits until the picture has landed.
      caption = settle < 1 ? 0 : follow(caption, captioning.progress, followSettle, dt);
      pointer.strength += (hovering - pointer.strength) * (1 - Math.pow(0.92, dt));

      renderer.draw(p, elapsed, pointer);
      dock.place(renderer.picture(p), { ...slot, y: slot.y - window.scrollY }, renderer.height, settle);

      const text = textAt(p, renderer.height);
      for (const [node, state] of [[el.top, text.top], [el.foot, text.foot]] as const) {
        node.style.opacity = String(state.opacity);
        node.style.transform = `translateY(${state.y}px)`;
        node.style.pointerEvents = state.opacity < 0.05 ? 'none' : '';
      }
      el.caption.style.opacity = String(caption);
      el.track.classList.toggle('is-open', p >= 0.92);

      if (!scene.isActive && p === pin.progress && settle === settleTo && (settle < 1 || caption === captioning.progress)) run(false);
    };

    const run = (on: boolean) => {
      if (on === running) return;
      running = on;
      if (on) gsap.ticker.add(render);
      else gsap.ticker.remove(render);
    };

    measure();
    ScrollTrigger.addEventListener('refreshInit', measure);
    const pin = ScrollTrigger.create({ start: () => el.track.offsetTop, end: () => range.pinEnd });
    const settling = ScrollTrigger.create({ start: () => range.pinEnd, end: () => range.settleEnd });
    const captioning = ScrollTrigger.create({ start: () => range.settleEnd, end: () => range.captionEnd });
    const scene = ScrollTrigger.create({
      start: -1,
      end: () => Math.max(range.captionEnd, range.pinEnd + renderer.height),
      onToggle: (self) => self.isActive && run(true),
      onRefresh: () => run(true),
    });

    // Opening the page further down must not replay the whole hero.
    p = pin.progress;
    settle = settling.progress;
    caption = captioning.progress;
    run(true);

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      hovering = 1;
    };
    const onLeave = () => (hovering = 0);
    // The faded links stay in the tab order, so bring them back into view when they get focus.
    const onFocus = (event: FocusEvent) => {
      if (pin.progress > 0.02 && (event.target as Element).matches(':focus-visible')) window.scrollTo(0, 0);
    };
    el.stage.addEventListener('pointermove', onMove);
    el.stage.addEventListener('pointerleave', onLeave);
    el.stage.addEventListener('focusin', onFocus);

    stopLive = () => {
      run(false);
      [pin, settling, captioning, scene].forEach((trigger) => trigger.kill());
      ScrollTrigger.removeEventListener('refreshInit', measure);
      el.stage.removeEventListener('pointermove', onMove);
      el.stage.removeEventListener('pointerleave', onLeave);
      el.stage.removeEventListener('focusin', onFocus);
      dock.rest();
      [el.top, el.foot, el.caption].forEach((node) => node.removeAttribute('style'));
      el.track.classList.remove('is-open');
      document.documentElement.classList.remove('is-live');
    };
  };

  return {
    fits,
    drawAtRest,
    start,
    stop() {
      stopLive?.();
      stopLive = null;
    },
    get isLive() {
      return stopLive !== null;
    },
    /** Scroll position where the picture and its text are in place. */
    get end() {
      return endOfScene;
    },
  };
}
