// Renders public/og.png from the design's own title, name and three waves.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const font = async (name) => `data:font/woff2;base64,${(await readFile(`src/assets/fonts/${name}.woff2`)).toString('base64')}`;

const line = (l) => {
  const points = [];
  for (let i = 0; i <= 640; i++) {
    const u = i / 640;
    const x = -20 + u * 1240;
    const envelope = 0.5 + 0.5 * Math.sin(u * 5.2 - 9 * 0.35 + 0.6);
    const s = Math.sin((x / 150) * Math.PI * 2 - 9 * 1.25 + (l * Math.PI * 2) / 3);
    points.push(`${x.toFixed(1)} ${(485 - (82 * envelope * Math.tanh(0.35 * s)) / Math.tanh(0.35)).toFixed(1)}`);
  }
  return `<path d="M${points.join('L')}" stroke-width="${l === 2 ? 4 : 2}" stroke-opacity="${[0.38, 0.62, 1][l]}"/>`;
};

const html = `<style>
@font-face{font-family:S;font-weight:400 600;src:url(${await font('schibsted-latin')});unicode-range:U+20-FF}
@font-face{font-family:S;font-weight:400 600;src:url(${await font('schibsted-turkish')});unicode-range:U+11E-15F}
body{margin:0;width:1200px;height:630px;background:#000;color:#fff;font-family:S;position:relative;overflow:hidden}
p{margin:0;position:absolute;left:64px;top:48px;font-size:30px;font-weight:600}
h1{margin:0;position:absolute;left:64px;top:118px;font-size:136px;line-height:.96;letter-spacing:-.05em;font-weight:500}
svg{position:absolute;inset:0}
</style><p>Yekta Ulaş Kesik</p><h1>From circuits<br>to interfaces</h1>
<svg width="1200" height="630" fill="none" stroke="#fff" stroke-linejoin="round">${[0, 1, 2].map(line).join('')}</svg>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
await browser.close();
