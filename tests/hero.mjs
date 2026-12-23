// node tests/hero.mjs <width> <height> [url]  Needs `npm run preview` on port 4173.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const [width, height] = process.argv.slice(2, 4).map(Number);
const url = process.argv[4] ?? 'http://localhost:4173/portfolio/';
const out = 'tests/output';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
const open = async () => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForTimeout(2200);
  return page;
};
// The parts do not depend on each other, so each gets its own page and they run together.
const [page, textPage, landingPage] = await Promise.all([open(), open(), open()]);

const pin = await page.evaluate(() => document.querySelector('[data-track]').offsetHeight - document.querySelector('[data-stage]').offsetHeight);
const shoot = async (name, y) => {
  await page.evaluate((top) => scrollTo(0, top), y);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/hero_${width}_${name}.png` });
};

// Any line pixel inside a text box that is still visible counts as an overlap.
if (width >= 760) await textPage.mouse.move(width * 0.7, height * 0.6);
const checkOverlap = () => textPage.evaluate(async (run) => {
  const canvas = document.querySelector('[data-canvas]');
  const context = canvas.getContext('2d');
  const texts = [...document.querySelectorAll('.site-header a, .hero h1, .hero-foot p, .hero-actions a')];
  let worst = null;
  let frames = 0;
  for (let step = 0; step <= 60; step++) {
    scrollTo(0, (run * 0.3 * step) / 60);
    for (let i = 0; i < 6; i++) {
      await new Promise(requestAnimationFrame);
      frames++;
      for (const el of texts) {
        const block = el.closest('[data-top], [data-foot]');
        const opacity = Number(block.style.opacity || 1);
        if (opacity < 0.01) continue;
        const r = el.getBoundingClientRect();
        const x = Math.max(0, r.left);
        const y = Math.max(0, r.top);
        const w = Math.min(innerWidth, r.right) - x;
        const h = Math.min(innerHeight, r.bottom) - y;
        if (w < 1 || h < 1) continue;
        const data = context.getImageData(x, y, w, h).data;
        let hits = 0;
        for (let k = 3; k < data.length; k += 4) if (data[k] > 8) hits++;
        if (hits && (!worst || hits > worst.hits)) worst = { hits, step, opacity, text: el.textContent.slice(0, 20) };
      }
    }
  }
  return { frames, worst };
}, pin);

// Scroll steadily through the landing and follow the visible box of the picture.
const checkLanding = () => landingPage.evaluate(async ({ run, vh }) => {
  const dock = document.querySelector('[data-dock]');
  const visible = () => {
    const r = dock.getBoundingClientRect();
    // CSS shortens inset(0 73px 0) to inset(0 73px), so missing values fall back to the first.
    const inset = (dock.style.clipPath.match(/[\d.e-]+(?=px)/g) ?? [0]).map(Number);
    const crop = [inset[1] ?? inset[0], inset[2] ?? inset[0]];
    const scale = dock.classList.contains('is-flying') ? r.width / dock.offsetWidth : 1;
    return [r.left + crop[0] * scale, r.top, r.width - 2 * crop[0] * scale, r.height - crop[1] * scale];
  };
  scrollTo(0, run * 0.9);
  await new Promise((r) => setTimeout(r, 700));
  let last = visible();
  let jump = 0;
  let landed = null;
  let early = 0;
  const step = vh / 90;
  for (let i = 0; i < 160; i++) {
    scrollBy(0, step);
    await new Promise(requestAnimationFrame);
    const flying = dock.classList.contains('is-flying');
    const now = visible();
    const change = Math.max(...now.map((v, k) => Math.abs(v - last[k])));
    jump = Math.max(jump, change);
    if (!flying && landed === null) landed = { frame: i, change: +change.toFixed(2) };
    if (flying) early = Math.max(early, Number(document.querySelector('.project-racon360 .project-text').style.opacity));
    last = now;
  }
  return { step: +step.toFixed(1), biggestMove: +jump.toFixed(1), landed, captionWhileFlying: early, images: dock.querySelectorAll('img').length };
}, { run: pin, vh: height });

const shootAll = async () => {
  for (const [name, f] of [['0', 0], ['1', 0.12], ['2', 0.2], ['3', 0.35], ['4', 0.5], ['5', 0.62], ['6', 0.75], ['7', 0.95]]) await shoot(name, pin * f);
  for (const [name, k] of [['8', 0.3], ['9', 0.6], ['a', 1]]) await shoot(name, pin + height * k);
};

const [overlap, landing] = await Promise.all([checkOverlap(), checkLanding(), shootAll()]);

console.log(`${width}x${height}`, JSON.stringify({ errors, pin, overlap, landing, overflow: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) }));
await browser.close();
