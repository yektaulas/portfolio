// node tests/hero-behaviour.mjs  Behaviour that screenshots do not show. Needs `npm run preview`.
import { chromium } from 'playwright';

const url = 'http://localhost:4173/portfolio/';
const browser = await chromium.launch({ channel: 'chrome' });
const state = () => {
  const dock = document.querySelector('[data-dock]');
  return {
    live: document.documentElement.classList.contains('is-live'),
    y: Math.round(scrollY),
    flying: dock.classList.contains('is-flying'),
    caption: document.querySelector('.project-racon360 .project-text').style.opacity,
    workTop: Math.round(document.querySelector('#work').getBoundingClientRect().top),
    servicesTop: Math.round(document.querySelector('#services').getBoundingClientRect().top),
    focus: document.activeElement.id || document.activeElement.textContent.trim().slice(0, 20),
  };
};
const open = async (options = {}, path = '', wait = 1500) => {
  const context = await browser.newContext({ viewport: { width: 1200, height: 550 }, ...options });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.frames_ = 0;
    const toggle = DOMTokenList.prototype.toggle;
    DOMTokenList.prototype.toggle = function (name, ...rest) {
      if (name === 'is-open') window.frames_++;
      return toggle.call(this, name, ...rest);
    };
  });
  await page.goto(url + path);
  await page.waitForTimeout(wait);
  return page;
};
const framesIn = (page, ms) => page.evaluate(async (t) => { const a = window.frames_; await new Promise((r) => setTimeout(r, t)); return window.frames_ - a; }, ms);
const cases = {
  async 'reduced motion'() {
    const page = await open({ reducedMotion: 'reduce' });
    return { ...(await page.evaluate(state)), lenis: await page.evaluate(() => document.documentElement.classList.contains('lenis')), frames: await framesIn(page, 500), stage: await page.evaluate(() => document.querySelector('[data-track]').offsetHeight) };
  },
  async 'motion preference changes'() {
    const page = await open();
    const before = await page.evaluate(state);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(400);
    const off = await page.evaluate(state);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(400);
    return [before.live, off.live, off.flying, (await page.evaluate(state)).live];
  },
  async 'landscape phone'() {
    return (await open({ viewport: { width: 844, height: 390 } })).evaluate(state);
  },
  async 'loop stops below the hero'() {
    const page = await open();
    const during = await framesIn(page, 500);
    await page.evaluate(() => document.querySelector('#services').scrollIntoView());
    await page.waitForTimeout(1200);
    const after = await framesIn(page, 500);
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(300);
    return { during, after, back: await framesIn(page, 500) };
  },
  async 'click Work'() {
    const page = await open();
    await page.click('nav >> text=Work');
    await page.waitForTimeout(2600);
    return page.evaluate(state);
  },
  async 'click Services'() {
    const page = await open();
    await page.click('nav >> text=Services');
    await page.waitForTimeout(2600);
    return page.evaluate(state);
  },
  async 'open with #services'() {
    return (await open({}, '#services')).evaluate(state);
  },
  async 'reload further down'() {
    const page = await open();
    await page.evaluate(() => scrollTo(0, 5000));
    await page.waitForTimeout(600);
    await page.reload();
    await page.waitForTimeout(1200);
    return page.evaluate(state);
  },
  async 'Shift+Tab back to the menu'() {
    const page = await open();
    await page.evaluate(() => { document.querySelector('#work').scrollIntoView(); document.querySelector('.project-suedstadt a').focus({ preventScroll: true }); });
    await page.waitForTimeout(800);
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(900);
    return { ...(await page.evaluate(state)), opacity: await page.evaluate(() => document.querySelector('[data-foot]').style.opacity) };
  },
  async 'resize while in flight'() {
    const page = await open();
    await page.evaluate(() => scrollTo(0, 1800));
    await page.waitForTimeout(500);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(800);
    return page.evaluate(() => { const c = document.querySelector('[data-canvas]'); return { canvas: [c.width, c.height], overflow: document.documentElement.scrollWidth - innerWidth, p: +(scrollY / (innerHeight * 4)).toFixed(2), live: document.documentElement.classList.contains('is-live') }; });
  },
};
await Promise.all(Object.entries(cases).map(async ([name, run]) => console.log(name, '=>', JSON.stringify(await run().catch((e) => e.message.split('\n')[0])))));
await browser.close();
