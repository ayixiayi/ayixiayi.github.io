// Run after npm run build. Supply the URL of the running preview server.
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1536, height: 940 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  });
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:4321/');
  await page.locator('motion-viewer.ready canvas').waitFor({ timeout: 15000 });
  for (const wide of [false, true]) {
    await page.setViewportSize({ width: wide ? 1500 : 880, height: 940 });
    await page.waitForFunction((wide) => {
      const c = document.querySelector('motion-viewer canvas');
      const splitView = c.width / c.height > 3;
      return splitView === wide;
    }, wide);
    for (const view of ['iso', 'front', 'top']) {
      const picture = await page
        .locator('motion-viewer')
        .evaluate((viewer, view) => {
          viewer.querySelector('[data-camera="' + view + '"]').click();
          return viewer.querySelector('canvas').toDataURL('image/webp', 0.93);
        }, view);
      if (!picture.startsWith('data:image/webp;base64,'))
        throw Error('WebP unavailable.');
      const frame = Buffer.from(picture.split(',')[1], 'base64');
      if (frame.length < 8000) throw Error('Empty frame');
      await writeFile(
        new URL(
          '../public/images/arm-' + (wide ? 'wide-' : '') + view + '.webp',
          import.meta.url,
        ),
        frame,
      );
      console.log(wide, view, frame.length);
    }
  }
} finally {
  await browser.close();
}
