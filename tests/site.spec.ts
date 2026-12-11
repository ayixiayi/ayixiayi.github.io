import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { existsSync, readFileSync } from 'node:fs';
import { grades, standing } from '../src/data/site';

const publishedTitle = '测试样例：公开文章';
const publishedPath = '/blog/fixture-published/';
const recentTitle = '测试样例：近期文章';
const draftTitle = '测试样例：草稿文章';
const draftPath = '/blog/fixture-draft/';

test('navigation is limited to content sections without decorative copy', async ({
  page,
}) => {
  expect(existsSync('dist-test/art/index.html')).toBe(false);
  await page.goto('/');
  if (page.viewportSize()!.width <= 760) {
    await page.getByRole('button', { name: '展开导航' }).click();
  }
  await expect(
    page.getByRole('navigation', { name: '主导航' }).getByRole('link'),
  ).toHaveText(['项目', '博客', '画册', '关于']);
  await expect(page).toHaveTitle('ayixiayi');
  await expect(
    page.locator('main').getByRole('heading', { level: 2 }),
  ).toHaveText(['项目', '博客', '近况']);
  await expect(page.locator('footer')).not.toContainText('慢慢探索');
  await expect(
    page.locator('main').getByRole('link', { name: /画室/ }),
  ).toHaveCount(0);
});

test('project illustrations are decorative and preserve each card destination', async ({
  page,
}) => {
  const catalogue = [
    ['HG-RLT', 'hg-rlt', 'https://github.com/ayixiayi/HG-RLT'],
    ['OpenMem', 'openmem', 'https://github.com/ayixiayi/OpenMem'],
    ['MusicBarOs', 'musicbaros', 'https://github.com/ayixiayi/MusicBarOs'],
    ['agentrc', 'agentrc', 'https://github.com/ayixiayi/agentrc'],
  ];
  for (const route of ['/', '/projects/']) {
    const projects = route === '/' ? catalogue.slice(0, 3) : catalogue;
    await page.goto(route);
    await expect(page.locator('.project-card')).toHaveCount(projects.length);
    await expect(page.locator('.project-card h3')).toHaveText(
      projects.map(([title]) => title),
    );
    for (const [title, slug, url] of projects) {
      const card = page
        .locator('.project-card')
        .filter({ has: page.getByRole('heading', { name: title }) });
      const cardLink = card.locator('.card-link');
      await expect(cardLink).toHaveAttribute('href', `/projects/${slug}/`);
      await expect(cardLink).toHaveAccessibleName(new RegExp(`^${title}`));
      await expect(card.locator('.project-visual')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      await expect(card.locator('.project-visual svg')).toBeVisible();
      const repoLink = card.locator('.repo-link');
      await expect(repoLink).toHaveAttribute('href', url);
      await expect(repoLink).toHaveAttribute('target', '_blank');
      await expect(repoLink).toHaveAttribute('rel', 'noopener noreferrer');
    }
    // OpenMem is partly derived from OpenMemory; its NOTICE credits it, and so does the card.
    await expect(page.locator('#openmem')).toContainText(
      'CaviraOSS/OpenMemory',
    );
  }
});

test('each featured card links straight to a working example', async ({
  page,
}) => {
  for (const id of ['hg-rlt', 'openmem', 'musicbaros']) {
    await page.goto('/');
    await page.locator('#' + id + ' .example-link').click();
    await expect(page).toHaveURL('/projects/' + id + '/#demo');
    await expect(page.locator('#demo')).toBeInViewport();
  }
});

test('project search leads to the project case study', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '搜索站点' }).click();
  await page.getByRole('searchbox').fill('agentrc');
  const result = page
    .getByRole('dialog')
    .getByRole('link', { name: /agentrc/ });
  await expect(result).toHaveAttribute(
    'href',
    new URL('/projects/agentrc/', page.url()).href,
  );
  await result.click();
  await expect(page).toHaveURL('/projects/agentrc/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('agentrc');
  await expect(
    page.locator('.case-facts a[href="https://github.com/ayixiayi/agentrc"]'),
  ).toBeVisible();
});

