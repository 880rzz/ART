import assert from 'node:assert/strict';
import fs from 'node:fs';
const base='https://www.banhalmi.art/';
const decode=s=>s.replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'");
for(const [prefix,dossier] of [['','Curatorial dossier'],['hu/','kurátori dosszié'],['de-at/','Kuratorisches Dossier']]){
 for(const [path,type] of [[prefix+'curators.html','CollectionPage'],[prefix+'private-photography.html','WebPage']]){
  const html=fs.readFileSync(path,'utf8'),title=decode(html.match(/<title>([^<]*)<\/title>/i)[1]);
  const meta=k=>decode(html.match(new RegExp('<meta (?:name|property)="'+k+'" content="([^"]*)"','i'))[1]);
  const nodes=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].flatMap(([,body])=>{let j=JSON.parse(body);return j['@graph']??[j]});
  const node=nodes.find(x=>x['@id']===base+path+'#webpage' && x['@type']===type);
  assert(node,path+' missing primary page node');assert.equal(node.name,title,path+' schema page name');assert.equal(meta('og:title'),title,path);assert.equal(meta('twitter:title'),title,path);
  if(type==='CollectionPage')assert(title.includes(dossier),path);
  else{let desc=meta('description');assert.equal(meta('og:description'),desc,path);assert.equal(meta('twitter:description'),desc,path);assert.equal(node.description,desc,path);assert(desc.length>=100&&desc.length<=155,path);assert.doesNotMatch(desc,/booking|quotation|price request|megrendelés|ajánlatkérés|Buchung|Angebot anfordern/i,path);}
 }
}
console.log('ART archive and curator page search/social/schema identity metadata aligned across three locales.');
