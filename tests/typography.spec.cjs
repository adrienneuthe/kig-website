/* NODE_PATH=... KIG_TEST_URL=... node --test tests/typography.spec.cjs */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('@playwright/test');
const base = process.env.KIG_TEST_URL || 'http://127.0.0.1:8911';

for (const [path, widths] of [
  ['/', [320, 390, 600, 601, 768, 900, 901, 1024, 1440]],
  ['/about', [390, 1440]],
  ['/dashboards', [390, 1440]],
  ['/principal-protective-intelligence', [390, 1440]],
  ['/insights/what-is-osint', [390, 1440]],
  ['/request-proposal', [390, 1440]],
]) {
  test(`${path}: brand fonts load and headlines fit`, async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({reducedMotion: 'reduce'});
      await page.route('https://**/*', route => {
        const host = new URL(route.request().url()).hostname;
        return host === new URL(base).hostname ? route.continue() : route.abort();
      });
      for (const width of widths) {
        await page.setViewportSize({width, height: 900});
        const response = await page.goto(base + path, {waitUntil: 'domcontentloaded'});
        assert.equal(response.status(), 200);
        const typography = await page.evaluate(async () => {
          const headline = document.querySelector('h1');
          const category = headline.querySelector('.hero-category');
          const paragraph = [...document.querySelectorAll('p')].find(node => node.getClientRects().length && getComputedStyle(node).fontFamily.startsWith('Inter'));
          await document.fonts.ready;
          const range = document.createRange();
          range.selectNodeContents(category || headline);
          const edges = [...range.getClientRects()].map(rect => rect.right);
          return {
            heading: getComputedStyle(headline).fontFamily,
            categoryFamily: category && getComputedStyle(category).fontFamily,
            categoryWeight: category && Number(getComputedStyle(category).fontWeight),
            categoryContentRight: category && category.getBoundingClientRect().right,
            deckSize: document.querySelector('.hero-deck') && Number.parseFloat(getComputedStyle(document.querySelector('.hero-deck')).fontSize),
            paragraph: Boolean(paragraph),
            fonts: [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family),
            right: Math.max(...edges),
            pageWidth: document.documentElement.scrollWidth,
            viewport: document.documentElement.clientWidth,
            titleLines: category ? new Set([...range.getClientRects()].filter(rect => rect.width > 0).map(rect => rect.top)).size : null,
          };
        });
        assert.match(typography.heading, /^"?Space Grotesk/);
        assert.ok(typography.paragraph, 'visible paragraph uses Inter');
        assert.ok(typography.fonts.includes('Space Grotesk'), 'Space Grotesk loaded');
        assert.ok(typography.fonts.includes('Inter'), 'Inter loaded');
        assert.ok(typography.right <= typography.viewport + 1, `headline overflows at ${width}px: ${JSON.stringify(typography)}`);
        assert.ok(typography.pageWidth <= typography.viewport + 1, `page overflows at ${width}px: ${JSON.stringify(typography)}`);
        if (path === '/') {
          assert.equal(typography.titleLines, 2, `homepage headline wraps at ${width}px`);
          assert.match(typography.categoryFamily, /^Inter/);
          assert.equal(typography.categoryWeight, 850);
          assert.ok(typography.right <= typography.categoryContentRight + 1, `headline crosses its own column at ${width}px`);
          assert.ok(typography.deckSize >= 16);
        }
      }
    } finally {
      await browser.close();
    }
  });
}

test('Reader-facing captions and links meet 4.5:1 on their dark surfaces', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport: {width: 390, height: 900}});
    for (const [route, entries] of [
      ['/about', [['.team-title', '#222222'], ['.team-tag', '#222222'], ['.kig-footer-note', '#222222']]],
      ['/newsletter', [['.sub-kicker', '#222222']]],
      ['/insights/what-is-osint', [['.hero-meta', '#1a1a1a'], ['.cta-block a', '#222222']]],
    ]) {
      await page.goto(base + route);
      for (const [selector, backdrop] of entries) {
        const result = await page.locator(selector).first().evaluate((node, bg) => {
          const style = getComputedStyle(node);
          const foreground = style.color.match(/[\d.]+/g).map(Number);
          const background = bg.slice(1).match(/../g).map(channel => parseInt(channel, 16));
          const alpha = foreground[3] ?? 1;
          const composite = background.map((c, i) => c * (1 - alpha) + foreground[i] * alpha);
          const luminance = color => color.map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
            .reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
          const [dark, light] = [luminance(composite), luminance(background)].sort((a, b) => a - b);
          return {size: Number.parseFloat(style.fontSize), contrast: (light + .05) / (dark + .05)};
        }, backdrop);
        assert.ok(result.size >= 12, `${route} ${selector} is below 12px`);
        assert.ok(result.contrast >= 4.5, `${route} ${selector} is below 4.5:1 (${result.contrast})`);
      }
    }
  } finally {
    await browser.close();
  }
});
