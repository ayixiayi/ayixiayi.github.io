import sharp from 'sharp';
import { createNoise, DEFAULT_SEED } from '../art/landscape';

// Far to near. The valley keeps the sky open behind project descriptions.
const ridges = [
  [
    0.286, 0.311, 0.414, 0.41, 0.472, 0.493, 0.496, 0.501, 0.48, 0.47, 0.42,
    0.32, 0.245,
  ],
  [
    0.375, 0.395, 0.486, 0.5, 0.53, 0.57, 0.617, 0.538, 0.45, 0.436, 0.46,
    0.485, 0.464,
  ],
  [
    0.462, 0.533, 0.55, 0.522, 0.619, 0.678, 0.683, 0.645, 0.57, 0.578, 0.554,
    0.447, 0.506,
  ],
  [
    0.484, 0.558, 0.635, 0.662, 0.65, 0.693, 0.729, 0.683, 0.683, 0.66, 0.6,
    0.607, 0.582,
  ],
  [
    0.585, 0.697, 0.724, 0.718, 0.711, 0.778, 0.817, 0.794, 0.749, 0.689, 0.698,
    0.614, 0.614,
  ],
];
const bell = (d: number) => Math.exp(-d * d);

export async function GET() {
  const width = 2000,
    height = 800;
  const noise = createNoise(DEFAULT_SEED, 8, 0.55);
  const pixels = Buffer.alloc(width * height * 4);
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const skyline = ridges.map((ridge, layer) => {
      const z = u * (ridge.length - 1);
      const i = Math.floor(z);
      const base = ridge[i] + (ridge[i + 1] - ridge[i]) * (z - i);
      const relief =
        (noise(26 * u + 1, layer * 9) - 0.55) * (0.19 - 0.018 * layer);
      return base + relief;
    });
    for (let y = 0; y < height; y++) {
      const v = y / height;
      let ink = 0;
      for (let j = 0; j < skyline.length; j++) {
        const depth = v - skyline[j];
        if (depth < 0) continue;
        // Successive layers obscure distant slopes and dissolve into mist.
        const mist = bell(depth / (0.137 - j * 0.01));
        ink = ink * 0.49 + (0.48 + 0.52 * mist) * (0.072 + j * 0.021);
      }
      if (!ink) continue;
      const k = (y * width + x) * 4;
      pixels[k] = 17;
      pixels[k + 1] = 94;
      pixels[k + 2] = 87;
      pixels[k + 3] = Math.round(255 * ink * (1 - bell((1 - v) / 0.16)));
    }
  }
  const data = await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ alphaQuality: 65, effort: 5 })
    .toBuffer();
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': 'image/webp' },
  });
}
