// node tests/hero-pointer.mjs  Swing of the wave near the pointer, with and without a mouse.
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome' });
const swing = async (hover) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:4173/portfolio/');
  await page.waitForTimeout(2200);
  if (hover) await page.mouse.move(720, 560);
  await page.waitForTimeout(1000);
  return page.evaluate(async () => {
    const context = document.querySelector('[data-canvas]').getContext('2d');
    let total = 0;
    for (let f = 0; f < 240; f++) {
      await new Promise(requestAnimationFrame);
      const { data, height } = context.getImageData(720, 0, 1, 900);
      const rows = [];
      for (let y = 0; y < height; y++) if (data[y * 4 + 3] > 8) rows.push(y);
      total += rows.at(-1) - rows[0];
    }
    return +(total / 240).toFixed(1);
  });
};
const [without, withMouse] = await Promise.all([swing(false), swing(true)]);
console.log(`mean height of the wave at the pointer: ${without}px without mouse, ${withMouse}px with mouse`);
await browser.close();
