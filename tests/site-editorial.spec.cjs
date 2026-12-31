const { chromium } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const base = process.env.KIG_TEST_URL || 'http://127.0.0.1:8731';

for (const width of [390, 1440]) {
  test(`every public page has a readable heading at ${width}px`, async () => {
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
      const requests = context.request;
      const sitemap = await requests.get(`${base}/sitemap.xml`);
      assert.ok(sitemap.ok());
      const paths = [...new Set([...((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g))].map(m => new URL(m[1]).pathname))];
      assert.ok(paths.length >= 52);
      const articles = paths.filter(p => p.startsWith('/insights/') && p !== '/insights/');
      const groups = Array.from({length:4}, (_,i) => [...paths, '/404'].filter((_,j)=>j%4===i));
      const archive = await context.newPage();
      await archive.goto(`${base}/insights/`, {waitUntil:'domcontentloaded'});
      const cards = new Map(await archive.locator('.post-card').evaluateAll(items => items.map(item => [
        new URL(item.href).pathname, [item.querySelector('.post-title').textContent.trim(),item.querySelector('.post-desc').textContent.trim()]
      ])));
      await archive.close();
      await Promise.all(groups.map(async group => {
        const page = await context.newPage();
        for (const path of group) {
          const r = await page.goto(base+path,{waitUntil:'load'});
          assert.ok(r.ok() || path === '/404' && r.status()===404,path);
          await page.evaluate(()=>document.fonts.ready);
          assert.equal(await page.locator('h1').count(),1,path);
          assert.ok((await page.locator('h1').innerText()).trim(),path);
          const size = await page.evaluate(()=>[document.documentElement.scrollWidth, window.innerWidth]);
          assert.ok(size[0]<=size[1]+1,`${path}: content ${size[0]} vs viewport ${size[1]}`);
          if (articles.includes(path)) {
            const deck = (await page.locator('.hero-desc').textContent()).trim();
            assert.deepEqual(cards.get(path),[(await page.locator('h1').textContent()).trim(),deck],path);
            assert.equal(await page.locator('meta[name="description"]').getAttribute('content'),deck,path);
            assert.match(await page.locator('.cta-block a').getAttribute('href'),/^\/contact\?inquiry=/,path);
          }
        }
        await page.close();
      }));
    } finally {
      await browser.close();
    }
  });
}
