import { expect, test } from '@playwright/test';

test('the table of contents keeps the current section active between headings', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/blog/fixture-published/');
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Make a long section without coupling this regression to fixture prose.
    const firstHeading = document.querySelector('.prose :is(h1, h2, h3)')!;
    const paragraph = document.createElement('p');
    paragraph.textContent = 'A long section keeps its heading active.';
    paragraph.style.minHeight = `${innerHeight * 2}px`;
    firstHeading.after(paragraph);
  });
  const currentSection = page.locator('.toc nav a').first();
  const firstHeadingTop = await page
    .locator('.prose :is(h1, h2, h3)')
    .first()
    .evaluate((heading) => heading.getBoundingClientRect().top + scrollY);
  await page.evaluate(
    (top) => scrollTo({ top, behavior: 'instant' }),
    firstHeadingTop - 100,
  );
  await expect(currentSection).toHaveClass(/is-active/);
  await page.evaluate(async (top) => {
    scrollTo({ top, behavior: 'instant' });
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  }, firstHeadingTop + 120);
  await expect(currentSection).toHaveClass(/is-active/);
  await expect(page.locator('.toc > a[href="#main"]')).not.toHaveClass(
    /is-active/,
  );
});

test('the header stays at the top and search remains usable after scrolling', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const header = page.getByRole('banner');
  await expect(header).toBeInViewport();
  const start = await header.boundingBox();
  await page.locator('footer').scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(header).toBeInViewport();
  const end = await header.boundingBox();
  expect(end!.y).toBeCloseTo(0, 0);
  expect(end!.height).toBeCloseTo(start!.height, 0);
  await header.getByRole('button', { name: '搜索站点' }).click();
  await expect(page.getByRole('searchbox')).toBeFocused();
});

test('navigation reflows on resize, supports Escape and opens links with the keyboard', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto('/about/');
  const nav = page.getByRole('navigation', { name: '主导航' });
  const toggle = page.getByRole('button', { name: '展开导航' });
  const current = nav.getByRole('link', { name: '关于' });
  await expect(current).toHaveAttribute('aria-current', 'page');
  await expect(toggle).toBeHidden();
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav).toBeHidden();
  await toggle.press('Enter');
  await expect(
    page.getByRole('banner').locator('button[aria-expanded="true"]'),
  ).toBeVisible();
  await expect(current).toBeInViewport();
  await current.focus();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  await toggle.press('Enter');
  await nav.getByRole('link', { name: '博客' }).press('Enter');
  await expect(page).toHaveURL('/blog/');
  await expect(nav).toBeHidden();
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect(nav.getByRole('link', { name: '博客' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('adjacent articles follow the published timeline', async ({ page }) => {
  await page.goto('/blog/fixture-recent/');
  const neighbors = page.getByRole('navigation', { name: '相邻文章' });
  await expect(neighbors.getByRole('link')).toHaveCount(1);
  await neighbors.getByRole('link', { name: /较早一篇.*公开文章/ }).click();
  await expect(page).toHaveURL('/blog/fixture-published/');
  await expect(neighbors.getByRole('link')).toHaveCount(1);
  await expect(
    neighbors.getByRole('link', { name: /较新一篇.*近期文章/ }),
  ).toHaveAttribute('href', '/blog/fixture-recent/');
});

test('a project title outranks body mentions and can be opened from the keyboard', async ({
  page,
}) => {
  await page.goto('/projects/');
  await page.getByRole('button', { name: '搜索站点' }).click();
  const input = page.getByRole('searchbox');
  const results = page
    .getByRole('list', { name: '搜索结果' })
    .getByRole('link');
  await input.fill('ＯｐｅｎＭｅｍ');
  await expect(results).toHaveCount(2);
  await expect(results.nth(0)).toContainText('项目');
  await expect(results.nth(1)).toContainText('近期文章');
  await input.press('ArrowDown');
  await expect(results.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(results.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(input).toBeFocused();
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(input).toBeFocused();
  await input.press('Enter');
  await expect(page).toHaveURL('/projects/openmem/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('OpenMem');
});

test.describe('homepage without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the project shortcut reaches the project shelf', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: '浏览项目', exact: true }).click();
    await expect(page).toHaveURL('/#projects-title');
    await expect(page.locator('#projects-title')).toBeInViewport();
  });

  test('the latest article shortcut opens the newest published article', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /读最新文章/ }).click();
    await expect(page).toHaveURL('/blog/fixture-recent/');
  });
});

test('featured projects align in one row on desktop and stack on mobile', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const cards = page.locator('.home-projects .project-card');
  await expect(cards).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  const width = page.viewportSize()!.width;
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  const boxes = await cards.evaluateAll((items) =>
    items.map((item) => {
      const { left, right, top, bottom } = item.getBoundingClientRect();
      const titleTop = item.querySelector('h3')!.getBoundingClientRect().top;
      return { left, right, top, bottom, titleTop };
    }),
  );
  for (const [index, box] of boxes.entries()) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(width);
    const previous = boxes[index - 1];
    if (previous && width >= 900) {
      expect(box.left).toBeGreaterThanOrEqual(previous.right);
      expect(box.titleTop).toBeCloseTo(previous.titleTop, 0);
    } else if (previous && width < 700) {
      expect(box.top).toBeGreaterThanOrEqual(previous.bottom);
    }
    await cards.nth(index).locator('.example-link').click({ trial: true });
  }
});

test('visitors can open the OpenMem case study from either catalogue and from search', async ({
  page,
}) => {
  for (const route of ['/', '/projects/']) {
    await page.goto(route);
    await expect(page.locator('#openmem .card-link')).toHaveAttribute(
      'href',
      '/projects/openmem/',
    );
  }
  await page.getByRole('button', { name: '搜索站点' }).click();
  await page.getByRole('searchbox').fill('发布目录');
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /OpenMem/ })
    .click();
  await expect(page).toHaveURL('/projects/openmem/');
  await expect(
    page.getByRole('heading', { name: /OpenMem 跨会话示例/ }),
  ).toBeVisible();
  await page.locator('summary').click();
  await expect(page.locator('details pre')).toContainText(
    '"observation_type": "decision"',
  );
  await expect(page.locator('.prose')).toContainText(
    'pages · publish_dir: dist/',
  );
});

test('clicking a project card opens the case study while clicking GitHub opens the repository without interception', async ({
  page,
  context,
}) => {
  await context.route('https://github.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/plain', body: 'ok' }),
  );
  await page.goto('/projects/');
  const card = page.locator('#openmem');
  const repoLink = card.locator('.repo-link');
  await expect(repoLink).toBeVisible();
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    repoLink.click(),
  ]);
  expect(popup.url()).toBe('https://github.com/ayixiayi/OpenMem');
  await popup.close();

  const visual = card.locator('.project-visual');
  await visual.scrollIntoViewIfNeeded();
  const box = await visual.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(page).toHaveURL('/projects/openmem/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('OpenMem');
});

test('the plates gallery renders 6 framed prints linking to seeded landscapes', async ({
  page,
}) => {
  await page.goto('/plates/');
  const cards = page.locator('.plate-card');
  await expect(cards).toHaveCount(6);
  await expect(cards.first().locator('a')).toHaveAttribute(
    'href',
    '/plates/?seed=1847',
  );
  await expect(cards.nth(1).locator('a')).toHaveAttribute(
    'href',
    '/plates/?seed=1971',
  );
  await page.setViewportSize({ width: 320, height: 640 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
