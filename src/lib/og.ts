import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';

type Font = Parameters<typeof satori>[1]['fonts'][number];

const require = createRequire(import.meta.url);
const file = (path: string) => readFile(require.resolve(path));
const MAX_TITLE_CHARS = 64;

/**
 * Noto Serif SC ships as ~100 unicode-range slices. Only the slices that
 * cover a card's text are loaded, read from the same stylesheet the site uses.
 */
let slices: Promise<{ file: string; ranges: [number, number][] }[]> | undefined;
function cjkSlices() {
  if (!slices) {
    slices = file('@fontsource/noto-serif-sc/400.css')
      .then((css) =>
        [...css.toString().matchAll(/@font-face\s*{([^}]*)}/g)].map(
          ([, rule]) => {
            const fileMatch = rule.match(/url\(\.\/files\/([^)]+\.woff)\)/);
            const rangeMatch = rule.match(/unicode-range:\s*([^;]+);/);
            if (!fileMatch || !rangeMatch) {
              throw new Error(
                'Unable to parse @fontsource/noto-serif-sc @font-face rule for OG card rendering.',
              );
            }
            return {
              file: fileMatch[1],
              ranges: rangeMatch[1].split(',').map((range) => {
                const [from, to = from] = range.trim().slice(2).split('-');
                return [parseInt(from, 16), parseInt(to, 16)] as [
                  number,
                  number,
                ];
              }),
            };
          },
        ),
      )
      .catch((error) => {
        slices = undefined;
        throw error;
      });
  }
  return slices;
}

const fontStack = (primary: string, fallbacks: string[]) =>
  [primary, ...fallbacks].join(', ');

/**
 * Satori keeps one font per name, so each slice gets its own family name and
 * the stack lists them all; every glyph then finds the slice that holds it.
 */
async function fontsFor(text: string) {
  const codes = Array.from(new Set(text), (char) =>
    char.codePointAt(0)!,
  ).filter((code) => code > 0xff);
  const needed = (await cjkSlices()).filter(({ ranges }) =>
    ranges.some(([from, to]) => codes.some((c) => c >= from && c <= to)),
  );
  const font = async (name: string, path: string): Promise<Font> => ({
    name,
    data: await file(path),
    weight: 400,
    style: 'normal',
  });
  const cjk = needed.map((_, index) => `Noto Serif SC ${index}`);
  const fonts = await Promise.all([
    font(
      'Newsreader',
      '@fontsource/newsreader/files/newsreader-latin-400-normal.woff',
    ),
    font(
      'Plex Mono',
      '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff',
    ),
    ...needed.map(({ file: slice }, index) =>
      font(cjk[index], `@fontsource/noto-serif-sc/files/${slice}`),
    ),
  ]);
  return { fonts, cjk };
}

// A minimal element builder, so the card reads as a layout rather than JSON.
const h = (
  type: string,
  style: Record<string, unknown>,
  ...children: unknown[]
) => ({
  type,
  props: {
    style,
    children: children.length === 1 ? children[0] : children,
  },
});

