// node tests/landing-pixels.mjs <width> <height>  Compares the picture just before and after it lands in its slot.
import { chromium } from 'playwright';
import sharp from 'sharp';

const [width, height] = process.argv.slice(2, 4).map(Number);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height } });
await page.goto('http://localhost:4173/portfolio/');
await page.waitForTimeout(1000);
const isFlying = () => page.evaluate(() => document.querySelector('[data-dock]').classList.contains('is-flying'));
const go = async (y) => {
  await page.evaluate((top) => scrollTo(0, top), y);
  await page.waitForTimeout(350);
};
let [low, high] = await page.evaluate(() => {
  const t = document.querySelector('[data-track]').offsetHeight;
  return [t - innerHeight, t + innerHeight];
});
// Find the last scroll position in flight and the first one at rest.
while (high - low > 1) {
  const middle = Math.floor((low + high) / 2);
  await go(middle);
  if (await isFlying()) low = middle;
  else high = middle;
}
const grab = async (y) => {
  await go(y);
  const clip = await page.evaluate(() => {
    const r = document.querySelector('[data-shot]').getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  return sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
};
const [before, after] = [await grab(low), await grab(high)];
let sum = 0;
let far = 0;
const n = Math.min(before.length, after.length);
for (let i = 0; i < n; i++) {
  const d = Math.abs(before[i] - after[i]);
  sum += d;
  if (d > 48) far++;
}
console.log(`${width}x${height} lands at ${high}, size equal: ${before.length === after.length}, mean difference ${(sum / n).toFixed(2)} of 255, strongly different ${((far / n) * 100).toFixed(2)}%`);
await browser.close();