test('search closes cleanly on Escape and restores trigger focus', async ({
  page,
}) => {
  await page.goto('/projects/');
  const trigger = page.getByRole('button', { name: '搜索站点' });
  const dialog = page.getByRole('dialog');
  await trigger.click();
  await page.getByRole('searchbox').fill('agentrc');
  await expect(dialog.getByRole('link', { name: /agentrc/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('About identifies the artwork inspiration, explains how to revisit a generated landscape, and renders the chronology', async ({
  page,
}) => {
  await page.goto('/about/');
  const prose = page.locator('.about-page .prose');
  await expect(prose.getByRole('heading', { level: 2 })).toHaveText([
    '关于本站',
    '链接',
  ]);
  await expect(prose).toContainText('Theodor Kittelsen');
  await expect(
    prose.getByRole('link', {
      name: 'Far, far away Soria Moria Palace shimmered like Gold',
    }),
  ).toHaveAttribute(
    'href',
    'https://www.nasjonalmuseet.no/en/collection/object/NG.M.00546',
  );
  await expect(prose).toContainText('Canvas 2D');
  await expect(prose.getByRole('link', { name: '画册' })).toHaveAttribute(
    'href',
    '/plates/',
  );
  await expect(prose).toContainText(
    '保留生成后的页面地址，可以再次打开同一构图',
  );
  const chronology = page.locator('.chronology');
  await expect(
    chronology.getByRole('heading', { level: 2, name: '年表' }),
  ).toBeVisible();
  await expect(
    chronology.locator('.chrono-item.is-project').first(),
  ).toBeVisible();
  await expect(
    chronology.locator('.chrono-item.is-post').first(),
  ).toBeVisible();
});

test('the About illustration sits beside the text or below it on small screens', async ({
  page,
}) => {
  await page.goto('/about/');
  const image = page.getByRole('img', { name: '程序生成的山谷与远景宫殿' });
  await expect(image).toBeVisible();
  expect(
    await image.evaluate(
      (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
    ),
  ).toBe(true);
  const illustration = await image.boundingBox();
  const prose = await page.locator('.about-page .prose').boundingBox();
  expect(illustration).not.toBeNull();
  expect(prose).not.toBeNull();
  if (page.viewportSize()!.width > 800) {
    expect(illustration!.x).toBeGreaterThan(prose!.x + prose!.width);
  } else {
    expect(illustration!.y).toBeGreaterThan(prose!.y + prose!.height);
  }
});

test('the identity is updated without changing the author’s writing', async ({
  page,
}) => {
  await page.goto('/');
  // The grade is derived from the enrolment year, so earlier grades must not linger.
  const grade = standing();
  const earlier = grades.slice(0, grades.indexOf(grade));
  const intro = page.locator('.hero');
  await expect(intro.getByRole('heading', { level: 1 })).toContainText(
    'ayixiayi',
  );
  await expect(intro).toContainText(/SJTU|上海交通大学/);
  await expect(intro).toContainText(grade.en);
  for (const { en } of earlier)
    await expect(page.locator('main')).not.toContainText(en);
  await page.goto('/about/');
  await expect(page.locator('main')).toContainText(`${grade.zh}自动化专业学生`);
  for (const { zh } of earlier)
    await expect(page.locator('main')).not.toContainText(`${zh}自动化`);
  await page.goto(publishedPath);
  await expect(
    page.getByRole('heading', { name: publishedTitle, exact: true }),
  ).toBeVisible();
  await expect(page.locator('article')).toContainText('工具悖论');
  await expect(page.locator('article')).toContainText('Freshman 与大一');
});

test('published posts appear newest first while newer drafts remain hidden', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.post-row h3')).toHaveText([
    recentTitle,
    publishedTitle,
  ]);
  await page.goto('/blog/');
  await expect(page.locator('.blog-entry h3')).toHaveText([
    recentTitle,
    publishedTitle,
  ]);
});

test('drafts do not produce a publicly accessible build artifact', async ({
  request,
}) => {
  expect(existsSync(`dist-test${draftPath}index.html`)).toBe(false);
  expect((await request.get(draftPath)).status()).toBe(404);
});

test('RSS, sitemap and search use only published posts', async ({
  request,
}) => {
  const feed = await request.get('/rss.xml');
  expect(feed.ok()).toBe(true);
  expect(feed.headers()['content-type']).toContain('xml');
  const rss = await feed.text();
  expect(rss).toContain(publishedTitle);
  expect(rss).toContain(recentTitle);
  expect(rss.indexOf(recentTitle)).toBeLessThan(rss.indexOf(publishedTitle));
  expect(rss).not.toContain(draftTitle);
  const search = await request.get('/search-index.json');
  expect(search.ok()).toBe(true);
  const entries = await search.json();
  expect(
    entries
      .filter((entry: { kind: string }) => entry.kind === '文章')
      .map((entry: { title: string }) => entry.title),
  ).toEqual([recentTitle, publishedTitle]);
  expect(
    entries.some((entry: { title: string }) => entry.title === 'MusicBarOs'),
  ).toBe(true);
  expect(JSON.stringify(entries)).not.toContain(draftTitle);
  const sitemap = readFileSync('dist-test/sitemap-0.xml', 'utf8');
  expect(decodeURI(sitemap)).toContain(publishedPath);
  expect(decodeURI(sitemap)).toContain('/blog/fixture-recent/');
  expect(decodeURI(sitemap)).not.toContain(draftPath);
});

test('search handles Chinese body text, case-insensitive projects and no results', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '搜索站点' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('工具悖论');
  await expect(
    dialog.getByRole('link', { name: new RegExp(publishedTitle) }),
  ).toBeVisible();
  await expect(dialog.getByRole('link', { name: /MusicBarOs/ })).toHaveCount(0);
  await search.fill('  musicbaros  ');
  await expect(dialog.getByRole('link', { name: /MusicBarOs/ })).toBeVisible();
  await search.fill(draftTitle);
  await expect(dialog.getByText('没有找到匹配的内容')).toBeVisible();
  await search.fill('<img src=x onerror=alert(1)>');
  await expect(dialog.locator('img')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: '搜索站点' })).toBeFocused();
});

