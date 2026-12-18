const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('@playwright/test');
const base=process.env.KIG_TEST_URL || 'http://127.0.0.1:8808';
const edge=['/about','/dashboards','/counterparty-deal-intelligence','/request-proposal'];
test('Core pages align to one reading edge and the fallback fits its viewport', async()=>{
 const browser=await chromium.launch();
 try {
  for(const width of [320,390,768,1024,1440]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   for(const route of [...edge,'/404']){
    await page.goto(base+route,{waitUntil:'domcontentloaded'});
    const m=await page.evaluate(()=>({h1:document.querySelector('h1').getBoundingClientRect().left, width:document.documentElement.scrollWidth,footer:document.querySelector('.kig-footer-top').getBoundingClientRect().left}));
    assert.ok(m.width<=width+1,`${route} overflows at ${width}: ${m.width}`);
    if(route!=='/404') assert.ok(Math.abs(m.h1-m.footer)<2,`${route} has mismatched heading/footer edges at ${width}: ${m.h1}/${m.footer}`);
    const settings=page.locator('#visitor-tracking-preferences');
    await settings.waitFor();
    assert.equal(await settings.getAttribute('open'),null);
   }
   await page.close();
  }
 } finally { await browser.close(); }
});
test('Homepage leads with diligence; the illustrative dashboard is one click away',async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  assert.match(await page.locator('#services h3').first().innerText(),/due diligence/i);
  assert.doesNotMatch(await page.locator('.hero').innerText(),/sample signals|anomaly detected/i);
  await page.getByRole('button',{name:'Decline',exact:true}).click();
  await page.getByRole('link',{name:'Explore dashboard capabilities'}).click();
  assert.match(page.url(),/\/dashboards#capabilities$/);
  await page.getByRole('link',{name:'See an illustrative dashboard'}).click();
  assert.match(page.url(),/#monitor$/);
  assert.match(await page.locator('#monitor').innerText(),/no live feeds/i);
 } finally { await browser.close(); }
});
