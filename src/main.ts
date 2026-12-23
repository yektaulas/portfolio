import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { handleAnchors, startSmoothScroll } from './lib/scroll';
import { createHero } from './scenes/hero';
import { startScrubbed } from './scenes/scrubbed';
import { startStrings } from './scenes/strings';
import { createWire } from './scenes/wire';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarsePointer = window.matchMedia('(pointer: coarse)');
const hero = createHero();
const wire = createWire();
let stopMotion: (() => void) | null = null;

function startMotion() {
  const scroll = startSmoothScroll();
  const anchors = handleAnchors(scroll.lenis, (target, top) => (target.id === 'work' && hero.isLive ? Math.max(top, hero.end) : top));
  const stopScenes = [startStrings(), startScrubbed()];
  wire.start();
  stopMotion = () => {
    wire.stop();
    stopScenes.forEach((stop) => stop());
    anchors.stop();
    scroll.stop();
  };
  return anchors;
}

/** Starts, stops or re-measures the scenes to match the current screen and motion preference. */
function update() {
  const motion = !reducedMotion.matches;
  const pinned = motion && hero.fits();
  // The pin changes the length of the page, so it goes first.
  if (pinned !== hero.isLive) {
    if (pinned) hero.start(!coarsePointer.matches);
    else hero.stop();
  }
  if (!pinned) hero.drawAtRest();
  wire.route();

  let anchors: ReturnType<typeof startMotion> | null = null;
  if (motion && !stopMotion) anchors = startMotion();
  if (!motion && stopMotion) {
    stopMotion();
    stopMotion = null;
  }
  ScrollTrigger.refresh();
  anchors?.restoreHash();
}

let queued = 0;
const queueUpdate = () => {
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(update);
};

update();
// Fires for new widths, loaded fonts and anything else that changes the length of the page.
new ResizeObserver(queueUpdate).observe(document.body);
reducedMotion.addEventListener('change', queueUpdate);
