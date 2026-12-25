import fs from 'node:fs';
import assert from 'node:assert/strict';

const parts=['context','photograph','interpretation','provenance','circulation'];
const pages=[
  [
    "",
    {
      "peter": "Péter Magyar: portrait and sources",
      "azahriah": "Azahriah: concert portrait and sources",
      "fellegi": "Ádám Fellegi: Beethoven recital and sources",
      "bence": "Péter Bence: arena portrait and sources"
    }
  ],
  [
    "hu/",
    {
      "peter": "Magyar Péter: portré és források",
      "azahriah": "Azahriah: koncertportré és források",
      "fellegi": "Fellegi Ádám: Beethoven-est és források",
      "bence": "Péter Bence: arénaportré és források"
    }
  ],
  [
    "de-at/",
    {
      "peter": "Péter Magyar: Porträt und Quellen",
      "azahriah": "Azahriah: Konzertporträt und Quellen",
      "fellegi": "Ádám Fellegi: Beethoven-Abend und Quellen",
      "bence": "Péter Bence: Arena-Porträt und Quellen"
    }
  ]
];
const inventories=[];
for(const [prefix,expectedSummaries] of pages){
 const path=prefix+'exhibitions/euforia.html',html=fs.readFileSync(path,'utf8');
 const openings=[...html.matchAll(/<details\b[^>]*data-euforia-record="([^"]+)"[^>]*>/g)];
 const ids=openings.map(m=>m[1]);
 assert.ok(ids.length>=4,path+': every existing and future work needs a disclosure');
 assert.deepEqual(ids.slice().sort(),Object.keys(expectedSummaries).sort(),path+': every work has a specific localized summary');
 assert.equal(new Set(Object.values(expectedSummaries)).size,ids.length,path+': summary labels are unique within each locale');
 assert.equal(new Set(ids).size,ids.length,path+': record identifiers must be unique');
 assert.equal((html.match(/id="euforia-work-/g)||[]).length,ids.length,path+': every displayed work owns one record');
 for(const m of openings){
  assert.ok(!/\sopen(?:\s|=|>)/.test(m[0]),path+': records start closed');
  let depth=1,end=-1;
  const tags=/<\/?details\b[^>]*>/g;tags.lastIndex=m.index+m[0].length;
  for(let n;(n=tags.exec(html));){depth+=n[0].startsWith('</')?-1:1;if(!depth){end=n.index;break;}}
  assert.ok(end>m.index,path+': balanced disclosure '+m[1]);
  const body=html.slice(m.index,end);
  assert.match(body.slice(m[0].length),/^\s*<summary>[^<]+<\/summary>/,path+': direct summary');
  assert.equal(body.slice(m[0].length).match(/^\s*<summary>([^<]+)<\/summary>/)?.[1],expectedSummaries[m[1]],path+': exact localized work and photographic context');
  assert.deepEqual([...body.matchAll(/data-record-part="([^"]+)"/g)].map(x=>x[1]),parts,path+': five ordered topics for '+m[1]);
  for(const part of parts)assert.ok(body.includes('id="'+m[1]+'-record-'+part+'"'),path+': stable topic anchor '+part);
  if(m[1]==='peter')for(const id of ['euforia-public-history','peter-magyar-provenance','peter-magyar-portrait'])assert.ok(body.includes('id="'+id+'"'),path+': complete first-work dossier stays in its own disclosure');
  if(['fellegi','bence'].includes(m[1]))assert.ok(body.includes('data-record-status="collecting"'),path+': incomplete circulation record has an explicit status');
 }
 inventories.push(ids);
}
for(const ids of inventories.slice(1))assert.deepEqual(ids,inventories[0],'all languages expose the same works');
// Progress is a visible fact, not a promise of a completed exhibition.
for (const [file, progress] of [
  ['exhibitions/euforia.html','4 of 20 planned works documented'],
  ['hu/exhibitions/euforia.html','4 dokumentált mű a tervezett 20-ból'],
  ['de-at/exhibitions/euforia.html','4 von 20 geplanten Werken dokumentiert'],
]) {
  const page=fs.readFileSync(file,'utf8');
  assert.ok(page.includes(progress),file+': visible progress must distinguish documented and planned works');
}
const llm=fs.readFileSync('llms.txt','utf8');
assert.ok(llm.includes('four documented works, sixteen unassigned'),'Machine-readable project progress must match visible counts');
const css=fs.readFileSync('assets/css/site.css','utf8');
for(const token of ['.euforia-record>summary{font-size:1rem','.euforia-record-content{padding:clamp(.75rem,2vw,1.5rem);max-width:72ch','.euforia-record-content p{font-size:1rem;font-weight:400;line-height:1.65','.euforia-record-part+.euforia-record-part{margin-top:2rem'])assert.ok(css.includes(token),'canonical typography missing: '+token);
assert.ok(css.includes('.euforia-artwork{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))'),'desktop EUFORIA artwork contract must use two columns');
assert.ok(css.includes('@media(max-width:820px){\n .euforia-artwork,.euforia-artwork--reverse{grid-template-columns:1fr'),'EUFORIA artwork contract must collapse to one column at 820px');
assert.ok(css.includes('.euforia-artwork--reverse .euforia-artwork__media{order:1}')&&css.includes('.euforia-artwork--reverse .euforia-artwork__copy{order:0}'),'desktop reverse artwork must alternate image and copy while mobile restores image-first order');
assert.ok(css.includes('p.meta:has(>a[data-external="true"]){display:grid;grid-template-columns:repeat(2,minmax(0,1fr))'),'EUFORIA evidence links must use an aligned two-column grid');
assert.ok(css.includes('p.meta:has(>a[data-external="true"])>a{display:flex;align-items:center;width:100%'),'EUFORIA evidence links must own their full grid cell without separator drift');
assert.ok(css.includes('@media(max-width:700px){.euforia-artwork__copy .euforia-record-content p.meta:has(>a[data-external="true"]){grid-template-columns:1fr;}'),'EUFORIA evidence links must collapse to one column on small screens');
assert.ok(fs.existsSync('EUFORIA-GALLERY-CONTRACT.md'),'normative gallery rules must ship with source');

// Prevent reintroducing literal middle-dot separators as anonymous grid items.
for(const [prefix] of pages){
 const path=prefix+'exhibitions/euforia.html';
 const html=fs.readFileSync(path,'utf8');
 assert.ok(!/<\/a>\s*·\s*<a\b/.test(html),path+': adjacent evidence links must not have middle-dot separators');
 const evidence=[...html.matchAll(/<p class="meta">((?:(?!<\/p>)[\s\S])*?<a\b[^>]*data-external="true"[^>]*>[\s\S]*?<\/a>[\s\S]*?)<\/p>/g)];
 for(const group of evidence){
  const textOnly=group[1].replace(/<a\b[^>]*>[\s\S]*?<\/a>/g,'').trim();
  assert.ok(!/^[·\s]+$/.test(textOnly),path+': evidence group contains standalone separator text');
 }
}

console.log('EUFORIA gallery contract passed: every work, five ordered topics, localized closed disclosures, evidence containment and canonical typography.');
