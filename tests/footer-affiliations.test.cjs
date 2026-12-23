const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('all public footers retain the CSI badge without the ANN affiliation', () => {
  const root = path.resolve(__dirname, '..');
  const insights = path.join(root, 'insights');
  const pages = [root, insights].flatMap((dir) =>
    fs.readdirSync(dir).filter((name) => name.endsWith('.html')).map((name) => path.join(dir, name))
  );
  assert.ok(pages.length > 0);
  for (const page of pages) {
    const html = fs.readFileSync(page, 'utf8');
    const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/i)?.[0];
    assert.ok(footer, page);
    assert.doesNotMatch(footer, /anti[ -]narrative network|ann-logo|kig-ann/i, page);
    assert.match(footer, /\/images\/csi-professional-member\.png/, page);
    assert.match(footer, /CSI Professional Member · Cognitive Security Institute/, page);
  }
});
