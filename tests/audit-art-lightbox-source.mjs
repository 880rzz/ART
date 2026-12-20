import assert from 'node:assert/strict';
import fs from 'node:fs';

const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
const pages = [...sitemap.matchAll(/<loc>https:\/\/www\.banhalmi\.art\/([^<]*)<\/loc>/g)]
  .map(([, p]) => p.endsWith('/') || !p ? p + 'index.html' : p);
let galleries = 0;
for (const path of pages) {
  const html = fs.readFileSync(path, 'utf8');
  if (!html.includes('id="lb"')) continue;
  galleries++;
  assert.match(html, /id="lb" role="dialog" aria-modal="true" aria-hidden="true"/, path);
  assert.equal((html.match(/<script defer src="\/assets\/js\/art-lightbox\.js\?v=[^"]+"><\/script>/g) ?? []).length, 1, path);
  assert.doesNotMatch(html, /var lb=document\.getElementById\('lb'\)/, path);
  for (const control of ['lb-close', 'lb-nav lb-prev', 'lb-nav lb-next']) {
    const label = html.match(new RegExp(`<button class="${control}" type="button" aria-label="([^"]+)"`));
    assert.ok(label && label[1].length > 2, `${path}: ${control} needs a descriptive localized label`);
  }
  if (path.includes('/ebredes.html')) {
    assert.match(html, /id="ebredes-adult-works"/, path);
    assert.match(html, /<meta name="rating" content="adult">/, path);
  }
  if (/(?:^|\/)exhibitions\//.test(path)) {
    assert.equal((html.match(/data-art-work-inquiry/g) ?? []).length, 1, path);
    assert.match(html, /href="mailto:hello@norbertbanhalmi\.com\?subject=[^"]+&amp;body=[^"]+" data-art-work-inquiry/, path);
  }
}
assert.ok(galleries > 0, 'At least one gallery must be audited');
console.log(`${galleries} localized gallery dialogs: shared runtime, control labels and artwork inquiry paths verified`);
