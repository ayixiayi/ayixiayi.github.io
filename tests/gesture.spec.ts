import { expect, test } from '@playwright/test';

test('gesture commands require a whole step and can be reversed with the keyboard', async ({
  page,
}) => {
  await page.goto('/projects/musicbaros/');
  const demo = page.getByRole('figure', { name: '手势音量模拟' });
  const wrist = demo.getByRole('slider', { name: '手腕位置' });
  const ten = demo.getByRole('button', { name: '推进 10 帧' });
  const readings = demo.getByRole('status');
  await ten.click();
  await expect(readings).toContainText('+0.50 格');
  await expect(demo.locator('[data-delta]')).toHaveText('0 格');
  await ten.press('Enter');
  await expect(demo.locator('[data-delta]')).toHaveText('+1 格');
  await wrist.press('Home');
  await expect(wrist).toHaveAttribute('aria-valuetext', '0%，调低');
  await ten.click();
  await expect(readings).toContainText('−0.50 格');
  await ten.click();
  await expect(demo.locator('[data-delta]')).toHaveText('0 格');
  await demo.getByRole('button', { name: '重置' }).click();
  await expect(wrist).toHaveValue('75');
  await expect(demo.locator('[data-count]')).toHaveText('0 帧');
});

test('the whole central zone decays the residual without sending commands', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/projects/musicbaros/');
  const demo = page.getByRole('figure', { name: '手势音量模拟' });
  const wrist = demo.getByRole('slider', { name: '手腕位置' });
  await demo.getByRole('button', { name: '推进 10 帧' }).click();
  for (const [position, residual] of [
    ['40', '+0.40'],
    ['60', '+0.32'],
    ['50', '+0.26'],
  ]) {
    await wrist.fill(position);
    await demo.getByRole('button', { name: '推进 1 帧' }).click();
    await expect(demo.locator('[data-held]')).toHaveText(`${residual} 格`);
    await expect(demo.locator('[data-delta]')).toHaveText('0 格');
  }
  expect(
    await demo.evaluate(
      (node) =>
        node.scrollWidth <= node.clientWidth &&
        node.getBoundingClientRect().right <= innerWidth,
    ),
  ).toBe(true);
});
