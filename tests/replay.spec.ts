import { expect, test } from '@playwright/test';

test('the takeover boundary excludes human and paused steps from the replay', async ({
  page,
}) => {
  await page.goto('/projects/hg-rlt/');
  const replay = page.getByRole('figure', { name: '模拟动作回放' });
  const cut = (step: number) =>
    replay.getByRole('radio', { name: `第 ${step} 步` });
  const prefix = replay.locator('.take:visible .prefix');
  await expect(cut(53)).toBeChecked();
  await expect(prefix.locator('b')).toHaveText(['50', '52', '补零']);
  await expect(replay.getByRole('listitem')).toHaveCount(5);
  await cut(53).focus();
  await page.keyboard.press('ArrowRight');
  await expect(cut(54)).toBeChecked();
  await expect(prefix.locator('b')).toHaveText(['50', '52', '53']);
  await replay.getByText('第 52 步', { exact: true }).click();
  await expect(cut(52)).toBeChecked();
  await expect(prefix).toContainText('无');
  await expect(replay.getByText(/没有下一段回放/)).toBeVisible();
});

test.describe('static replay', () => {
  test.use({ javaScriptEnabled: false });
  test('works on a narrow screen without a client bundle', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/projects/hg-rlt/');
    const replay = page.getByRole('figure', { name: '模拟动作回放' });
    await replay.getByText('第 54 步', { exact: true }).click();
    await expect(replay.locator('.take:visible .prefix b')).toHaveText([
      '50',
      '52',
      '53',
    ]);
    expect(
      await replay.evaluate(
        (node) =>
          node.scrollWidth <= node.clientWidth &&
          node.getBoundingClientRect().right <= innerWidth,
      ),
    ).toBe(true);
  });
});
