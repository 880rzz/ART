import fs from 'node:fs';
import assert from 'node:assert/strict';
const data=JSON.parse(fs.readFileSync('data/book-publication-sources.json','utf8'));
assert.equal(Object.keys(data).length,5);
let count=0;
for(const [i,prefix] of ['','de-at/','hu/'].entries())for(const [id,rec] of Object.entries(data)){
 const path=prefix+'books/book-'+id+'.html',raw=fs.readFileSync(path,'utf8');
 const main=raw.match(/<main\b[\s\S]*?<\/main>/)[0];
 const source=main.match(/<!-- BOOK-PUBLICATION-SOURCES:START -->[\s\S]*?<!-- BOOK-PUBLICATION-SOURCES:END -->/g);
 assert.equal(source?.length,1,path+' publication block');
 assert.ok(source[0].includes('data-book-publication-sources="'+id+'"'));
 const graph=[...raw.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(([,s])=>JSON.parse(s)['@graph']||[]);
 const book=graph.find(x=>x['@type']==='Book');assert.ok(book,path);
 assert.equal(book.isbn.replaceAll('-',''),rec.isbn.replaceAll('-',''));
 assert.equal(book.headline,book.name);
 assert.deepEqual(book.citation,rec.sources.map(x=>({'@type':'CreativeWork',name:x.labels[i],url:x.url})));
 assert.equal(new Set(rec.sources.map(x=>x.url)).size,rec.sources.length);
 for(const row of rec.sources){const url=row.url.replaceAll('&','&amp;');assert.ok(main.includes('href="'+url+'"'),path+' missing '+url);assert.ok(source[0].split('href="'+url+'"').length<=2,path+' duplicate new source');}
 assert.ok(!source[0].includes('<iframe'),'no third-party embeds');
 if(id==='menopauza-szexi'){
  const image=graph.find(x=>x['@id']===book.image['@id']);assert.equal(image.creator.name,'PearlyArt – Jung Gyöngyi');assert.equal(image.license,undefined);
  assert.ok(main.includes('Platthy Ildikó')&&main.includes('Szentesi Szilvi'));
  const launch=book.subjectOf.find(x=>x['@type']==='Event');assert.equal(launch.startDate,'2026-11-13');assert.equal(launch.location.address.addressLocality,'Budapest');assert.ok(!book.sameAs.includes(launch.url));
 }
 assert.equal((main.match(/data-book-editorial-dossier=/g)||[]).length,1);
 count++;
}
assert.equal(count,15);
console.log('Five books, 15 localized publication source blocks, exact visible/citation parity, no duplicated new links or invented cover licensing: PASS');
