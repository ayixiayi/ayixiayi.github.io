import { test, expect } from '@playwright/test';
import { poseAt, linkA, linkB, baseX, baseZ } from '../src/art/kinematics';

test.use({
  launchOptions: {
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  },
});

test('the arm study links to its solver, and HG-RLT links to the takeover example', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  const study = page.getByRole('group', { name: '双臂逆运动学模拟' });
  await expect(study.getByRole('link')).toHaveAttribute(
    'href',
    'https://github.com/ayixiayi/ayixiayi.github.io/blob/main/src/art/kinematics.ts',
  );
  await expect(study).not.toContainText('HG-RLT');
  await expect(
    page.locator('#hg-rlt').getByRole('link', { name: '接管回放' }),
  ).toHaveAttribute('href', '/projects/hg-rlt/#demo');
  const source = (await study.getByRole('link').boundingBox())!;
  const views = study.getByRole('group', { name: '观察视角' });
  await expect(views).toBeVisible();
  expect(source.x + source.width).toBeLessThanOrEqual(
    (await views.boundingBox())!.x,
  );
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
    const readouts = viewer.locator('.reading');
    const start = await readouts.allTextContents();
    await range.press('End');
    await expect(readouts).not.toHaveText(start);
    for (const side of [-1, 1] as const) {
      const chart = viewer.locator('[data-arm="' + side + '"]');
      const elbow = (poseAt(1, side).elbow * 180) / Math.PI;
      await expect(chart.locator('.reading')).toHaveText(
        elbow.toFixed(1) + '°',
      );
      await expect(chart.locator('.tracker')).toHaveAttribute(
        'transform',
        'translate(160 0)',
      );
    }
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
    await expect(readouts).toHaveText(start);
    await expect(viewer.getByRole('button', { name: '斜视' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

test('resizing from split views to a shared scene preserves the playhead and camera', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1120, height: 800 });
  await page.goto('/');
  const viewer = page.locator('motion-viewer');
  await expect(viewer).toHaveClass(/ready/, { timeout: 15000 });
  const canvas = viewer.locator('canvas');
  const aspect = () =>
    canvas.evaluate((c: HTMLCanvasElement) => c.width / c.height);
  await expect.poll(aspect).toBeGreaterThan(4);
  await page.getByRole('link', { name: '浏览项目' }).click({ trial: true });
  const top = viewer.getByRole('button', { name: '俯视' });
  await top.click();
  const slider = viewer.getByRole('slider');
  await slider.press('Home');
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(aspect).toBeCloseTo(2, 1);
  await expect(top).toHaveAttribute('aria-pressed', 'true');
  await expect(slider).toHaveValue('0');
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
  const selected = await image.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return new URL(img.currentSrc).pathname;
  });
  expect(selected).toBe(
    page.viewportSize()!.width >= 900
      ? '/images/arm-wide-front.webp'
      : '/images/arm-front.webp',
  );
  expect(scripts.some((s) => /\/robot\.[^/]+\.js$/.test(s))).toBe(false);
});

test('the arm links reach the target throughout the simulated pick and return', () => {
  for (const side of [-1, 1] as const) {
    let worst = 0;
    for (let i = 0; i <= 200; i++) {
      const { x, z, yaw, elbow, shoulder } = poseAt(i / 200, side);
      const length =
        linkA * Math.cos(shoulder) + linkB * Math.cos(shoulder + elbow);
      const px = side * (baseX - length * Math.cos(yaw));
      const pz = baseZ - length * Math.sin(yaw);
      worst = Math.max(worst, Math.hypot(x - px, z - pz));
    }
    expect(worst).toBeLessThan(1e-8);
    expect(poseAt(1, side).elbow).toBeCloseTo(poseAt(0, side).elbow, 9);
  }
});
