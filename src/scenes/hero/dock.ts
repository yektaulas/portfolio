import { ease, mix } from '../../lib/math';
import type { Picture } from './renderer';
import type { Box } from './window-path';

/**
 * Moves the one Racon360 picture between the drawn window and its slot in the project list.
 *
 * In flight the element is a fixed plane as large as the picture ever gets, moved with a
 * transform and cropped with clip-path. That gives the same crop as `object-fit: cover`
 * without a layout per frame. At rest it is an ordinary child of its slot.
 */
export class Dock {
  private plane = { w: 1, h: 1 };
  private ratio: number;
  private docked = true;

  constructor(private el: HTMLElement) {
    const image = el.querySelector('img');
    this.ratio = image ? Number(image.getAttribute('width')) / Number(image.getAttribute('height')) : 1.5;
  }

  resize(width: number, height: number) {
    const w = Math.max(width, height * this.ratio);
    this.plane = { w, h: w / this.ratio };
    if (!this.docked) this.size();
  }

  /** `settle` runs from 0 (in the window) to 1 (in the slot). `slot` is in viewport coordinates. */
  place(picture: Picture, slot: Box, height: number, settle: number) {
    if (settle >= 1) return this.rest();
    if (this.docked) {
      this.docked = false;
      this.el.classList.add('is-flying');
      this.size();
    }

    const e = ease(settle);
    const middle = (height - slot.h) / 2;
    const x = mix(picture.x, slot.x, e);
    const y = mix(picture.y, middle + (slot.y - middle) * e * e, e);
    const w = mix(picture.w, slot.w, e);
    const h = mix(picture.h, slot.h, e);

    const imageWidth = Math.max(w, h * this.ratio);
    const scale = imageWidth / this.plane.w;
    const sideCrop = (imageWidth - w) / 2;
    const bottomCrop = imageWidth / this.ratio - h;
    const { style } = this.el;
    style.transform = `translate3d(${x - sideCrop}px, ${y}px, 0) scale(${scale})`;
    style.clipPath = `inset(0 ${sideCrop / scale}px ${bottomCrop / scale}px)`;
    style.opacity = String(picture.opacity);
    style.visibility = picture.opacity > 0 ? 'visible' : 'hidden';
  }

  rest() {
    if (this.docked) return;
    this.docked = true;
    this.el.classList.remove('is-flying');
    this.el.removeAttribute('style');
  }

  private size() {
    this.el.style.width = `${this.plane.w}px`;
    this.el.style.height = `${this.plane.h}px`;
  }
}