test('search reports a failed index fetch and can retry', async ({ page }) => {
  await page.route('**/search-index.json', (route) =>
    route.fulfill({ status: 503, body: 'Unavailable' }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: '搜索站点' }).click();
  await expect(
    page.getByRole('dialog').getByText('搜索暂时不可用，请重试。'),
  ).toBeVisible();
  await page.unroute('**/search-index.json');
  await page.getByRole('button', { name: '重试' }).click();
  await page.getByRole('searchbox').fill('MCP');
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('link', { name: /^项目\s+OpenMem/ }),
  ).toBeVisible();
});

test('article contents link to real heading anchors', async ({ page }) => {
  await page.goto(publishedPath);
  const toc = page.getByRole('navigation', { name: '文章目录' });
  await toc.getByRole('link', { name: '验证记录', exact: true }).click();
  await expect(page).toHaveURL(/#.+/);
  await expect(
    page.locator('.prose').getByRole('heading', { name: '验证记录' }),
  ).toBeInViewport();
  await expect(page.locator('time')).toHaveAttribute('datetime', /2026-03-24/);
});

test.describe('navigation without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the gallery and blog are reachable via visible links', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const nav = page.getByRole('navigation', { name: '主导航' });
    await expect(nav.getByRole('link')).toHaveText([
      '项目',
      '博客',
      '画册',
      '关于',
    ]);
    await nav.getByRole('link', { name: '画册' }).click();
    await expect(page).toHaveURL('/plates/');
    const poster = page.locator('[data-art-fallback]');
    const original = page.locator('.original');
    await expect(poster).toBeVisible();
    await expect(original).toBeVisible();
    const top = await original.boundingBox();
    expect((await poster.boundingBox())!.y).toBeGreaterThanOrEqual(
      top!.y + top!.height - 1,
    );
    await nav.getByRole('link', { name: '博客' }).click();
    await expect(
      page.getByRole('link', { name: new RegExp(publishedTitle) }),
    ).toBeVisible();
  });
});

test('feeds and metadata use the existing custom domain', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    'https://www.ayixiayi.com/',
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://www.ayixiayi.com/cover.png',
  );
  const cover = await request.get('/cover.png');
  expect(cover.ok()).toBe(true);
  expect(cover.headers()['content-type']).toContain('image/png');
  const png = await cover.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  for (const path of [
    '/rss.xml',
    '/sitemap-index.xml',
    '/sitemap-0.xml',
    '/robots.txt',
  ]) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const content = await response.text();
    expect(content).toContain('https://www.ayixiayi.com/');
    expect(content).not.toContain('https://ayixiayi.github.io/');
  }
});

