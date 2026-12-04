import assert from 'node:assert/strict';
import fs from 'node:fs';
const pages=['exhibitions/ebredes.html','hu/exhibitions/ebredes.html','de-at/exhibitions/ebredes.html'];
const authority=JSON.parse(fs.readFileSync('data/machine-core.json','utf8')).artisticIntentProjection.authorityPages;
for(const path of pages){
 const html=fs.readFileSync(path,'utf8');
 const main=html.split('<main')[1]?.split('</main>')[0]||'';
 const order=['data-archive-facts="true"','id="ebredes-book-context-title"','id="galwrap"','id="ebredes-film-title"','id="nude-authority-title"','id="record-depth-title"','id="project-evidence-title"','id="next-chapter-title"','id="ebredes-editorial-context-title"'];
 let position=-1;
 for(const marker of order){const at=main.indexOf(marker);assert.ok(at>position,path+': wrong visual reading order or missing '+marker);position=at;assert.equal(main.split(marker).length-1,1,path+': duplicate '+marker)}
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
