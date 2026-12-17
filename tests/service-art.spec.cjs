const { chromium, webkit } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const base = process.env.KIG_TEST_URL || 'http://127.0.0.1:8731';
const routes = [
  ['counterparty-deal-intelligence','due-diligence'],
  ['principal-protective-intelligence','executive-protection'],
  ['institutional-threat-intelligence','infrastructure'],
  ['narrative-threat-intelligence','narrative'],
];

for (const [name, engine, width, height] of [
  ['desktop Chromium', chromium, 1440, 960],
  ['mobile Chromium', chromium, 390, 844],
  ['tablet WebKit', webkit, 768, 1024],
]) {
  test(`${name}: hero treatment, scoped artwork, compact footer and diligence route`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: {width,height}, reducedMotion:'reduce' });
    try {
      for (const [route,image] of routes) {
        const response = await page.goto(`${base}/${route}`, {waitUntil:'domcontentloaded'});
        assert.equal(response.status(), 200);
        const decline = page.locator('#visitor-tracking-prompt').getByRole('button',{name:'Decline',exact:true});
        if (await decline.isVisible()) {
          const notice = await page.locator('#visitor-tracking-prompt').boundingBox();
          const heading = await page.locator('h1').boundingBox();
          assert.ok(notice.y >= heading.y + heading.height, 'consent notice must not cover the heading');
          await decline.click();
        }
        const photo = page.locator('.kig-service-photo img');
        assert.equal(await photo.count(),1);
        await photo.evaluate(img => img.decode());
        assert.match(await photo.evaluate(img => img.currentSrc),new RegExp(`kig-service-${image}-`));
        assert.equal(await photo.evaluate(img => getComputedStyle(img).filter),'saturate(0.36) contrast(1.07) brightness(0.87)');
        assert.match(await page.locator('.kig-service-photo').evaluate(el => getComputedStyle(el,'::after').backgroundImage),/linear-gradient/);
        assert.match(await page.locator('.kig-pillar-hero').evaluate(el => getComputedStyle(el).backgroundImage),/hero-bg/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
        const badge = await page.locator('.kig-footer .kig-csi img').boundingBox();
        assert.ok(badge.width < 40 && badge.height < 30);
        assert.ok(await page.locator('.kig-footer .kig-ann').getByText('Associated with the Anti Narrative Network',{exact:true}).isVisible());
        if (process.env.KIG_SHOTS) {
          await page.evaluate(() => document.fonts.ready);
          await page.locator('.kig-pillar-hero').screenshot({path:`${process.env.KIG_SHOTS}/${width}-${image}.png`});
          if (image === 'due-diligence') await page.locator('.kig-footer').screenshot({path:`${process.env.KIG_SHOTS}/${width}-footer.png`});
        }
        await page.locator('.kig-nav-cta').click();
        const proposal = page.locator('#kig-contact-form [name=inquiry_type]');
        if (image === 'due-diligence') assert.equal(await proposal.inputValue(),'Counterparty & Deal-Level Intelligence');
      }
      for (const path of ['/', '/about', '/dashboards', '/contact', '/request-proposal', '/insights/', '/privacy', '/newsletter', '/insights/red-flags-in-due-diligence']) {
        await page.goto(`${base}${path}`,{waitUntil:'domcontentloaded'});
        assert.equal(await page.locator('.kig-service-photo').count(),0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),path);
        assert.equal(await page.locator('.kig-nav-drop-menu a').first().getAttribute('href'),'/counterparty-deal-intelligence');
      }
      await page.goto(base,{waitUntil:'domcontentloaded'});
      await page.locator('.kig-diligence-entry').click();
      assert.match(await page.locator('h1').innerText(),/DUE DILIGENCE\s+& INVESTIGATIONS/i);
    } finally {
      await browser.close();
    }
  });
}
