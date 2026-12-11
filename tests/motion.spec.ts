import { test, expect } from '@playwright/test';

test.use({
  launchOptions: {
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  },
});
test.describe('interactive arm model', () => {
  test('reduced motion waits for input, and playback, camera and reset remain usable', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const viewer = page.locator('motion-viewer');
    await expect(viewer).toHaveClass(/ready/, { timeout: 15000 });
    const range = viewer.getByRole('slider', { name: '动作进度' });
    const play = viewer.getByRole('button', { name: '播放动画' });
    await expect(range).toHaveValue('260');
    await expect(play).toBeVisible();
    await range.press('End');
    await expect(range).toHaveAttribute('aria-valuetext', '8.0 秒，共 8 秒');
    const top = viewer.getByRole('button', { name: '俯视' });
    await top.click();
    await expect(top).toHaveAttribute('aria-pressed', 'true');
    await play.click();
    await expect(range).not.toHaveValue('1000');
    await viewer.getByRole('button', { name: '暂停动画' }).click();
    await viewer.getByRole('button', { name: '复位视角与进度' }).click();
    await expect(play).toBeVisible();
    await expect(range).toHaveValue('260');
    await expect(viewer.getByRole('button', { name: '斜视' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

test('without WebGL, camera presets still work without loading the renderer', async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'WebGL2RenderingContext', {
      value: undefined,
    });
  });
  await page.goto('/');
  const viewer = page.locator('motion-viewer');
  await viewer.getByRole('button', { name: '正视' }).click();
  await expect(viewer.getByRole('slider')).toHaveCount(0);
  const image = viewer.getByRole('img');
  await expect(image).toHaveAttribute('src', '/images/arm-front.webp');
  await image.evaluate((img: HTMLImageElement) => img.decode());
  expect(scripts.some((s) => /\/robot\.[^/]+\.js$/.test(s))).toBe(false);
});
