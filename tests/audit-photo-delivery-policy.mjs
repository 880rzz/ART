import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8');
const contracts = {
  "index.html": [
    "The photograph is made in the camera",
    "Each new photograph I deliver under an individual agreement has its own reference, so it can be matched to the applicable licence",
    "AI editing by the recipient is covered only by a separate written agreement for individually licensed photographs"
  ],
  "hu/index.html": [
    "A kép a kamerában készül",
    "Minden új, egyedi megállapodás alapján átadott fénykép saját azonosítót kap, így visszakereshető, hogy melyik licenc vonatkozik rá",
    "Egyedileg licencelt fotót az átvevő csak külön írásbeli megállapodás alapján módosíthat AI-val"
  ],
  "de-at/index.html": [
    "Das Bild entsteht in der Kamera",
    "Jede neu und auf Grundlage einer individuellen Vereinbarung bereitgestellte Fotografie erhält eine eigene Referenz",
    "Eine KI-Bearbeitung durch die Empfängerin oder den Empfänger setzt bei individuell lizenzierten Fotografien eine gesonderte schriftliche Vereinbarung voraus"
  ]
};
for (const [path, clauses] of Object.entries(contracts)) {
  const page = read(path);
  const section = page.match(/<section id="photo-process"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(section, path + ': public process and rights section');
  assert.match(section[0], /aria-labelledby="photo-process-title"/);
  assert.match(section[1], /<h2 id="photo-process-title">/);
  for (const clause of clauses) assert.ok(section[1].includes(clause), path + ': ' + clause);
}
const policy = JSON.parse(read('data/machine-core.json')).photoDeliveryPolicy;
assert.match(policy.process, /No AI generation, retouching or alteration/);
assert.match(policy.reference, /not authentication/);
assert.match(policy.rights, /separate written agreement.*Existing public licences remain in force/);
assert.equal(policy.routes.length, 3);
assert.ok(read('ai.txt').includes(policy.rights));
assert.match(read('llms.txt'), /Recipient AI editing needs a separate written agreement; existing public licences are unaffected/);
const generator = read('scripts/harden-machine-layer.mjs');
for (const output of ['ai.txt', 'llms.txt']) {
  const line = generator.split('\n').find(line => line.includes("writeFileSync(path.join(root, '" + output + "')"));
  assert.ok(line?.includes('photoPolicy'), output + ': retain policy in production projection');
}
console.log('Photo workflow and licensing policy passed across EN, HU, DE-AT and both machine guides.');
