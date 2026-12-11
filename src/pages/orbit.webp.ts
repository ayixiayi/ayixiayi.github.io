import sharp from 'sharp';

// A cross section through a family of light orbits. Render it at build time
// so the cover costs only one texture, including on low-power devices.
export async function GET() {
  const width = 1920,
    height = 1536;
  const pixels = Buffer.alloc(width * height * 3);
  const gaussian = (x: number) => Math.exp(-x * x);
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  let seed = 1953;
  const noise = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let y = 0, k = 0; y < height; y++) {
    const v = (y - 960) / 710;
    const edge = clamp(1 - (v - 0.04) * 3.4);
    for (let x = 0; x < width; x++) {
      const u = (x - 960) / 710;
      const r = Math.sqrt(u * u + v * v),
        a = Math.atan2(v, u);
      const d = r - 1;
      const soft = gaussian((u - 0.09) / 1.05) * gaussian((v + 0.52) / 0.78);
      const rim =
        gaussian(d / 0.205) * 0.081 +
        gaussian(d / 0.053) * 0.108 +
        gaussian(d / 0.011) * 0.115 +
        gaussian(d / 0.0033) * 0.38;
      const track = (1 - r) * 300 + Math.sin(3 * a) * 5 * (1 - r);
      const fine = Math.cos(track + Math.sin(track * 0.26) * 0.8) * 0.5 + 0.5;
      const broad = Math.sin(track * 0.21 + a * 4) * 0.5 + 0.5;
      const rings =
        clamp(-d * 205) *
          Math.exp(Math.min(0, d * 9)) *
          (0.055 +
            0.132 * fine +
            0.134 * broad +
            0.052 * Math.cos(track * 1.83)) +
        gaussian((r - 0.852 - 0.016 * Math.sin(a * 3)) / 0.043) *
          (0.074 + fine * 0.038);
      const flare =
        (0.07 * gaussian((v - 0.028) / 0.38) +
          0.2 * gaussian((v - 0.028) / 0.092) +
          0.27 * gaussian((v - 0.028) / 0.041)) *
        gaussian((u - 0.3) / 0.31);
      const h =
        (rim + rings) *
          (0.145 +
            0.71 * gaussian((u + 0.06) / 0.58) +
            0.6 * gaussian((v + 0.02) / 0.2)) +
        flare;
      const falloff = clamp((1.335 - r) * 4) * edge;
      const grain = (noise() + noise() - 1) * (3 + 11 * h);
      const C = h * falloff;
      const haze = soft * falloff;
      pixels[k++] = Math.max(
        0,
        Math.min(255, 15 + 219 * C + 130 * C * C - 5 * haze + grain),
      );
      pixels[k++] = Math.min(
        255,
        19 + 297 * C + 86 * C * C + 17 * haze + grain,
      );
      pixels[k++] = Math.min(
        255,
        18 + 270 * C + 105 * C * C + 17 * haze + grain,
      );
    }
  }
  const out = await sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: 91, smartSubsample: true })
    .toBuffer();
  return new Response(new Uint8Array(out), {
    headers: { 'Content-Type': 'image/webp' },
  });
}
