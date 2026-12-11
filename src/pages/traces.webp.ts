import sharp from 'sharp';

// Long exposures of two bundles of paths. One small, static texture keeps
// the background independent of WebGL and of the playback frame rate.
export async function GET() {
  const width = 2304,
    height = 992;
  let seed = 937;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const strokes: string[] = [];
  for (const side of [-1, 1]) {
    const ink = side < 0 ? '#a1ffce' : '#b7c3ff';
    const transform = side < 0 ? '' : 'translate(1440 0) scale(-1 1)';
    strokes.push(
      `<g transform="${transform}" mask="url(#ends)" fill="none" stroke="${ink}">`,
    );
    for (let i = 0; i < 54; i++) {
      const a = i / 53;
      const y = side < 0 ? 165 : 213;
      const path =
        side < 0
          ? `M-50 ${y + 170 * a} C 212 ${-50 + 285 * a} ${212 + 26 * a} ${353 - 50 * a} 459 ${330 - 63 * a} S 691 ${270 + 50 * a} 878 390`
          : `M-50 ${y - 115 * a} C 117 ${340 - 220 * a} ${210 + 78 * a} ${46 + 36 * a} 378 ${212 + 65 * a} S 528 345 962 ${393 - 134 * a}`;
      const pressure =
        0.023 + 0.11 * Math.pow(1 - a, 3) + 0.085 * Math.pow(a, 9);
      strokes.push(
        `<path stroke-width="${0.56 + random() * 0.44}" opacity="${pressure * (0.6 + random() * 0.65)}" d="${path}"/>`,
      );
      if (i === 0 || i === 53)
        strokes.push(`<path stroke-width=".66" opacity=".32" d="${path}"/>`);
    }
    strokes.push('</g>');
  }
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1440 620">
  <defs>
    <linearGradient id="rolloff" gradientUnits="userSpaceOnUse" x1="315" x2="825" y1="0" y2="0">
    <stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <mask id="ends"><rect width="1440" height="620" fill="url(#rolloff)"/></mask>
  </defs>${strokes.join('')}</svg>`;
  const raw = { width, height, channels: 3 } as const;
  const pixels = Buffer.alloc(width * height * 3);
  const gauss = (x: number, y: number) => Math.exp(-(x * x + y * y));
  for (let y = 0, k = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width,
        v = y / height;
      const mint =
        0.64 * gauss((u - 0.075) / 0.18, (v - 0.29) / 0.26) +
        0.5 * gauss((u - 0.295) / 0.26, (v - 0.53) / 0.32);
      const violet =
        0.5 * gauss((u - 0.938) / 0.21, (v - 0.28) / 0.19) +
        0.37 * gauss((u - 0.746) / 0.22, (v - 0.58) / 0.38);
      const glow = gauss((u - 0.5) / 0.32, (v - 0.75) / 0.18);
      const grain = (random() + random() - 1) * (3 + mint * 4 + violet * 4);
      pixels[k++] = 16 + mint * 3 + violet * 30 + glow * 9 + grain;
      pixels[k++] = 17 + mint * 53 + violet * 33 + glow * 16 + grain;
      pixels[k++] = 20 + mint * 40 + violet * 62 + glow * 13 + grain;
    }
  }
  const out = await sharp(pixels, { raw })
    .composite([{ input: Buffer.from(source) }])
    .webp({ quality: 88 })
    .toBuffer();
  return new Response(new Uint8Array(out), {
    headers: { 'Content-Type': 'image/webp' },
  });
}