// Two families of smooth Bézier curves pass through a shared waypoint.
// The repeated strokes suggest a gripper's travel without implying recorded data.
function trajectories() {
  const tracks = Array.from({ length: 38 }, (_, index) => {
    const t = index / 37;
    const d = Math.round(160 * t);
    const alpha = (0.17 + 0.55 * (1 - t) ** 3 + 0.16 * t ** 6).toFixed(2);
    return `<path stroke="#a6b8ff" opacity="${alpha}" d="M410 ${452 - d}
      C575 ${558 - d} ${723 + d} ${505 - d} 823 375
      S1022 ${527 + d} 1260 ${243 - d}"/>
      <path stroke="#a4e2c0" opacity="${alpha}" d="M361 ${453 + d}
      C640 ${586 - d} ${717 - d} ${515 - d} 823 375
      S${894 + d} ${152 + d} 1014 152
      S1113 ${263 - d} 1300 ${162 - d}"/>`;
  }).join('');
  const waypoint = (
    x: number,
    y: number,
    color: string,
  ) => `<g transform="translate(${x} ${y})">
    <path d="M0 -54v108M-54 0h108" stroke="${color}" stroke-width="1" opacity=".45"/>
    <circle r="12" fill="#101114" stroke="${color}" stroke-width="1.5"/>
    <circle r="4" fill="${color}"/>
  </g>`;
  return `<defs>
    <radialGradient id="mint">
      <stop stop-color="#377963" stop-opacity=".56"/>
      <stop offset="1" stop-color="#17423d" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="periwinkle">
      <stop stop-color="#465ca0" stop-opacity=".40"/>
      <stop offset="1" stop-color="#273263" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="veil">
      <stop offset=".35" stop-color="#101114"/>
      <stop offset=".55" stop-color="#101114" stop-opacity=".88"/>
      <stop offset=".72" stop-color="#101114" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#101114"/>
  <ellipse cx="1014" cy="152" rx="340" ry="215" fill="url(#mint)"/>
  <ellipse cx="880" cy="402" rx="310" ry="162" fill="url(#periwinkle)"/>
  <path d="M823 76V546H1178M1014 77V546M740 152H1178M740 375H1178" stroke="#bac3d0" stroke-opacity=".24" stroke-dasharray="2 6" fill="none"/>
  <g fill="none" stroke-width="1.1">${tracks}</g>
  ${waypoint(823, 375, '#d6e0ff')}
  ${waypoint(1014, 152, '#c9ffe4')}
  <rect width="1200" height="630" fill="url(#veil)"/>`;
}

const backdrop = trajectories();
const truncate = (value: string, limit: number) => {
  // Skip emoji unsupported by our offline fonts instead of drawing tofu boxes.
  const chars = [
    ...value
      .replace(
        /[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]+/gu,
        ' ',
      )
      .replace(/\s+/g, ' ')
      .trim(),
  ];
  return chars.length > limit
    ? chars.slice(0, limit - 1).join('') + '…'
    : chars.join('');
};

/** Render a static PNG with the same 1200 × 630 viewport for all link types. */
export async function shareCard(title: string, meta: string, section = 'BLOG') {
  const home = section === 'HOME';
  const displayTitle = truncate(title, MAX_TITLE_CHARS) || 'ayixiayi';
  const caption = truncate(meta, 54);
  const label = home
    ? '上海交通大学'
    : 'ayixiayi  /  ' + (section === 'PROJECT' ? '项目' : '博客');
  const units = [...displayTitle].reduce(
    (sum, c) => sum + (c.charCodeAt(0) < 128 ? 0.6 : 1),
    0,
  );
  // Allow long titles to wrap while keeping shorter ones on a single line.
  const lines = Math.max(1, Math.ceil(units / 14));
  const size = home
    ? 140
    : Math.floor(
        Math.min(102, (680 * lines) / Math.max(units, 1), 208 / lines),
      );
  const { fonts, cjk } = await fontsFor(displayTitle + caption + label);
  const displayFamily = fontStack('Newsreader', cjk);
  const monoFamily = fontStack('Plex Mono', cjk);
  const card = h(
    'div',
    {
      width: 1200,
      height: 630,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      color: '#f6f2eb',
      fontFamily: displayFamily,
      fontWeight: 400,
      paddingLeft: 86,
    },
    h(
      'div',
      {
        display: 'flex',
        marginLeft: 5,
        marginBottom: 24,
        fontFamily: monoFamily,
        fontWeight: 400,
        fontSize: 24,
        color: '#a4e2c0',
        letterSpacing: 1.5,
      },
      label,
    ),
    h(
      'div',
      {
        width: 696,
        fontSize: size,
        lineHeight: 1.24,
        letterSpacing: home ? '-0.022em' : '-0.012em',
        textWrap: 'balance',
        overflowWrap: 'anywhere',
      },
      displayTitle,
    ),
    h(
      'div',
      {
        marginTop: 26,
        marginLeft: 5,
        width: 640,
        textWrap: 'balance',
        overflowWrap: 'anywhere',
        color: '#d7d4d1',
        fontSize: home ? 32 : 26,
        lineHeight: 1.48,
        letterSpacing: home ? '-0.025em' : 0,
      },
      caption,
    ),
  );
  const text = await satori(card as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts,
  });
  const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">${backdrop}${text}</svg>`;
  return new Resvg(svg).render().asPng();
}
