import gsap from 'gsap';
import { find, findAll } from '../lib/dom';
import { coverRange } from '../lib/scroll';

/** Lightest grey that keeps 3:1 contrast for large text on white. */
const PALE = '#949494';

/** Scenes that are a direct function of the scroll position. */
export function startScrubbed() {
  const context = gsap.context(() => {
    // Pictures settle from a slight zoom while they come in.
    findAll('.shot').forEach((image) => {
      const frame = image.closest('[data-shot], .portrait') ?? image;
      gsap.fromTo(image, { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { ...coverRange(frame, 0, 0.6), scrub: true } });
    });

    // About: each sentence goes from pale to black.
    findAll('.say').forEach((sentence) => {
      gsap.fromTo(sentence, { color: PALE }, { color: '#000000', ease: 'none', scrollTrigger: { ...coverRange(sentence, 0.14, 0.42), scrub: true } });
    });

    // Contact: the wire arrives first, then the ground symbol closes under it.
    const ground = find('[data-ground]');
    const [wire, ...bars] = findAll('.earth', ground);
    const hidden = { strokeDasharray: '1 1', strokeDashoffset: 1 };
    const height = () => ground.getBoundingClientRect().height;
    const top = () => ground.getBoundingClientRect().top + window.scrollY - window.innerHeight;
    gsap
      .timeline({ defaults: { ease: 'none' }, scrollTrigger: { start: top, end: () => top() + height() * 0.95, scrub: true } })
      .fromTo(wire, hidden, { strokeDashoffset: 0, duration: 0.8 })
      .fromTo(bars, hidden, { strokeDashoffset: 0, duration: 0.1, stagger: 0.1 });
  });
  return () => context.revert();
}
