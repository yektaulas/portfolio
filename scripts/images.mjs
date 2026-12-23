// Turns the design's originals in assets-src/ into AVIF and WebP at the widths the layout needs.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const jobs = {
  racon360: [640, 960, 1280, 1700],
  suedstadt: [480, 800, 1211],
  nahdi: [640, 960, 1280],
  reelzam: [480, 800, 1134],
  mepsan: [480, 800, 1200],
  portrait: [360, 600, 900],
};

const out = 'src/assets/img';
await mkdir(out, { recursive: true });

await Promise.all(
  Object.entries(jobs).flatMap(([name, widths]) =>
    widths.flatMap((width) => {
      const image = sharp(`assets-src/${name}.jpg`).resize({ width, withoutEnlargement: true });
      return [
        image.clone().avif({ quality: 58, effort: 5 }).toFile(`${out}/${name}-${width}.avif`),
        image.clone().webp({ quality: 80 }).toFile(`${out}/${name}-${width}.webp`),
      ];
    }),
  ),
);
