import assert from 'node:assert/strict';
import fs from 'node:fs';
import {projectLightbox,lightboxPages,lightboxRuntime} from '../scripts/harden-art-lightbox-focus.mjs';

const root=process.cwd();
const paths=lightboxPages(root);
const tags=(html)=>[...html.matchAll(/<(?:a|img|picture|source)\b[^>]*>/gi)].map(x=>x[0]);
const schema=(html)=>[...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi)].map(x=>x[0]);
let galleries=0, nonGallery=0;
for(const rel of paths){
 const before=fs.readFileSync(rel,'utf8'),after=projectLightbox(rel,before);
 assert.equal(projectLightbox(rel,after),after,rel+' idempotence');
 assert.deepEqual(tags(after),tags(before),rel+' exact links/media');
 assert.deepEqual(schema(after),schema(before),rel+' exact JSON-LD');
 if(!before.includes('id="lb"')){nonGallery++;assert.equal(after,before,rel+' non-gallery unchanged');continue;}
 galleries++;
 assert.match(after,/id="lb" role="dialog" aria-modal="true" aria-hidden="true"/,rel);
 assert.match(after,/<img src="\/assets\/img\/favicon\.svg" alt="" aria-hidden="true" data-lightbox-placeholder>/,rel);
 assert.equal(after.split(lightboxRuntime).length,2,rel+' exactly one runtime');
 assert.doesNotMatch(after,/var lb=document\.getElementById\('lb'\)/,rel);
 const labels=rel.startsWith('hu/')?['Előző kép','Következő kép']:rel.startsWith('de-at/')?['Vorheriges Bild','Nächstes Bild']:['Previous image','Next image'];
 for(const [idx,direction] of ['prev','next'].entries())assert.match(after,new RegExp('<button\\b[^>]*class="lb-nav lb-'+direction+'"[^>]*aria-label="'+labels[idx]+'"'),rel);
 if(rel.includes('/ebredes.html')||rel==='exhibitions/ebredes.html'){
  assert.match(after,/id="ebredes-adult-works"/,rel);
  assert.match(after,/<meta name="rating" content="adult">/,rel);
 }
}
assert.equal(galleries,93);assert.equal(nonGallery,3);
const code=fs.readFileSync('assets/js/art-lightbox.js','utf8');
for(const token of ['window.__lbCollect','aria-haspopup','aria-hidden','background.push(sibling)','sibling.inert = true','closeButton.focus','restoreFocus(previousOpener)','event.shiftKey','Escape','ArrowLeft','ArrowRight','source.currentSrc','referrerpolicy','#ebredes-adult-works','item.closest(adultSection) === scope'])assert.ok(code.includes(token),token);
assert.match(fs.readFileSync('assets/css/site.css','utf8'),/#lb\{position:fixed;inset:0;z-index:2147483002;/);
console.log('ART lightbox source projection: 96 documents, 93 localized accessible dialogs, exact links/media/JSON-LD preserved.');
