import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transformJsonLdScripts } from '../scripts/harden-machine-layer.mjs';
const pages=['exhibitions/ebredes.html','hu/exhibitions/ebredes.html','de-at/exhibitions/ebredes.html'];
const core=JSON.parse(fs.readFileSync('data/machine-core.json','utf8'));
const authority=core.artisticIntentProjection.authorityPages;
for(const path of pages){
 const html=fs.readFileSync(path,'utf8');
 const main=html.split('<main')[1]?.split('</main>')[0]||'';
 const order=['data-archive-facts="true"','id="ebredes-book-context-title"','id="galwrap"','id="ebredes-film-title"','id="nude-authority-title"','id="akt-referenciak"','id="record-depth-title"','id="project-evidence-title"','id="next-chapter-title"','id="ebredes-editorial-context-title"'];
 let position=-1;
 for(const marker of order){const at=main.indexOf(marker);assert.ok(at>position,path+': wrong visual reading order or missing '+marker);position=at;assert.equal(main.split(marker).length-1,1,path+': duplicate '+marker)}
 const gallery=main.match(/<section\b[^>]*id="akt-referenciak"[^>]*>([\s\S]*?)<\/section>/)[1];
 const figures=[...gallery.matchAll(/<figure role="button" tabindex="0" aria-label="([^"]+)"><img src="(https:\/\/www\.banhalmiphotography\.com[^"]+)" alt="([^"]+)" loading="lazy" decoding="async" referrerpolicy="no-referrer" crossorigin="anonymous"><figcaption>([^<]+)<\/figcaption><\/figure>/g)];
 const refs=figures.map(x=>new URL(x[2]).pathname);
 assert.equal(figures.length,16,path+': 16 public reference works with accessible thumbnails');
 assert.ok(figures.every(x=>x[1]===x[3]&&x[3]===x[4]));
 assert.match(gallery,/<ul class="collage ebredes-reference-grid" id="ebredes-adult-works" aria-labelledby="ebredes-references-title">/);
 assert.doesNotMatch(gallery,/<button\b|<template\b|<(?:ul|div)[^>]+ hidden|<noscript\b/);
 assert.doesNotMatch(html,/data-ebredes-reveal|ebredes-adult-gallery\.js/);
 assert.match(html,/<meta name="rating" content="adult">/);
 assert.deepEqual(refs,["/assets/img/fine-art/archive-extended/banhalmi-art-archive-07-low-key-body-study.webp","/assets/img/fine-art/archive-extended/banhalmi-art-archive-09-tattooed-body-detail.webp","/assets/img/fine-art/archive-extended/banhalmi-art-archive-19-monochrome-intimate-portrait.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-02-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-05-horizontal-light.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-07-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-09-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-11-vertical-balanced.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-13-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-14-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-16-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-17-horizontal-balanced.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-19-vertical-balanced.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-20-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-21-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-22-vertical-deep.webp"],path+': exact BANHALMI 18+ source order');
 assert.match(main,/href="#akt-referenciak"/);
 assert.doesNotMatch(html,/artistic-nude-enquiry|ebredes-disclosure--enquiry|data-ebredes-written-enquiry/);
 const keys=['book','films','press','artist','later','editorial'];
 const details=[...main.matchAll(/<details class="record-supporting ebredes-disclosure--([a-z]+)">\s*<summary><span>([^<]+)<\/span><\/summary>([\s\S]*?)<\/details>/g)];
 assert.deepEqual(details.map(m=>m[1]),keys,path+': supporting panels are present and closed by default');
 const inside=Object.fromEntries(details.map(m=>[m[1],m[3]]));
 assert.match(inside.films,/id="ebredes-film-title"/);
 assert.match(inside.films,/youtu\.be\/npJ6YeYxQ64/);
 assert.match(inside.press,/<a href="https:\/\//);
 const prefix=path.slice(0,-'exhibitions/ebredes.html'.length);
 const nextBook=prefix+'books/book-anovilaga.html';
 const nextBookLink='href="/'+nextBook+'"';
 assert.equal(inside.later.split(nextBookLink).length-1,1,path+': next chapter must link the localized A Nő világa book exactly once');
 const bookHtml=fs.readFileSync(nextBook,'utf8');
 assert.ok(bookHtml.includes('<link rel="canonical" href="https://www.banhalmi.art/'+nextBook+'">'),path+': next book must be the canonical locale page');

 assert.ok(details.every(m=>!m[3].includes('id="galwrap"')&&!m[3].includes('id="akt-referenciak"')&&!m[3].includes('data-archive-facts')),path+': archival exhibition and galleries must remain outside the disclosures');

 const geo=[...main.matchAll(/<p id="ebredes-geography">([^<]+)<\/p>/g)];
 assert.equal(geo.length,1,path+': missing or duplicated artist/venue distinction');
 assert.match(geo[0][1],/Budapest/);
 assert.match(geo[0][1],/Vienna|Bécs|Wien/);
 assert.ok(main.indexOf('id="ebredes-geography"')<main.indexOf('data-archive-facts'));
 const facts=main.match(/<section[^>]*data-archive-facts="true"[^>]*>(.*?)<\/section>/s)[1];
 assert.match(facts,/Budapest · Noszvaj · Veszprém/);
 assert.doesNotMatch(facts,/Vienna|Bécs|Wien/);
 const intent=Object.values(authority).find(x=>x.path===path);
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
 const refGallery=schema.find(x=>x['@type']==='ImageGallery');
 assert.equal(refGallery.isFamilyFriendly,false);
 assert.equal(refGallery.associatedMedia.length,figures.length);
 for (const [i, record] of refGallery.associatedMedia.entries()){
  assert.equal(record.contentUrl,figures[i][2]);
  assert.equal(record['@id'],record.contentUrl+'#image');
  assert.equal(record.creator['@id'],'https://www.banhalmi.art/#about');
  assert.equal(record.copyrightHolder['@id'],record.creator['@id']);
  assert.match(record.copyrightNotice,/All rights reserved\.$/);
  assert.equal(record.license,'https://www.banhalmiphotography.com/terms-conditions/');
  const ownerContact = 'https://www.banhalmi.art/' + (path.startsWith('hu/') ? 'hu/' : path.startsWith('de-at/') ? 'de-at/' : '') + '#contact';
  assert.equal(record.acquireLicensePage, ownerContact);
  assert.equal(record.isFamilyFriendly,false);
 }

 const projectionOptions={
  maxAssociatedMedia:core.schemaPolicy.homepageImageGalleryRepresentativeLimit,
  dateModified:'2026-12-12T00:00:00Z',
  professionalIdentityMirror:core.professionalIdentityMirror,
  personAuthority:core.person,
 };
 const referenceId=intent.url+'#ebredes-reference-gallery';
 const projectArchive=opts=>JSON.parse(transformJsonLdScripts(html,opts).html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'].find(node=>node['@id']===referenceId);
 assert.equal(projectArchive(projectionOptions).associatedMedia.length,12,path+': generic representative gallery limit must stay 12');
 assert.deepEqual(projectArchive({...projectionOptions,archiveReferenceGalleryId:referenceId}).associatedMedia,refGallery.associatedMedia,path+': production must preserve all 16 original per-image rights records as data');
  const page=schema.find(x=>x['@type']==='WebPage');
 assert.equal(page.name,intent.pageTitle,path+': source and production page titles diverge');
 assert.equal(page.description,intent.metaDescription,path+': source and production archive descriptions diverge');
 const imgs=[...main.matchAll(/<img\b[^>]*src="\/assets\/img\/exhibitions\/ebredes\/ebredes-\d+\.webp"[^>]*>/g)];
 assert.equal(imgs.length,18,path+': exhibition gallery must keep 18 original photographs');
 assert.ok(imgs.every(m=>/\balt="[^"]+"/.test(m[0])),path+': descriptive image alternative text missing');
 assert.equal((main.match(/<section\b/g)||[]).length,(main.match(/<\/section>/g)||[]).length,path+': invalid section hierarchy');
 assert.equal((main.match(/<div\b/g)||[]).length,(main.match(/<\/div>/g)||[]).length,path+': invalid layout hierarchy');
 assert.ok(html.includes('978-963-12-8663-2'),path+': historical book provenance missing');
 assert.ok(!html.includes('data-artistic-nude-enquiry')&&!html.includes('data-artistic-nude-service'),path+': commercial offer inserted into ART');
}
console.log('Ébredés 3-language archival reading order, 18 original images, authority boundary PASS');

console.log('Ébredés no-gate markup, localized captions and 16 evidence-matched licensing records PASS');
