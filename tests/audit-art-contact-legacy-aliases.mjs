import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const routes={'/contact':'https://www.banhalmiphotography.com/contact/','/hu/kapcsolat':'https://www.banhalmiphotography.com/hu/kapcsolat/','/de-at/kontakt':'https://www.banhalmiphotography.com/de-at/kontakt/'};
const lang={'/contact':'en','/hu/kapcsolat':'hu-HU','/de-at/kontakt':'de-AT'};
const mappings=JSON.parse(fs.readFileSync('redirects.json','utf8')).redirects;
const redirects=fs.readFileSync('_redirects','utf8'),sitemap=fs.readFileSync('sitemap.xml','utf8');
for(const [route,target] of Object.entries(routes)){
 assert.equal(mappings[route],target);
 assert.ok(redirects.includes(route+'  '+target+'  301'));
 const html=fs.readFileSync(route.slice(1)+'/index.html','utf8');
 for(const part of ['<html lang="'+lang[route]+'">','rel="canonical" href="'+target+'"','content="0; url='+target+'"','<a href="'+target+'"'])assert.ok(html.includes(part),route+' '+part);
 assert.ok(!sitemap.includes('<loc>https://www.banhalmi.art'+route+'/'));
 let actual;
 const location={search:'?ref=legacy',hash:'#hours',replace:value=>{actual=value}};
 vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{URL,location,window:{location}});
 assert.equal(actual,target+'?ref=legacy#hours');
}
assert.equal(mappings['/kapcsolat'],routes['/hu/kapcsolat']);
console.log('ART locale Contact aliases: 3 exact Photography targets with query/hash forwarding, original legacy route and sitemap retained.');
