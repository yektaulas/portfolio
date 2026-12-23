// node tests/hero-speed.mjs [hero|rest]  Frame times on an emulated phone (DPR 3, 4x slower CPU). Run it alone.
import { chromium, devices } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ ...devices['Pixel 7'] });
const page = await context.newPage();
await page.goto('http://localhost:4173/portfolio/');
await page.waitForTimeout(1500);
const cdp = await context.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const measure = (name, from, to) => page.evaluate(async ({ name, from, to }) => {
  const run = document.querySelector('[data-track]').offsetHeight - innerHeight;
  scrollTo(0, from * run);
  await new Promise((r) => setTimeout(r, 600));
  const times = [];
  let last = await new Promise(requestAnimationFrame);
  for (let i = 0; i < 240; i++) {
    scrollTo(0, run * (from + ((to - from) * i) / 240));
    const now = await new Promise(requestAnimationFrame);
    times.push(now - last);
    last = now;
  }
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b) / times.length;
  return `${name}: ${(1000 / mean).toFixed(1)} fps, 95th percentile ${times[228].toFixed(1)} ms, worst ${times[239].toFixed(1)} ms, slow frames ${times.filter((t) => t > 25).length}/240`;
}, { name, from, to });
const part = process.argv[2];
if (part !== 'rest') {
  console.log(await measure('wave at rest', 0, 0));
  console.log(await measure('wave to window', 0, 0.55));
  console.log(await measure('picture grows', 0.55, 1));
  console.log(await measure('picture lands', 1, 1.25));
}
if (part !== 'hero') {
  const length = await page.evaluate(() => (document.documentElement.scrollHeight - innerHeight) / (document.querySelector('[data-track]').offsetHeight - innerHeight));
  console.log(await measure('projects', 1.25, 1.25 + (length - 1.25) / 2));
  console.log(await measure('services to contact', 1.25 + (length - 1.25) / 2, length));
}
await browser.close();
