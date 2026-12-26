import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = path => fs.readFileSync(path, 'utf8');

const forbidden = new Map([
  ['curators.html', ['first professional photo studio of the Hungarian Defence Forces', "The Japan Times covered how I renewed the brand's communication"]],
  ['hu/curators.html', ['első professzionális fotóstúdióját', 'hogyan újítottam meg a márka magyarországi kommunikációját']],
  ['de-at/curators.html', ['erste professionelle Fotostudio der Ungarischen Streitkräfte', 'wie ich die Markenkommunikation in Ungarn erneuert habe']],
  ['oeuvre-context.json', ['The first professional photo studio of the Hungarian Defence Forces']],
  ['exhibitions/theframe.html', ['For my twentieth year in photography']],
  ['hu/exhibitions/theframe.html', ['A fotózásban töltött huszadik évemre']],
  ['de-at/exhibitions/theframe.html', ['Zu meinem zwanzigsten Jahr in der Fotografie']],
  ['exhibitions/themensdream.html', ['A few years later everyone was there']],
  ['hu/exhibitions/themensdream.html', ['Pár évvel később mindenki ott volt']],
  ['de-at/exhibitions/themensdream.html', ['Ein paar Jahre später waren alle dort']],
  ['exhibitions/touch-wien.html', ['people go weeks without being touched by anyone']],
  ['hu/exhibitions/touch-wien.html', ['emberek hetekig nem érintenek meg senkit']],
  ['de-at/exhibitions/touch-wien.html', ['Menschen wochenlang von niemandem berührt werden']],
  ['de-at/exhibitions/euforia.html', ['Completed · documented', 'charismatische Person']],
  ['hu/index.html', ['az vezetői portréfotózás']],
  ['exhibitions/anovilaga.html', ['>beszámoló</a>']],
  ['de-at/exhibitions/anovilaga.html', ['>beszámoló</a>']],
  ['exhibitions/fotokiallitas8.html', ['>beszámoló</span>']],
  ['de-at/exhibitions/fotokiallitas8.html', ['>beszámoló</span>']],
  ['de-at/exhibitions/teislehetsz.html', ['>video riport</a>']],
  ['de-at/exhibitions/fotokiallitas4.html', ['>riport film</a>']],
]);

for (const [path, tokens] of forbidden) {
  const source = read(path);
  for (const token of tokens) assert(!source.includes(token), `${path}: retired editorial claim/label returned: ${token}`);
}

// The data already has an open project horizon; all rendered dossiers must
// preserve it, including the separate Hungarian life-journey markup.
const journey = JSON.parse(read('data/life-journey.json'));
const euforiaStage = journey.stages.find(stage => stage.id === 'euforia');
for (const [lang, file] of [['en','curators.html'],['hu','hu/curators.html'],['de','de-at/curators.html']]) {
  const stage = read(file).match(/<article\b[^>]*id="journey-euforia"[\s\S]*?<\/article>/)?.[0];
  assert(stage, `${file}: EUFÓRIA timeline missing`);
  const expected = euforiaStage?.range?.[lang] ?? euforiaStage?.period?.[lang];
  assert(expected, `life-journey.json: ${lang} EUFÓRIA horizon missing`);
  assert(stage.includes(expected), `${file}: EUFÓRIA horizon differs from the documented open project range`);
  assert(!/2026[–-]2027/.test(stage), `${file}: unsupported EUFÓRIA end year returned`);
}

const euforiaDe = read('de-at/exhibitions/euforia.html');
assert(euforiaDe.includes('<title>EUFÓRIA — Die Anatomie der Präsenz — BANHALMI ART</title>'));
assert(euforiaDe.includes('<h1>EUFÓRIA — Die Anatomie der Präsenz</h1>'));
assert(euforiaDe.includes('„Die Anatomie der Gegenwart — ein Blick, der die Zeit anhält.“'), 'Historical critique title must remain verbatim');

const registry = JSON.parse(read('archive-record-registry.json'));
const find = (language, slug) => registry.records.find(r => r.language === language && r.slug === slug);
assert.equal(find('de-AT', 'euforia')?.title, 'EUFÓRIA — Die Anatomie der Präsenz');
assert.equal(find('en', 'theframe')?.description, 'For The Frame — 20 Years, I did something slightly perverse: I printed nothing.');
assert.equal(find('de-AT', 'theframe')?.description, 'Für The Frame — 20 Jahre tat ich etwas leicht Perverses: Ich druckte nichts.');

console.log('Editorial claim integrity passed: firstness, chronology, multilingual labels and visible/machine parity are guarded.');

/* VIPACH Business is a project affiliation, not a new legal entity or an ART
 * founder/parent-organisation claim. This state changes only with verified
 * registration and a documented controller transition. */
const institutions = JSON.parse(read('institutional-relations.jsonld'));
const oeuvre = JSON.parse(read('oeuvre-context.json'));
const businessId = 'https://business.vipach.at/#service';
const business = institutions['@graph'].find(node => node['@id'] === businessId);
assert(business && business['@type'] === 'Project', 'VIPACH Business project must use the shared project identity');
assert(!institutions['@graph'].some(node => node['@id'] === 'https://business.vipach.at/#organization'), 'Retired business legal entity identity returned');
for (const key of ['founder','parentOrganization','provider','sponsor']) assert(!(key in business), 'Unverified VIPACH Business role: '+key);
assert.match(business.description, /UKKV Wien founding initiative as intended project sponsor/);
assert.match(business.description, /not a completed legal or data-controller transfer/);
assert.match(business.description, /current responsibilities are set out in the projects’ legal notices/);
assert(business.subjectOf?.some(node => node.url === 'https://form.vipach.at/'), 'VIPACH Form project relationship missing');
assert.equal(oeuvre.institutionalPractice.relatedProfessionalPlatform['@id'], businessId);
assert.equal(oeuvre.institutionalPractice.relatedProfessionalPlatform.intendedProjectSponsor,'UKKV Wien (association in formation)');
assert(!('role' in oeuvre.institutionalPractice.relatedProfessionalPlatform), 'Retired founder/strategic lead role returned');
assert.equal(oeuvre.institutionalPractice.relatedProfessionalPlatform.relatedForm,'https://form.vipach.at/');
assert.equal(oeuvre.institutionalPractice.relatedProfessionalPlatform.relationshipToOeuvre,business.description);
assert(institutions['@graph'].some(node => node['@id'] === 'https://www.vipach.at/#organization' && node.founder?.['@id'] === 'https://www.banhalmi.art/#about'), 'Verified cultural VIPACH founder role lost');
console.log('VIPACH Business project and transitional controller boundary preserved.');
