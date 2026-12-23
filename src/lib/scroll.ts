import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger);

/** Lenis runs on the GSAP ticker and tells ScrollTrigger about every step, so all scenes share one clock. */
export function startSmoothScroll() {
  const lenis = new Lenis({ autoRaf: false });
  const raf = (time: number) => lenis.raf(time * 1000);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  return {
    lenis,
    stop() {
      gsap.ticker.remove(raf);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    },
  };
}

/**
 * In-page links scroll through Lenis. `resolve` may move a target, and focus
 * follows the link the way it does natively.
 */
export function handleAnchors(lenis: Lenis, resolve: (target: HTMLElement, top: number) => number) {
  const topOf = (target: HTMLElement) => resolve(target, target.getBoundingClientRect().top + window.scrollY);
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const target = link && document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    history.pushState(null, '', link.hash);
    lenis.scrollTo(topOf(target));
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  };
  document.addEventListener('click', onClick);
  return {
    /** The page grows when the hero is pinned, so a link opened with a hash has to be found again. */
    restoreHash() {
      const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
      if (target) lenis.scrollTo(topOf(target), { immediate: true, force: true });
    },
    stop: () => document.removeEventListener('click', onClick),
  };
}

/**
 * Scroll range over an element's pass through the screen, like the `cover` range of a CSS view
 * timeline: 0 is its top edge at the bottom of the screen, 1 its bottom edge at the top.
 */
export function coverRange(el: Element, from: number, to: number) {
  const at = (share: number) => () => {
    const box = el.getBoundingClientRect();
    return box.top + window.scrollY - window.innerHeight + share * (window.innerHeight + box.height);
  };
  return { start: at(from), end: at(to) };
}
