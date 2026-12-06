import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const pages=['exhibitions/ebredes.html','hu/exhibitions/ebredes.html','de-at/exhibitions/ebredes.html'];
const authority=JSON.parse(fs.readFileSync('data/machine-core.json','utf8')).artisticIntentProjection.authorityPages;
for(const path of pages){
 const html=fs.readFileSync(path,'utf8');
 const main=html.split('<main')[1]?.split('</main>')[0]||'';
 const order=['data-archive-facts="true"','id="ebredes-book-context-title"','id="galwrap"','id="ebredes-film-title"','id="nude-authority-title"','id="akt-referenciak"','id="artistic-nude-enquiry"','id="record-depth-title"','id="project-evidence-title"','id="next-chapter-title"','id="ebredes-editorial-context-title"'];
 let position=-1;
 for(const marker of order){const at=main.indexOf(marker);assert.ok(at>position,path+': wrong visual reading order or missing '+marker);position=at;assert.equal(main.split(marker).length-1,1,path+': duplicate '+marker)}
 const gallery=main.match(/<section\b[^>]*id="akt-referenciak"[^>]*>([\s\S]*?)<\/section>/)[1];
 const refs=[...gallery.matchAll(/data-ebredes-src="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(refs,["/assets/img/fine-art/archive-extended/banhalmi-art-archive-07-low-key-body-study.webp","/assets/img/fine-art/archive-extended/banhalmi-art-archive-09-tattooed-body-detail.webp","/assets/img/fine-art/archive-extended/banhalmi-art-archive-19-monochrome-intimate-portrait.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-02-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-05-horizontal-light.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-07-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-09-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-11-vertical-balanced.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-13-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-14-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-16-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-17-horizontal-balanced.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-19-vertical-balanced.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-20-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-21-vertical-deep.webp","/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-22-vertical-deep.webp"],path+': exact BANHALMI 18+ source order');
 assert.match(gallery,/<template data-ebredes-works>/);
 assert.doesNotMatch(gallery,/<img\b|\bhref="[^"]+\.webp|\ssrc="/,path+': no gated image requests or direct links in source HTML');
 assert.match(gallery,/<button[^>]+data-ebredes-reveal hidden[^>]+aria-expanded="false"/);
 assert.match(gallery,/<ul[^>]+id="ebredes-adult-works" hidden/);
 assert.match(html,/src="\/assets\/js\/ebredes-adult-gallery\.js"/);
 assert.match(main,/href="#akt-referenciak"/);
 assert.match(main,/href="#artistic-nude-enquiry"/);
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

const gateScript=fs.readFileSync('assets/js/ebredes-adult-gallery.js','utf8');
const writes=[];
const node=tag=>({tag,children:[],dataset:{},append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},setAttribute(key,value){this[key]=value},set src(value){writes.push([value,this.loading,this.referrerPolicy,this.crossOrigin])}});
const button=Object.assign(node('button'),{hidden:true,textContent:'Show',dataset:{hideLabel:'Hide'},addEventListener(name,fn){assert.equal(name,'click');this.click=fn}});
const target=Object.assign(node('ul'),{hidden:true});
const template={content:{querySelectorAll:()=>[
{dataset:{ebredesSrc:'/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-02-vertical-deep.webp',ebredesCaption:'Caption'}},
{dataset:{ebredesSrc:'https://example.com/image.webp',ebredesCaption:'Must not load'}}]}};
const owner={querySelector:s=>s==='[data-ebredes-reveal]'?button:s==='#ebredes-adult-works'?target:template};
vm.runInNewContext(gateScript,{document:{querySelector:()=>owner,createElement:node,createDocumentFragment:()=>node('fragment')}});
assert.equal(button.hidden,false);
assert.equal(target.hidden,true);
assert.deepEqual(writes,[],'no image requests prior to confirmation');
button.click();
assert.equal(target.hidden,false);
assert.equal(button['aria-expanded'],'true');
assert.equal(writes.length,1,'only allowlisted source image paths');
assert.deepEqual(writes[0],['https://www.banhalmiphotography.com/assets/img/fine-art/service-gallery/banhalmi-fine-art-study-02-vertical-deep.webp','lazy','no-referrer','anonymous']);
button.click();
assert.equal(target.hidden,true);
assert.equal(button['aria-expanded'],'false');
assert.deepEqual(target.children,[]);
console.log('Ébredés 18+ click-to-reveal, anonymous image load and hide contract PASS');
