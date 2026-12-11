import { expect, test } from '@playwright/test';

test('seed changes composition rather than only the surface texture', async ({
  page,
}) => {
  const centers: number[] = [];
  for (const seed of [2020, 1971]) {
    await page.goto(`/plates/?seed=${seed}`);
    await expect(page.locator('generative-landscape')).toHaveAttribute(
      'data-state',
      'ready',
      { timeout: 20000 },
    );
    const focalPoint = await page
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) => {
        const data = canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height).data;
        let totalX = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          // Locate the warm highlights, not blue-gray terrain or noise differences.
          if (
            data[i] > 195 &&
            data[i] - data[i + 1] > 15 &&
            data[i + 1] - data[i + 2] > 30
          ) {
            totalX += (i / 4) % canvas.width;
            count++;
          }
        }
        return { x: totalX / count, count };
      });
    expect(focalPoint.count).toBeGreaterThan(5);
    centers.push(focalPoint.x);
  }
  expect(Math.abs(centers[0] - centers[1])).toBeGreaterThan(130);
});

test('the palace stays inside the narrow gallery crop', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/plates/?seed=1847');
  await expect(page.locator('generative-landscape')).toHaveAttribute(
    'data-state',
    'ready',
    { timeout: 20000 },
  );
  const bounds = await page
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas
        .getContext('2d')!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      let left = canvas.width;
      let right = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (
          pixels[i] > 195 &&
          pixels[i] - pixels[i + 1] > 15 &&
          pixels[i + 1] - pixels[i + 2] > 30
        ) {
          left = Math.min(left, (i / 4) % canvas.width);
          right = Math.max(right, (i / 4) % canvas.width);
        }
      }
      // Convert painted pixels into the actual object-fit:cover viewport.
      const box = canvas.getBoundingClientRect();
      const scale = Math.max(
        box.width / canvas.width,
        box.height / canvas.height,
      );
      const position =
        parseFloat(getComputedStyle(canvas).objectPosition) / 100;
      const offset = (box.width - canvas.width * scale) * position;
      return {
        left: left * scale + offset,
        right: right * scale + offset,
        width: box.width,
      };
    });
  expect(bounds.right).toBeGreaterThan(bounds.left);
  expect(bounds.left).toBeGreaterThan(8);
  expect(bounds.right).toBeLessThan(bounds.width - 8);
});

test('gallery seed URLs reproduce the same image', async ({ page }) => {
  const pixels = () =>
    page
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page.goto('/plates/?seed=1847');
  await expect(page.locator('generative-landscape')).toHaveAttribute(
    'data-state',
    'ready',
    { timeout: 20000 },
  );
  const first = await pixels();
  await page.goto('/plates/?seed=2718');
  await expect(page.locator('generative-landscape')).toHaveAttribute(
    'data-state',
    'ready',
  );
  expect(await pixels()).not.toBe(first);
  await page.goto('/plates/?seed=1847');
  await expect(page.locator('generative-landscape')).toHaveAttribute(
    'data-state',
    'ready',
  );
  expect(await pixels()).toBe(first);
});

test('random generation changes the seed and preserves keyboard focus', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(crypto, 'getRandomValues', {
      value: (values: Uint32Array) => {
        values[0] = 999997;
        return values;
      },
    });
  });
  await page.goto('/plates/?seed=1');
  const art = page.locator('generative-landscape');
  const regenerate = page.getByRole('button', { name: '重新生成图像' });
  await expect(art).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
  await regenerate.focus();
  await page.keyboard.press('Enter');
  await expect(art).toHaveAttribute('data-state', 'ready');
  await expect(page).toHaveURL(/seed=999999/);
  await expect(regenerate).toBeFocused();
  await page.keyboard.press('Enter');
  const search = page.getByRole('button', { name: '搜索站点' });
  await search.focus();
  await expect(art).toHaveAttribute('data-state', 'ready');
  await expect(page).toHaveURL(/seed=999998/);
  await expect(search).toBeFocused();
});

test('the gallery does not load the drawing engine until requested', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/plates/');
  await expect(page.locator('[data-art-fallback]')).toBeVisible();
  expect(
    await page
      .locator('[data-art-fallback]')
      .evaluate(
        (image: HTMLImageElement) =>
          image.complete && image.naturalWidth === 1600,
      ),
  ).toBe(true);
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(
    requests.filter((url) => /\/landscape[.-].*\.m?js(\?|$)/.test(url)),
  ).toEqual([]);
  await page.getByRole('button', { name: '重新生成图像' }).click();
  await expect(page.locator('generative-landscape')).toHaveAttribute(
    'data-state',
    'ready',
    { timeout: 20000 },
  );
  expect(
    requests.some((url) => /\/landscape[.-].*\.m?js(\?|$)/.test(url)),
  ).toBe(true);
  const first = await page
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page.waitForTimeout(150);
  expect(
    await page
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()),
  ).toBe(first);
});

test('invalid seed URLs retain the static fallback', async ({ page }) => {
  for (const seed of ['-1', '1000000', '1.5', 'bad']) {
    await page.goto(`/plates/?seed=${seed}`);
    await expect(
      page.getByRole('button', { name: '重新生成图像' }),
    ).toBeVisible();
    await expect(page.locator('generative-landscape')).toHaveAttribute(
      'data-state',
      'poster',
    );
    await expect(page.locator('canvas')).toHaveCount(0);
  }
});

test('legacy print addresses reach the same seed in the gallery', async ({
  page,
}) => {
  await page.goto('/?seed=1971');
  await expect(page).toHaveURL('/plates/?seed=1971');
  await expect(page.locator('[data-art-status]')).toHaveText('seed 1971', {
    timeout: 20000,
  });
});

test('main navigation opens the keyboard-accessible gallery and accepts a custom seed', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('generative-landscape')).toHaveCount(0);
  if (page.viewportSize()!.width <= 760) {
    await page.getByRole('button', { name: '展开导航' }).click();
  }
  await page
    .getByRole('navigation', { name: '主导航' })
    .getByRole('link', { name: '画册' })
    .click();
  await expect(page).toHaveURL('/plates/');
  const slider = page.getByRole('slider', { name: '原画所占比例' });
  await expect(slider).toHaveValue('52');
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue('53');
  await page.getByRole('button', { name: '看原画' }).click();
  await expect(slider).toHaveValue('100');
  const seedInput = page.getByRole('spinbutton', { name: '种子' });
  await seedInput.fill('0');
  await seedInput.press('Enter');
  await expect(page.locator('canvas')).toHaveCount(0);
  await seedInput.fill('3489');
  await seedInput.press('Enter');
  await expect(page.locator('[data-art-status]')).toHaveText('seed 3489', {
    timeout: 20000,
  });
  await expect(page).toHaveURL('/plates/?seed=3489');
  await expect(slider).toHaveValue('0');
  await expect(seedInput).toBeFocused();
  await page.getByRole('button', { name: '拖动对照' }).click();
  await expect(slider).toHaveValue('52');
});
