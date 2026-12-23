// node tests/scenes.mjs <width> <height>  Work, Services, About and Contact at several scroll points. Needs `npm run preview`.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const [width, height] = process.argv.slice(2, 4).map(Number);
const out = 'tests/output';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
const open = async (options = {}) => {
  const page = await browser.newPage({ viewport: { width, height }, ...options });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('http://localhost:4173/portfolio/');
  await page.waitForTimeout(1200);
  return page;
};
const topOf = (page, selector) => page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, selector);
const go = async (page, y) => {
  await page.evaluate((top) => scrollTo(0, top), y);
  await page.waitForTimeout(800);
};
const shots = (page, list) => async () => {
  for (const [name, selector, offset] of list) {
    await go(page, (await topOf(page, selector)) - height * offset);
    await page.screenshot({ path: `${out}/scene_${width}_${name}.png` });
  }
};

const checks = async (page) => {
  const read = () => page.evaluate(() => {
    const scale = (s) => +new DOMMatrix(getComputedStyle(document.querySelector(s)).transform).a.toFixed(3);
    return {
      wire: [...document.querySelectorAll('[data-seg]')].filter((_, i) => i % 2 === 0).map((p) => p.style.visibility === 'hidden' ? 0 : p.style.strokeDasharray === 'none' ? 1 : +(1 - parseFloat(p.style.strokeDashoffset) / parseFloat(p.style.strokeDasharray)).toFixed(2)),
      say: [...document.querySelectorAll('.say')].map((e) => getComputedStyle(e).color.match(/\d+/)[0]),
      earth: [...document.querySelectorAll('.earth')].map((e) => +(1 - parseFloat(getComputedStyle(e).strokeDashoffset)).toFixed(2)),
      zoom: scale('.project-nahdi .shot'),
    };
  });
  const result = {};
  result.top = await read();
  await go(page, (await topOf(page, '.project-nahdi .project-media')) - height * 0.6);
  result.nahdi = await read();
  await go(page, 1e6);
  result.end = await read();
  return result;
};

const pluck = async (page) => {
  await go(page, (await topOf(page, '.service:nth-of-type(2)')) - height * 0.4);
  const box = await page.locator('.service:nth-of-type(2) [data-string]').boundingBox();
  await page.mouse.move(box.x + box.width * 0.4, box.y - 30);
  await page.mouse.move(box.x + box.width * 0.4, box.y + 28, { steps: 4 });
  await page.waitForTimeout(40);
  await page.screenshot({ path: `${out}/scene_${width}_pluck.png` });
  const path = () => page.locator('.service:nth-of-type(2) [data-string] path').getAttribute('d');
  const swinging = await path();
  await page.mouse.move(box.x + box.width * 0.4, box.y + 100);
  await page.waitForTimeout(2200);
  return { swinging: swinging.includes('Q'), rest: await path() };
};

const reduced = async (page) => page.evaluate(async () => {
  scrollTo(0, document.querySelector('#services').offsetTop);
  await new Promise((r) => setTimeout(r, 200));
  return {
    wire: [...document.querySelectorAll('[data-seg]')].every((p) => p.getAttribute('d').length > 5 && p.style.visibility !== 'hidden' && !parseFloat(p.style.strokeDashoffset)),
    say: [...document.querySelectorAll('.say')].map((e) => getComputedStyle(e).color),
    zoom: getComputedStyle(document.querySelector('.shot')).transform,
    earth: getComputedStyle(document.querySelector('.earth')).strokeDasharray,
  };
});

const [a, b, c, d, e] = await Promise.all([open(), open(), open(), open(), open({ reducedMotion: 'reduce' })]);
const [, , values, string, still] = await Promise.all([
  shots(a, [['0', '.project-suedstadt', 0.45], ['1', '.project-nahdi', 0.35], ['2', '.project-reelzam', 0.35], ['3', '.project-mepsan', 0.35]])(),
  shots(b, [['4', '#services', 0.1], ['5', '.about-inner', 0.35], ['6', '.about h2', 0.15], ['7', '.jobs', 0.6], ['8', '#contact', 0.1], ['9', '[data-ground]', 0.9], ['z', '[data-ground]', 0.2]])(),
  checks(c),
  pluck(d),
  reduced(e),
]);
const overflow = await a.evaluate(() => document.documentElement.scrollWidth - innerWidth);
console.log(`${width}x${height}`, JSON.stringify({ errors, overflow, ...values, string, still }, null, 0));
await browser.close();
