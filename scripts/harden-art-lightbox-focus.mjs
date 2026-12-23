import fs from 'node:fs';
import path from 'node:path';

export const lightboxRuntime='<script defer src="/assets/js/art-lightbox.js?v=20261223-focus-v1" data-art-lightbox></script>';
const old=/\(function\(\)\{var lb=document\.getElementById\('lb'\);[\s\S]*?\}\)\(\);/g;

export function projectLightbox(rel,html){
 const hits=[...html.matchAll(old)];
 if(html.includes(lightboxRuntime)){
  if(hits.length||(html.split(lightboxRuntime).length!==2))throw Error(rel+' both or duplicate lightbox authorities');
  return html;
 }
 if(!html.includes('id="lb"')){
  if(hits.length)throw Error(rel+' inline lightbox without dialog');
  return html;
 }
 if(hits.length!==1||!hits[0][0].includes('ArrowRight')||!hits[0][0].includes('window.__lbCollect'))throw Error(rel+' invalid lightbox projection');
 const code=rel.startsWith('hu/')?['Előző kép','Következő kép']:rel.startsWith('de-at/')?['Vorheriges Bild','Nächstes Bild']:['Previous image','Next image'];
 let next=html.replace(old,'');
 for(const [direction,label] of [['prev',code[0]],['next',code[1]]]){
  const re=new RegExp('(<button\\b[^>]*class="lb-nav lb-'+direction+'"[^>]*\\baria-label=")[^"]*(")','g');
  if([...next.matchAll(re)].length!==1)throw Error(rel+' missing exclusive '+direction+' button');
  next=next.replace(re,'$1'+label+'$2');
 }
 if((next.match(/<\/body\s*>/gi)||[]).length!==1)throw Error(rel+' invalid body close');
 return next.replace(/<\/body\s*>/i,lightboxRuntime+'\n</body>');
}

export function lightboxPages(root){
 const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
 const pages=[...sitemap.matchAll(/<loc>https:\/\/www\.banhalmi\.art\/([^<]*)<\/loc>/g)].map(([,p])=>p.endsWith('/')||!p?p+'index.html':p);
 if(pages.length!==93||new Set(pages).size!==93)throw Error('ART expected 93 unique canonical source paths');
 return [...pages,'404.html','hu/404.html','de-at/404.html'];
}

export function hardenLightboxArtifact(root){
 const pages=lightboxPages(root);
 let updated=0, galleries=0;
 if(!fs.existsSync(path.join(root,'assets/js/art-lightbox.js')))throw Error('ART lightbox runtime missing from artifact');
 for(const rel of pages){
  const filename=path.join(root,rel),before=fs.readFileSync(filename,'utf8'),after=projectLightbox(rel,before);
  if(after.includes(lightboxRuntime)){galleries++;if(!after.includes('id="lb"'))throw Error(rel+' missing modal dialog');}
  if(after!==before){fs.writeFileSync(filename,after,'utf8');updated++;}
 }
 if(galleries!==93)throw Error('ART expected 93 gallery dialogs, found '+galleries);
 return {checked:pages.length,galleries,updated};
}
