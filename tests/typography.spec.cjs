/* NODE_PATH=... KIG_TEST_URL=... node --test tests/typography.spec.cjs */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('@playwright/test');
const base = process.env.KIG_TEST_URL || 'http://127.0.0.1:8911';

for (const [path, widths] of [
  ['/', [320, 390, 768, 900, 901, 1024, 1440]],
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
        if (path === '/') assert.equal(typography.titleLines, 2, `homepage headline wraps at ${width}px`);
      }
    } finally {
      await browser.close();
    }
  });
}
