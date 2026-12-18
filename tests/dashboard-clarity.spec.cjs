const { chromium, webkit } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const base = process.env.KIG_TEST_URL || 'http://127.0.0.1:8731';
for (const [engine, width, name] of [[chromium, 1440, 'desktop'], [webkit, 390, 'mobile']]) {
  test(`${name}: reachable dashboard capabilities, labeled sample, and correct proposal`, async () => {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      const decline = page.getByRole('button', {name: 'Decline', exact: true});
      if (await decline.isVisible()) await decline.click();
      assert.equal(await page.locator('body > .hero a').count(), 1);
      await page.getByRole('link', { name: /explore dashboard capabilities/i }).click();
      await page.waitForURL(url => url.pathname === '/dashboards' && url.hash === '#capabilities', { waitUntil: 'domcontentloaded', timeout: 10000 });
      assert.equal(await page.locator('#capabilities article').count(), 6);
      assert.match(await page.locator('#monitor').innerText(), /no live feeds/i);
      assert.equal(await page.locator('#kig-terminal-ts, #kig-feed, #kig-sources').count(), 0);
      const camera = page.locator('.camera-wall svg').first();
      await camera.waitFor({ state: 'attached' });
      const pause = page.getByRole('button', { name: /play animation/i });
      assert.equal(await pause.getAttribute('aria-pressed'), 'true');
      await pause.click();
      await page.getByRole('button', { name: /pause animation/i }).click();
      assert.equal(await page.locator('#monitor').getAttribute('data-paused'), 'true');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.deepEqual(errors, []);
      if (process.env.KIG_DASH_SHOTS) {
        await page.locator('#monitor').screenshot({path: `${process.env.KIG_DASH_SHOTS}/${name}-sample.png`});
        await page.locator('#capabilities').screenshot({path: `${process.env.KIG_DASH_SHOTS}/${name}-capabilities.png`});
      }
      await page.getByRole('link', { name: /scope a dashboard/i }).click();
      await page.waitForURL('**/request-proposal?inquiry=*');
      assert.equal(new URL(page.url()).searchParams.get('inquiry'), 'Custom Dashboard');
      await page.waitForFunction(() => document.querySelector('select[name="inquiry_type"]')?.value === 'Custom Dashboard');
      assert.equal(await page.locator('select[name="inquiry_type"]').inputValue(), 'Custom Dashboard');
    } finally { await browser.close(); }
  });
}