for (const route of [
  '/',
  '/projects/',
  '/projects/openmem/',
  '/projects/hg-rlt/',
  '/projects/musicbaros/',
  '/projects/agentrc/',
  '/blog/',
  '/plates/',
  '/about/',
  '/404.html',
]) {
  test(`${route} has accessible navigation, metadata and no horizontal overflow`, async ({
    page,
  }) => {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /^https:\/\/www\.ayixiayi\.com\//,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  });
}

test('a frontmatter slug sets the article address instead of the file name', async ({
  request,
}) => {
  expect(existsSync('dist-test/blog/fixture-published/index.html')).toBe(true);
  expect((await request.get('/blog/公开文章/')).status()).toBe(404);
});

test('malformed tags are normalised and each tag lists its articles', async ({
  page,
}) => {
  await page.goto(publishedPath);
  const tags = page.locator('.article-header').getByRole('list', {
    name: '标签',
  });
  await expect(tags.getByRole('link')).toHaveText(['测试', '样例']);
  await tags.getByRole('link', { name: '样例' }).click();
  await expect(page).toHaveURL(/\/blog\/tags\/.+\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('样例');
  await expect(page.locator('.blog-entry h3')).toHaveText([publishedTitle]);
  const filter = page.getByRole('navigation', { name: '按标签浏览' });
  await expect(filter.getByRole('link', { name: /样例/ })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await filter.getByRole('link', { name: '全部' }).click();
  await expect(page).toHaveURL('/blog/');
  await expect(page.locator('.blog-entry h3')).toHaveText([
    recentTitle,
    publishedTitle,
  ]);
});

test('each article has its own share card', async ({ page, request }) => {
  await page.goto(publishedPath);
  const card = await page
    .locator('meta[property="og:image"]')
    .getAttribute('content');
  expect(card).toBe('https://www.ayixiayi.com/og/fixture-published.png');
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
    'content',
    publishedTitle,
  );
  const image = await request.get('/og/fixture-published.png');
  expect(image.ok()).toBe(true);
  expect(image.headers()['content-type']).toContain('image/png');
  const png = await image.body();
  // PNG IHDR: width and height are big-endian at bytes 16 and 20.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test('the favicon set is served', async ({ page, request }) => {
  await page.goto('/');
  for (const selector of [
    'link[rel="icon"][type="image/svg+xml"]',
    'link[rel="icon"][sizes="32x32"]',
    'link[rel="apple-touch-icon"]',
  ]) {
    const href = await page.locator(selector).getAttribute('href');
    expect((await request.get(href!)).ok()).toBe(true);
  }
  expect((await request.get('/favicon-preview.html')).status()).toBe(404);
});

test('the painting can be shared as a link or saved as an image', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'clipboard permissions are Chromium-only',
  );
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/plates/');
  await page.getByRole('button', { name: '复制这幅画的链接' }).click();
  await expect(page.locator('[data-art-status]')).toHaveText('已复制链接');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\/plates\/\?seed=1847$/,
  );
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载这幅画' }).click();
  expect((await download).suggestedFilename()).toBe('ayixiayi-seed-1847.webp');
});

test('OpenMem displays word boundaries without sending the input', async ({
  page,
}) => {
  await page.goto('/projects/openmem/');
  const field = page.getByLabel('中文分词');
  const rows = page.locator('[data-tokens]');
  await expect(rows.first()).toHaveText('空集合');
  await expect(rows.last().locator('code')).toHaveText([
    '用户',
    '户偏',
    '偏好',
    '好中',
    '中文',
    '文回',
    '回答',
  ]);
  const requests: string[] = [];
  page.on('request', (req) => requests.push(req.url()));
  await field.fill('MCP 中文回答！甲');
  await expect(rows.first().locator('code')).toHaveText(['mcp']);
  await expect(rows.last().locator('code')).toHaveText([
    'mcp',
    '中文',
    '文回',
    '回答',
    '甲',
  ]);
  await field.fill('！');
  await expect(rows.last()).toHaveText('空集合');
  expect(requests.filter((url) => url.includes('MCP'))).toEqual([]);
});

test('a seed search opens its own drawing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '搜索站点' }).click();
  await page.getByRole('searchbox').fill('1971');
  const link = page.getByRole('dialog').getByRole('link', { name: /深谷余晖/ });
  await expect(link).toHaveAttribute(
    'href',
    new URL('/plates/?seed=1971', page.url()).href,
  );
  await link.click();
  await expect(page.locator('[data-art-status]')).toHaveText('seed 1971', {
    timeout: 20000,
  });
});
