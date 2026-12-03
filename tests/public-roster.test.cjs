const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.resolve(__dirname, '..');

test('removed advisor is absent from the public home and About pages and assets', () => {
  const about = fs.readFileSync(path.join(root, 'about.html'), 'utf8');
  const roster = about.split('<div class="team-grid team-grid-all">')[1].split('</section>')[0];
  assert.equal([...roster.matchAll(/<article(?:\s|>)/g)].length, 6);
  for (const page of ['index.html', 'about.html']) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.doesNotMatch(html, /<a\b[^>]*href="\/about#[^"]+"/, page);
    for (const script of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const schema = JSON.parse(script[1]);
      if (schema['@type'] === 'Organization') assert.equal(schema.member, undefined, page);
    }
  }
});
