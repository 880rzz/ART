import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const root=path.resolve(process.env.AUDIT_SITE_DIR||'.');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const data=JSON.parse(read('data/video-poster-evidence.json'));
const films=new Map(JSON.parse(read('data/video-evidence.json')).videos.map(v=>[v.id,v]));
const runtime=read('assets/js/responsive-header-system.js');
const list=runtime.match(/contextualPosterIds=new Set\((\[[^\n]*\])\);/);
assert.ok(list,'Only an explicit list of verified local posters may be used');
assert.equal(data.posters.length,25);
assert.deepEqual(JSON.parse(list[1]),data.posters.map(p=>p.id));
assert.equal(new Set(data.posters.map(p=>p.id)).size,data.posters.length);
assert.deepEqual(new Set([...data.posters.map(p=>p.id),
  ...Object.keys(data.neutral).filter(id=>!id.startsWith('list:'))]),new Set(films.keys()));
const ledger=new Set(JSON.parse(read('docs/image-inventory.json')).images.map(p=>p.src));
for(const p of data.posters){
  const film=films.get(p.id);
  assert.ok(film&&['Norbert Banhalmi','Norbert Bánhalmi'].includes(film.oembed.author_name),p.id);
  assert.equal(p.file,'/assets/img/video/'+p.id+'.jpg');
  assert.match(p.source,new RegExp('^https://i[.]ytimg[.]com/vi/'+p.id+'/(?:maxresdefault|sddefault|mqdefault|hqdefault)[.]jpg$'));
  assert.ok(ledger.has(p.file),p.id+' inventory entry');
  assert.equal(p.width*9,p.height*16);
  assert.ok(p.width>=320);
  const bytes=fs.readFileSync(path.join(root,p.file.slice(1)));
  assert.equal(bytes.length,p.bytes);
  assert.deepEqual([...bytes.subarray(0,2)],[0xff,0xd8],p.id+' JPEG');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256,p.id+' source bytes');
}
for (const id of Object.keys(data.neutral)){
  assert.ok(!fs.existsSync(path.join(root,'assets/img/video/'+id+'.jpg')),id+' must not gain an unapproved local cover');
}
const binder=runtime.split('function showContextualPoster(frame)')[1].split('function init(){')[0];
assert.ok(binder.includes('url("/assets/img/video/'));
assert.ok(binder.includes('IntersectionObserver'));
assert.doesNotMatch(binder,/https?:|ytimg|youtu[.]be|fetch\(/,'Pre-click poster setup must be first-party only');
console.log('Verified 25 local source-exact ART video posters, explicit rights/safety exclusions and the first-party-only runtime.');
