const {chromium,webkit} = require('playwright');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.KIG_TEST_URL || 'http://127.0.0.1:8731';
const services = [
  ['counterparty-deal-intelligence','due-diligence','Counterparty & Deal-Level Intelligence'],
  ['principal-protective-intelligence','executive-protection','Principal & Executive Protective Intelligence'],
  ['institutional-threat-intelligence','infrastructure','Institutional & Infrastructure Threat Intelligence'],
  ['narrative-threat-intelligence','narrative','Narrative & Reputational Threat Intelligence'],
];
const templates = ['/', '/about', '/dashboards', '/contact', '/request-proposal', '/insights/', '/privacy', '/newsletter', '/insights/red-flags-in-due-diligence', '/404'];

for (const [name,engine,width,height] of [
  ['desktop',chromium,1440,960],
  ['compact mobile',chromium,320,800],
  ['mobile',chromium,390,844],
  ['tablet WebKit',webkit,768,1024],
]) {
  test(`${name}: full service pages, compact footer and responsive templates`,async()=>{
    const browser = await engine.launch();
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    try {
      const gallery = process.env.KIG_SHOTS;
      await page.goto(base+'/', {waitUntil:'domcontentloaded'});
      const homeArt = await page.locator('body > .hero').evaluate(el => ({
        grid: getComputedStyle(el, '::before').backgroundImage,
        mask: getComputedStyle(el, '::before').maskImage,
        rules: getComputedStyle(el.querySelector('.hero-rules')).backgroundImage,
        scrim: getComputedStyle(el.querySelector('.hero-ov')).backgroundImage,
      }));
      assert.equal(homeArt.grid.split('linear-gradient').length,3);
      assert.notEqual(homeArt.mask,'none');
      assert.notEqual(homeArt.scrim,'none');
      for (const [route,photo,expected] of services) {
        const url = `${base}/${route}`;
        assert.equal((await page.goto(url,{waitUntil:'domcontentloaded'})).status(),200);
        const dismiss = page.getByRole('button',{name:'Decline',exact:true});
        if (await dismiss.isVisible()) await dismiss.click();
        const art = await page.locator('.kig-service-hero, .kig-service-example').evaluateAll(els=>els.map(el=>getComputedStyle(el,'::before').backgroundImage));
        assert.equal(art.length,2);
        const treatments = await page.locator('.kig-service-hero, .kig-service-example').evaluateAll(els => els.map(el => {
          const grid = getComputedStyle(el.querySelector('.kig-service-art-grid'));
          const overlay = getComputedStyle(el, '::after');
          return {grid:grid.backgroundImage, mask:grid.maskImage, overlay:overlay.backgroundImage, size:grid.backgroundSize};
        }));
        for (const treatment of treatments) {
          assert.equal(treatment.grid, homeArt.grid);
          assert.equal(treatment.mask, homeArt.mask);
          assert.match(treatment.size,/80px 80px/);
          assert.equal(treatment.overlay, `${homeArt.rules}, ${homeArt.scrim}`);
        }
        assert.equal(art[0],art[1]);
        assert.match(art[0],new RegExp(`kig-service-${photo}-signal-${width<=700?640:1200}\\.webp`));
        assert.ok(!art[0].includes('hero-bg'));
        const image = art[0].match(/url\("(.*)"\)/)[1];
        assert.equal((await page.request.get(image)).status(),200);
        assert.equal(await page.locator('#work h3').count(),5);
        assert.equal(await page.locator('#deliverables h3').count(),3);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
        if (gallery && width !== 320) {
          await page.evaluate('document.fonts.ready');
          await page.locator('.kig-service-hero').screenshot({path:`${gallery}/${width}-${photo}.png`});
          if (photo === 'due-diligence') await page.locator('footer').screenshot({path:`${gallery}/${width}-footer.png`});
        }
        await page.getByRole('link',{name:'What you get',exact:true}).click();
        assert.equal(new URL(page.url()).hash,'#deliverables');
        await page.locator('.kig-service-hero a.kig-service-action').click();
        await page.waitForFunction(value => document.querySelector('#kig-contact-form [name=inquiry_type]')?.value === value, expected);
        assert.equal(await page.locator('#kig-contact-form [name=inquiry_type]').inputValue(),expected);
      }
      for (const [i,path] of templates.entries()) {
        await page.goto(`${base}${path}`,{waitUntil:'domcontentloaded'});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`overflow at ${path}`);
        assert.equal(await page.locator('.kig-service-hero').count(),0);
        assert.equal(await page.locator('.kig-nav-drop-menu a').first().getAttribute('href'),'/counterparty-deal-intelligence');
        if (path === '/') {
          const actions = page.locator('.hero-actions a');
          assert.equal(await actions.count(),1);
          assert.equal(await page.locator('body > .hero a').count(),1);
          assert.match(await actions.innerText(), /Request a Proposal/i);
          assert.equal(await page.getByText('Start with a few lines. No account or booking required.',{exact:true}).count(),0);
        }
        if (path !== '/404') {
          const marks=await page.locator('.kig-footer .kig-press img').evaluateAll(xs=>xs.map(x=>[x.getBoundingClientRect().width,x.getBoundingClientRect().height]));
          assert.equal(marks.length,4);
          assert.ok(marks.every(([w,h])=>w<=73 && h<=22),path);
        }
        if (gallery && (width===390||width===1440)) {
          await page.evaluate('document.fonts.ready');
          await page.screenshot({path:`${gallery}/${width}-template-${i}.png`});
        }
      }
      await page.goto(`${base}/about`);
      assert.doesNotMatch(await page.content(),/Guy Daniel|team-guy/i);
      assert.equal((await page.request.get(`${base}/images/team-guy.webp`)).status(),404);
    } finally {await browser.close();}
  });
}

test('no public Guy Daniel roster entry, metadata or portrait',()=>{
  const pages=[...fs.readdirSync('.').filter(x=>x.endsWith('.html')),...fs.readdirSync('insights').filter(x=>x.endsWith('.html')).map(x=>`insights/${x}`)];
  for (const p of pages) assert.doesNotMatch(fs.readFileSync(p,'utf8'),/Guy Daniel|team-guy/i,p);
  assert.equal(fs.existsSync('images/team-guy.webp'),false);
});
