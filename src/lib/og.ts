import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';

type Font = Parameters<typeof satori>[1]['fonts'][number];

const require = createRequire(import.meta.url);
const file = (path: string) => readFile(require.resolve(path));
const MAX_TITLE_CHARS = 64;

/**
 * Noto Sans SC ships as ~100 unicode-range slices. Only the slices that
 * cover a card's text are loaded, read from the same stylesheet the site uses.
 */
let slices: Promise<{ file: string; ranges: [number, number][] }[]> | undefined;
function cjkSlices() {
  if (!slices) {
    slices = file('@fontsource/noto-sans-sc/300.css')
      .then((css) =>
        [...css.toString().matchAll(/@font-face\s*{([^}]*)}/g)].map(
          ([, rule]) => {
            const fileMatch = rule.match(/url\(\.\/files\/([^)]+\.woff)\)/);
            const rangeMatch = rule.match(/unicode-range:\s*([^;]+);/);
            if (!fileMatch || !rangeMatch) {
              throw new Error(
                'Unable to parse @fontsource/noto-sans-sc @font-face rule for OG card rendering.',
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
    weight: name === 'Plex Mono' ? 400 : 300,
    style: 'normal',
  });
  const cjk = needed.map((_, index) => `Noto Sans SC ${index}`);
  const fonts = await Promise.all([
    font(
      'Noto Sans',
      '@fontsource/noto-sans-sc/files/noto-sans-sc-latin-300-normal.woff',
    ),
    font(
      'Plex Mono',
      '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff',
    ),
    ...needed.map(({ file: slice }, index) =>
      font(cjk[index], `@fontsource/noto-sans-sc/files/${slice}`),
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

// A single vector backdrop for all cards. The nested arcs diverge near the
// horizon, fading out under the text even when the title spills onto line two.
function orbit() {
  const arcs = Array.from({ length: 96 }, (_, i) => {
    const t = i / 96;
    const radius = 306 - t * 100;
    const alpha = 0.03 + 0.36 * Math.exp(-8 * t) + 0.12 * Math.cos(t * 13) ** 8;
    return `<circle cx="${(916 + 58 * t * t).toFixed(1)}" cy="${(392 + 29 * t).toFixed(1)}" r="${radius.toFixed(1)}" stroke-opacity="${alpha.toFixed(3)}"/>`;
  }).join('');
  return `<defs>
    <radialGradient id="rim">
      <stop offset="0" stop-color="#15312c" stop-opacity=".3"/>
      <stop offset=".48" stop-color="#28544a" stop-opacity=".52"/>
      <stop offset=".65" stop-color="#6ca694" stop-opacity=".46"/>
      <stop offset=".684" stop-color="#bcebd9" stop-opacity=".94"/>
      <stop offset=".701" stop-color="#76b8a7" stop-opacity=".45"/>
      <stop offset=".79" stop-color="#436958" stop-opacity=".29"/>
      <stop offset="1" stop-color="#20392e" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="flare">
      <stop stop-color="#d1f6dc" stop-opacity=".92"/>
      <stop offset=".25" stop-color="#9edac6" stop-opacity=".53"/>
      <stop offset=".62" stop-color="#527d74" stop-opacity=".24"/>
      <stop offset="1" stop-color="#294841" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shade" x2="0" y2="1">
      <stop offset=".48" stop-color="#0e1211" stop-opacity="0"/>
      <stop offset=".73" stop-color="#0e1211" stop-opacity=".47"/>
      <stop offset="1" stop-color="#0e1211"/>
    </linearGradient>
    <linearGradient id="veil">
      <stop offset=".29" stop-color="#0e1211"/>
      <stop offset=".56" stop-color="#0e1211" stop-opacity=".74"/>
      <stop offset=".74" stop-color="#0e1211" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#0e1211"/>
  <circle cx="916" cy="392" r="447" fill="url(#rim)"/>
  <g fill="none" stroke="#caf8e4">
    <circle cx="916" cy="392" r="306" stroke-width="2" opacity=".63"/>
    ${arcs}
  </g>
  <rect width="1200" height="630" fill="url(#shade)"/>
  <ellipse cx="932" cy="448" rx="276" ry="197" fill="url(#flare)" opacity=".65"/>
  <ellipse cx="932" cy="448" rx="403" ry="62" fill="url(#flare)"/>
  <rect width="1200" height="630" fill="url(#veil)"/>
  <path d="M72 0V630 M336 0V630 M600 0V630 M864 0V630 M1128 0V630" stroke="#b2cabb" opacity=".22" stroke-dasharray="1 7"/> `;
}

const backdrop = orbit();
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
  const { fonts, cjk } = await fontsFor(displayTitle + caption + section);
  const displayFamily = fontStack('Noto Sans', cjk);
  const monoFamily = fontStack('Plex Mono', cjk);
  const card = h(
    'div',
    {
      width: 1200,
      height: 630,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      color: '#f1f4f2',
      fontFamily: displayFamily,
      fontWeight: 300,
      paddingLeft: 72,
    },
    h(
      'div',
      {
        display: 'flex',
        marginLeft: 28,
        marginBottom: 24,
        fontFamily: monoFamily,
        fontWeight: 400,
        fontSize: 19,
        color: '#abd8ba',
        letterSpacing: 1.1,
      },
      home ? 'SJTU  /  AUTOMATION' : 'ayixiayi  /  ' + section,
    ),
    h(
      'div',
      {
        width: 730,
        borderLeft: '2px solid #abd8ba',
        paddingLeft: 26,
        fontSize: size,
        lineHeight: 1.24,
        letterSpacing: home ? '-0.055em' : '-0.025em',
        textWrap: 'balance',
        overflowWrap: 'anywhere',
      },
      displayTitle,
    ),
    h(
      'div',
      {
        marginTop: 26,
        marginLeft: 28,
        width: 640,
        textWrap: 'balance',
        overflowWrap: 'anywhere',
        color: '#c9d4cf',
        fontSize: home ? 34 : 26,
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
