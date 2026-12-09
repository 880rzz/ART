import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { projectContactDisclosures } from '../scripts/project-contact-disclosures.mjs';

const links = [
  '<a href="mailto:hello@example.test">hello@example.test</a>',
  '<a class="btn" href="mailto:hello@example.test?subject=Archive%20use">Ask about archive use</a>',
  '<a href="tel:+431234567">+43 1234567</a>',
  '<a href="/contact/">Contact form</a>'
].join(' · ');
const schema = '<script type="application/ld+json">{"email":"hello@example.test","telephone":"+431234567"}</script>';
const fixture = `<!doctype html><html lang="de-AT"><body><p id="art-contact-value-1">${links}</p>${schema}</body></html>`;
const output = projectContactDisclosures(fixture, 'test');
assert.equal((output.match(/data-art-contact-reveal aria-expanded="false"/g) || []).length, 3);
assert.match(output, />E-Mail-Adresse anzeigen<\/button>/);
assert.match(output, />Telefonnummer anzeigen<\/button>/);
assert.match(output, /aria-controls="art-contact-value-2"/);
assert.match(output, /class="btn art-contact-reveal"[^>]+>Ask about archive use<\/button>/);
assert.match(output, /href="mailto:hello@example.test\?subject=Archive%20use"[^>]+hidden data-art-contact-value/);
assert.ok(output.includes(schema));
assert.ok(output.includes('<a href="/contact/">Contact form</a>'));
assert.equal(projectContactDisclosures(output, 'test'), output);
assert.equal(projectContactDisclosures('<section>No shell</section>', 'test'), '<section>No shell</section>');

const files = execFileSync('git',['ls-files','-z','*.html'],{encoding:'utf8'}).split('\0').filter(Boolean);
let checked = 0;
for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  const hrefs = (value) => [...value.matchAll(/<a\b[^>]*\shref=(["'])((?:mailto:|tel:)[^"']+)\1[^>]*>/gi)].map((hit) => hit[0]);
  const inputLinks = hrefs(html);
  if (!inputLinks.length) continue;
  const projected = projectContactDisclosures(html, 'test');
  const after = hrefs(projected);
  assert.equal(after.length, inputLinks.length, file+': all contact links retained');
  assert.ok(after.every((tag) => / hidden data-art-contact-value>$/i.test(tag)), file+': contact exposed before being revealed');
  assert.equal((projected.match(/data-art-contact-runtime/g) || []).length, 1, file+': one boot script');
  assert.equal((projected.match(/data-art-contact-reveal aria-expanded="false"/g) || []).length,inputLinks.length,file+': every link has a paired control');
  const content = projected
    .replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, '')
    .replace(/<a\b[^>]*data-art-contact-value>[\s\S]*?<\/a>/gi, '');
  assert.doesNotMatch(content, /hello@norbertbanhalmi\.com|\+\s*(?:43|36)\s*(?:[\d ()-]){7,}/i,file+': escaped raw contact text or labels');
  const expected = file.startsWith('hu/') ? 'E-mail-cím megjelenítése'
    : file.startsWith('de-at/') ? 'E-Mail-Adresse anzeigen' : 'Show email address';
  assert.ok(projected.includes(expected),file+': localized default disclosure');
  checked += 1;
}
assert.ok(checked >= 96);
console.log(`ART: ${checked} contact-bearing pages and three localized keyboard-ready disclosure labels passed the artifact projection.`);
