// Turns the design's originals in assets-src/ into AVIF and WebP at the widths the layout needs.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const jobs = {
  racon360: [640, 960, 1440, 1920, 2400],
  suedstadt: [480, 800, 1211],
  nahdi: [640, 960, 1280],
  reelzam: [480, 800, 1134],
  mepsan: [480, 800, 1200],
  portrait: [360, 600, 900],
};

// Racon360 is a browser screenshot: leave out the chat button and the rounded window corners at its edges.
const sources = {
  racon360: () => sharp('assets-src/Racon360.png').extract({ left: 78, top: 0, width: 2400, height: 1281 }).flatten({ background: '#1f1f22' }),
};

const out = 'src/assets/img';
await mkdir(out, { recursive: true });

await Promise.all(
  Object.entries(jobs).flatMap(([name, widths]) =>
    widths.flatMap((width) => {
      const source = sources[name]?.() ?? sharp(`assets-src/${name}.jpg`);
      const image = source.resize({ width, withoutEnlargement: true });
      return [
        image.clone().avif({ quality: 58, effort: 5 }).toFile(`${out}/${name}-${width}.avif`),
        image.clone().webp({ quality: 80 }).toFile(`${out}/${name}-${width}.webp`),
      ];
    }),
  ),
);
