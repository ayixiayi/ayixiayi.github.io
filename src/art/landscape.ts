export const DEFAULT_SEED = 1847;

export type LandscapeOptions = {
  seed: number;
  width: number;
  height: number;
  frameBudgetMs?: number;
  onProgress?: (done: number) => void;
  onComplete?: () => void;
  onError?: (error: unknown) => void;
};

export type LandscapeHandle = {
  remove: () => void;
};

type RGB = [number, number, number];

// Numerical Recipes 32-bit LCG, for stable seeded compositions.
const LCG_M = 4294967296;
const LCG_A = 1664525;
const LCG_C = 1013904223;

function createLcg(seed: number) {
  let z = seed >>> 0;
  return () => {
    z = (LCG_A * z + LCG_C) % LCG_M;
    return z / LCG_M;
  };
}

const PERLIN_YWRAPB = 4;
const PERLIN_YWRAP = 1 << PERLIN_YWRAPB;
const PERLIN_ZWRAPB = 8;
const PERLIN_ZWRAP = 1 << PERLIN_ZWRAPB;
const PERLIN_SIZE = 4095;

const scaledCosine = (i: number) => 0.5 * (1 - Math.cos(i * Math.PI));

export function createNoise(seed: number, octaves = 3, falloff = 0.5) {
  const next = createLcg(seed);
  const perlin = new Float64Array(PERLIN_SIZE + 1);
  for (let i = 0; i <= PERLIN_SIZE; i++) perlin[i] = next();
  return (x: number, y = 0, z = 0): number => {
    if (x < 0) x = -x;
    if (y < 0) y = -y;
    if (z < 0) z = -z;
    let xi = Math.floor(x);
    let yi = Math.floor(y);
    let zi = Math.floor(z);
    let xf = x - xi;
    let yf = y - yi;
    let zf = z - zi;
    let r = 0;
    let ampl = 0.5;
    for (let o = 0; o < octaves; o++) {
      let of = xi + (yi << PERLIN_YWRAPB) + (zi << PERLIN_ZWRAPB);
      const rxf = scaledCosine(xf);
      const ryf = scaledCosine(yf);
      let n1 = perlin[of & PERLIN_SIZE];
      n1 += rxf * (perlin[(of + 1) & PERLIN_SIZE] - n1);
      let n2 = perlin[(of + PERLIN_YWRAP) & PERLIN_SIZE];
      n2 += rxf * (perlin[(of + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n2);
      n1 += ryf * (n2 - n1);
      of += PERLIN_ZWRAP;
      n2 = perlin[of & PERLIN_SIZE];
      n2 += rxf * (perlin[(of + 1) & PERLIN_SIZE] - n2);
      let n3 = perlin[(of + PERLIN_YWRAP) & PERLIN_SIZE];
      n3 += rxf * (perlin[(of + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n3);
      n2 += ryf * (n3 - n2);
      n1 += scaledCosine(zf) * (n2 - n1);
      r += n1 * ampl;
      ampl *= falloff;
      xi <<= 1;
      xf *= 2;
      yi <<= 1;
      yf *= 2;
      zi <<= 1;
      zf *= 2;
      if (xf >= 1) {
        xi++;
        xf--;
      }
      if (yf >= 1) {
        yi++;
        yf--;
      }
      if (zf >= 1) {
        zi++;
        zf--;
      }
    }
    return r;
  };
}

/** An original, finite painting rendered directly on Canvas 2D. All geometry uses a 1600 × 1000 design space. */
export function renderLandscape(
  host: HTMLElement,
  options: LandscapeOptions,
): LandscapeHandle {
  const W = 1600;
  const H = 1000;

  const budget = options.frameBudgetMs ?? 11;

  let stopped = false;
  let frameId = 0;
  let canvas: HTMLCanvasElement | undefined;

  const remove = () => {
    stopped = true;
    if (frameId) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
    canvas?.remove();
    canvas = undefined;
  };

  try {
    canvas = document.createElement('canvas');
    canvas.width = options.width;
    canvas.height = options.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Unable to acquire 2D canvas context.');
    host.append(canvas);

    const nextRand = createLcg(options.seed);
    const random = (min?: number, max?: number): number => {
      const rand = nextRand();
      if (min === undefined) return rand;
      if (max === undefined) return rand * min;
      return min > max ? rand * (min - max) + max : rand * (max - min) + min;
    };
    let hasGaussian = false;
    let cachedGaussian = 0;
    const randomGaussian = (mean = 0, sd = 1): number => {
      let y1: number;
      if (hasGaussian) {
        y1 = cachedGaussian;
        hasGaussian = false;
      } else {
        let x1: number;
        let x2: number;
        let w: number;
        do {
          x1 = random(2) - 1;
          x2 = random(2) - 1;
          w = x1 * x1 + x2 * x2;
        } while (w >= 1);
        w = Math.sqrt((-2 * Math.log(w)) / w);
        y1 = x1 * w;
        cachedGaussian = x2 * w;
        hasGaussian = true;
      }
      return y1 * sd + mean;
    };
    const noise = createNoise(options.seed, 3, 0.5);

    const mix = (a: RGB, b: RGB, t: number): RGB => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    const shade = (c: RGB, amount: number): RGB => [
      c[0] + amount * 0.92,
      c[1] + amount * 0.97,
      c[2] + amount,
    ];
    const rgba = (c: RGB, alpha: number) =>
      `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
    const bell = (x: number, center: number, spread: number) =>
      Math.exp(-(((x - center) / spread) ** 2));
    const clamp = (v: number, lo: number, hi: number) =>
      Math.min(hi, Math.max(lo, v));

    // One shared geography keeps the light, architecture and ridges connected.
    const valleyX = random(500, 1100);
    const valleyWidth = random(220, 405);
    const horizon = random(317, 438);
    // The fourth draw chooses the pigments, independently of the landforms.
    const palettes: [RGB, RGB, RGB, RGB][] = [
      [
        [39, 59, 80],
        [228, 222, 199],
        [141, 163, 173],
        [14, 32, 39],
      ],
      [
        [56, 77, 86],
        [224, 232, 220],
        [176, 198, 186],
        [16, 40, 42],
      ],
      [
        [98, 111, 130],
        [228, 221, 228],
        [181, 178, 198],
        [35, 39, 59],
      ],
      [
        [81, 68, 90],
        [245, 202, 155],
        [195, 162, 147],
        [35, 31, 47],
      ],
      [
        [6, 15, 37],
        [84, 114, 154],
        [32, 61, 99],
        [6, 15, 29],
      ],
      [
        [53, 64, 77],
        [183, 199, 208],
        [118, 142, 169],
        [17, 33, 51],
      ],
    ];
    // Keep the cold slate light rarer than the five other skies.
    const skyTone = random();
    const slate = palettes.length - 1;
    const [zenith, daylight, haze, deep] =
      palettes[skyTone < 0.9 ? Math.floor((skyTone / 0.9) * slate) : slate];
    const lightX = valleyX + 70;
    const lightY = horizon - 55;
    const relief = random(0.75, 1.24);
    const roughness = createNoise(options.seed ^ 773, 6, 0.58);
    context.fillStyle = 'rgb(46,61,65)';
    context.fillRect(0, 0, options.width, options.height);

    const jobs: (() => void)[] = [];
    let cursor = 0;

    // Small fixed work units preserve random-call order regardless of frame timing.
    const marks = (
      count: number,
      paint: (c: CanvasRenderingContext2D) => void,
    ) => {
      for (let start = 0; start < count; start += 320) {
        const size = Math.min(320, count - start);
        jobs.push(() => {
          context.lineCap = 'round';
          context.lineJoin = 'round';
          for (let i = 0; i < size; i++) paint(context);
        });
      }
    };

    const sky = () => {
      jobs.push(() => {
        const fall = context.createLinearGradient(0, 0, 0, horizon + 130);
        fall.addColorStop(0, rgba(zenith, 1));
        fall.addColorStop(0.73, rgba(mix(daylight, haze, 0.41), 1));
        fall.addColorStop(1, rgba(haze, 1));
        context.fillStyle = fall;
        context.fillRect(0, 0, W, horizon + 130);
        const glow = context.createRadialGradient(
          lightX,
          lightY,
          0,
          lightX,
          lightY,
          610,
        );
        glow.addColorStop(0, rgba(daylight, 0.99));
        glow.addColorStop(1, rgba(daylight, 0));
        context.fillStyle = glow;
        context.fillRect(0, 0, W, horizon + 130);
      });
      // Broken, wind-sheared clouds. The same field determines the long
      // washes and the fine highlights at the trailing edges.
      for (const scale of [1, 0.24])
        marks(6900, (c) => {
          const x = random(-120, W);
          const y = random(0, horizon);
          const vapour = roughness(
            x * 0.0022,
            y * 0.013 + noise(x * 0.0025, y * 0.007) * 2.3,
          );
          const light = bell(x, lightX, 560) * bell(y, lightY, 210);
          const weight = clamp((vapour - 0.46) * 5, 0, 1);
          if (!weight) return;
          c.strokeStyle = rgba(
            mix(
              zenith,
              daylight,
              clamp(
                (y / horizon) * 0.67 + light * 0.49 + (vapour - 0.64) * 2.2,
                0,
                1,
              ),
            ),
            weight * random(0.03, 0.17),
          );
          c.lineWidth = random(2, 12) * scale;
          const dx = random(18, 121) * scale;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + dx, y + (noise(x * 0.008, y * 0.01) - 0.4) * dx * 0.23);
          c.stroke();
        });
    };

    const ridge = (
      layer: number,
      base: number,
      color: RGB,
      strokes: number,
    ) => {
      const heights: number[] = [];
      for (let x = 0; x <= W; x += 2) {
        const valley = bell(x, valleyX - layer * 18, valleyWidth + layer * 18);
        const massif = 0.5 + noise(x * 0.0021, layer * 5.7) * 0.8;
        // Ridged noise gives summits and saddles; a slower field decides which
        // stretches rise into peaks and which stay as rounded shoulders.
        const fold = noise(x * 0.0048, layer * 11.3) * 2 - 1;
        const crest = 1 - Math.sqrt(fold * fold + 0.006);
        const lift = clamp((noise(x * 0.0017, layer * 2.9) - 0.35) * 2.4, 0, 1);
        const crag =
          (roughness(x * 0.007, layer * 11.41 + 43) - 0.54) * (46 + layer * 5) +
          (noise(x * 0.024, layer * 8.1) - 0.5) * 11 +
          (noise(x * 0.08, layer * 3.3) - 0.5) * 3;
        const spur = layer === 2 ? bell(x, valleyX + 70, 125) * 88 : 0;
        heights.push(
          base -
            (1 - valley) *
              (layer < 3 ? relief : 0.72) *
              (massif * (120 + layer * 20) +
                crest ** 4 * lift * (95 + layer * 10)) +
            crag * (layer === 2 ? 0.66 : 1.1) -
            spur,
        );
      }
      const at = (x: number) =>
        heights[Math.min(heights.length - 1, Math.max(0, Math.floor(x / 2)))];
      const slopeAt = (x: number) =>
        clamp((at(x + 12) - at(x - 12)) / 24, -2, 2);
      // Faces turned toward the far light catch it; the others fall into shadow.
      const facing = (x: number) =>
        clamp(
          ((slopeAt(x) * (lightX - x)) / (Math.abs(lightX - x) + 160)) * 1.4,
          -1,
          1,
        );
      // Aerial perspective: far ranges dissolve into the haze.
      const air = Math.max(0, 0.46 - layer * 0.085);
      const pigment = mix(mix(color, deep, 0.55), haze, air * 1.44);
      const top = Math.min(...heights);
      const foot = base + 200;

      jobs.push(() => {
        context.save();
        context.beginPath();
        context.moveTo(0, H);
        heights.forEach((y, i) => context.lineTo(i * 2, y));
        context.lineTo(W, H);
        context.closePath();
        context.clip();
        // Tone: crests hold the light, the foot of each range sinks into mist.
        const tone = context.createLinearGradient(0, top, 0, foot);
        tone.addColorStop(0, rgba(shade(pigment, -6), 1));
        tone.addColorStop(0.5, rgba(mix(pigment, haze, 0.21), 1));
        tone.addColorStop(1, rgba(mix(pigment, haze, 0.9 - layer * 0.115), 1));
        context.fillStyle = tone;
        context.fillRect(0, top - 2, W, H - top + 2);
        // Planes of light and shadow, washed in narrow overlapping columns.
        for (let x = 0; x < W; x += 3) {
          const light = facing(x + 1.5);
          const near = 0.45 + bell(x, lightX, 520) * 0.55;
          const y = at(x);
          const depth = 150 + layer * 18;
          const wash = context.createLinearGradient(0, y, 0, y + depth);
          const colour = light > 0 ? [206, 214, 214] : [14, 22, 28];
          const strength = Math.abs(light) * near * (light > 0 ? 0.16 : 0.2);
          wash.addColorStop(0, `rgba(${colour},${strength})`);
          wash.addColorStop(1, `rgba(${colour},0)`);
          context.fillStyle = wash;
          context.fillRect(x, y - 2, 3, depth);
        }
        const lamp = context.createRadialGradient(
          lightX,
          lightY,
          0,
          lightX,
          lightY,
          640,
        );
        lamp.addColorStop(0, `rgba(200,202,190,${0.2 - layer * 0.03})`);
        lamp.addColorStop(1, 'rgba(200,202,190,0)');
        context.fillStyle = lamp;
        context.fillRect(0, top - 2, W, H - top + 2);
        context.restore();
      });

      // Brushwork down the fall line: short, soft and spread over the whole face.
      marks(strokes, (c) => {
        const x = random(-20, W + 20);
        const crestY = at(x);
        const y = crestY + random() ** 1.3 * 230 + 3;
        const near = bell(x, lightX, 560);
        const grain = noise(x * 0.012, y * 0.009, layer * 4.1) - 0.5;
        const amount =
          facing(x) * (8 + near * 12) + grain * 30 - ((y - crestY) / 230) * 6;
        c.strokeStyle = rgba(shade(pigment, amount), random(0.08, 0.2));
        c.lineWidth = random(1.2, 3.6) + layer * 0.3;
        const drift = slopeAt(x) * 0.92;
        let px = x;
        let py = y;
        c.beginPath();
        c.moveTo(px, py);
        const steps = 2 + Math.floor(random(3));
        const step = random(8, 22) * (0.85 + layer * 0.1);
        for (let s = 0; s < steps; s++) {
          px += drift * step + (noise(px * 0.05, py * 0.05) - 0.5) * 6;
          py += step;
          c.lineTo(px, py);
        }
        c.stroke();
      });

      // Rim light on the crest, broken by noise and fading away from the valley.
      jobs.push(() => {
        context.lineCap = 'butt';
        const glow = mix(haze, [230, 228, 214], 0.5);
        for (let x = 0; x < W; x += 3) {
          const lit =
            Math.max(0, facing(x) + 0.2) *
            bell(x, lightX, 420) *
            clamp((noise(x * 0.03, layer * 6.6) - 0.3) * 2.5, 0, 1);
          if (lit < 0.04) continue;
          context.strokeStyle = rgba(
            glow,
            Math.min(0.55, lit * (0.6 - layer * 0.08)),
          );
          context.lineWidth = 0.8 + lit * 1.4;
          context.beginPath();
          context.moveTo(x, at(x) + 1);
          context.lineTo(x + 3, at(x + 3) + 1);
          context.stroke();
        }
      });

      // Fine tooth of the paint, following the same fall line.
      marks(Math.round(strokes * 0.6), (c) => {
        const x = random(W);
        const crestY = at(x);
        const y = crestY + random() ** 1.6 * (H - crestY);
        const grain = noise(x * 0.02, y * 0.02, layer * 7) - 0.5;
        c.strokeStyle = rgba(
          shade(pigment, grain * 26 + facing(x) * 6),
          random(0.05, 0.12),
        );
        c.lineWidth = random(0.6, 1.5);
        const length = random(3, 9);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + slopeAt(x) * length * 0.6, y + length);
        c.stroke();
      });
      if (layer >= 2 && layer < 5) {
        marks(2700, (c) => {
          const x = random(W);
          if (layer === 2 && Math.abs(x - lightX) < 102) return;
          const y = at(x) + random(0, layer * 9);
          const h =
            (layer - 1) * random(1, 6) * (noise(x * 0.024, layer * 17) * 1.9);
          c.fillStyle = rgba(shade(pigment, random(-16, 5)), random(0.5, 0.92));
          c.beginPath();
          c.moveTo(x - h * 0.19, y);
          c.lineTo(x, y - h);
          c.lineTo(x + h * 0.17, y);
          c.fill();
        });
      }
      return at;
    };

    // Mist pools in the valley below each range and separates it from the next.
    const fog = (y: number, strength: number) => {
      jobs.push(() => {
        const band = context.createLinearGradient(0, y - 90, 0, y + 70);
        band.addColorStop(0, rgba(haze, 0));
        band.addColorStop(0.6, rgba(haze, strength));
        band.addColorStop(1, rgba(haze, 0));
        context.fillStyle = band;
        context.fillRect(0, y - 90, W, 160);
      });
      marks(260, (c) => {
        const x = random(-150, W);
        const wy = y + randomGaussian(0, 24);
        const veil = noise(x * 0.004, wy * 0.02);
        if (veil < 0.45) return;
        c.strokeStyle = rgba(mix(haze, [205, 212, 212], 0.3), strength * 0.22);
        c.lineWidth = random(2, 7);
        const length = random(120, 360);
        c.beginPath();
        c.moveTo(x, wy);
        c.quadraticCurveTo(
          x + length / 2,
          wy + random(-5, 5),
          x + length,
          wy + random(-2, 2),
        );
        c.stroke();
      });
    };

    // The illuminated edge is a settlement strung along the contour.
    // Roofs overlap, the farther spires dissolve into the reflected light.
    const palace = (ground: (x: number) => number) => {
      jobs.push(() => {
        const x = lightX;
        const y = ground(x);
        const glow = context.createRadialGradient(x, y - 18, 0, x, y - 18, 158);
        glow.addColorStop(0, 'rgba(255,221,144,.44)');
        glow.addColorStop(1, 'rgba(244,199,129,0)');
        context.fillStyle = glow;
        context.fillRect(x - 160, y - 180, 320, 330);
        for (let row = 0; row < 3; row++) {
          for (let offset = -92; offset < 90; offset += random(2, 8)) {
            const left = x + offset,
              width = random(2.5, 11);
            const lift = bell(offset, 0, 58);
            const foot = ground(left);
            const tall = random() < 0.16;
            const top =
              foot -
              (random(2, 16) + (tall ? random(8, 36) : 2)) *
                lift *
                (1.25 - row * 0.33);
            const roof = top - random(1, tall ? 22 : 5) * lift;
            context.fillStyle = rgba(
              mix([255, 233, 169], [200, 124, 51], random()),
              random(0.63, 1),
            );
            context.fillRect(left, top, width, foot - top + 1);
            context.fillStyle = rgba([255, 237, 178], random(0.35, 1));
            context.fillRect(left, top, width * 0.38, foot - top);
            context.beginPath();
            context.moveTo(left - 1, top);
            context.lineTo(left + width * 0.48, roof);
            context.lineTo(left + width + 1, top);
            context.fillStyle = rgba(
              mix([255, 209, 107], [109, 79, 60], random()),
              0.8,
            );
            context.fill();
            context.fillStyle = '#ffefae';
            if (tall) context.fillRect(left + width * 0.48, roof - 5, 0.85, 6);
            for (let h = top + 2; h < foot; h += 5)
              context.fillRect(left + width * 0.66, h, 1.3, 2);
          }
        }
        // Break up the foundation with flecks of light on the ridge.
        for (let i = 0; i < 540; i++) {
          const dx = randomGaussian(0, 52),
            tx = x + dx;
          if (Math.abs(dx) > 113) continue;
          context.fillStyle =
            random() > 0.5 ? 'rgba(255,203,98,.78)' : 'rgba(255,247,183,.79)';
          context.fillRect(
            tx,
            ground(tx) + randomGaussian(-3, 5),
            random(0.5, 3.1),
            random(0.5, 2),
          );
        }
      });
    };

    sky();
    ridge(0, horizon, [120, 136, 146], 1100);
    fog(horizon + 42, 0.55);
    ridge(1, horizon + 65, [92, 110, 124], 1300);
    fog(horizon + 127, 0.55);
    const palaceGround = ridge(2, horizon + 138, [68, 88, 103], 1500);
    palace(palaceGround);
    fog(horizon + 207, 0.64);
    ridge(3, horizon + 236, [48, 66, 80], 1700);
    fog(horizon + 342, 0.53);
    ridge(4, horizon + 382, [33, 48, 60], 1900);

    fog(horizon + 498, 0.43);
    const front = ridge(5, horizon + 620, deep, 1800);

    // Large firs frame the valley. The branches are ragged fans with
    // tapering gaps so the silhouettes stay legible at thumbnail size.
    marks(1300, (c) => {
      const x = random(W);
      const y = front(x) + random(0, 190);
      const bank = clamp((Math.abs(x - valleyX) - 260) / 460, 0, 1);
      const h =
        (15 + random() ** 3 * 180) * bank * (0.55 + noise(x * 0.014, 9));
      if (y - h > H || h < 6) return;
      c.fillStyle = rgba(shade(deep, random(-12, 8)), random(0.78, 1));
      c.fillRect(x - h * 0.009, y - h, h * 0.018, h);
      c.beginPath();
      for (let i = 0; i < 23; i++) {
        const ratio = (i + 2) / 28;
        const reach = h * (0.019 + ratio * 0.152) * random(0.44, 1);
        const dy = y - h + ratio * h;
        for (const sign of [-1, 1]) {
          c.moveTo(x, dy - h * 0.08);
          c.lineTo(x + sign * reach, dy + reach * random(0.18, 0.66));
          c.lineTo(x + sign * reach * 0.62, dy + reach * 0.26);
          c.lineTo(x + sign * reach * 0.82, dy + reach * 0.59);
          c.lineTo(x, dy);
        }
      }
      c.fill();
    });

    // Grain belongs to the exported image, too. Work in strips, using a
    // separate deterministic stream so pixel count never shifts geometry.
    const grain = createLcg(options.seed ^ 0x69ad);
    for (let y = 0; y < options.height; y += 64) {
      jobs.push(() => {
        const strip = context.getImageData(
          0,
          y,
          options.width,
          Math.min(64, options.height - y),
        );
        const pixels = strip.data;
        for (let k = 0; k < pixels.length; k += 4) {
          const tooth = (grain() + grain() - 1) * 12;
          pixels[k] += tooth;
          pixels[k + 1] += tooth;
          pixels[k + 2] += tooth;
        }
        context.putImageData(strip, 0, y);
      });
    }

    const step = () => {
      frameId = 0;
      if (stopped || cursor >= jobs.length) return;
      try {
        context.save();
        context.scale(options.width / W, options.height / H);
        const started = performance.now();
        do {
          jobs[cursor++]();
        } while (cursor < jobs.length && performance.now() - started < budget);
        context.restore();
        options.onProgress?.(cursor / jobs.length);
        if (cursor === jobs.length) {
          stopped = true;
          options.onComplete?.();
        } else {
          frameId = requestAnimationFrame(step);
        }
      } catch (error) {
        stopped = true;
        options.onError?.(error);
      }
    };

    frameId = requestAnimationFrame(step);
  } catch (error) {
    remove();
    options.onError?.(error);
  }

  return { remove };
}
