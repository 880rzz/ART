import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';

const edits = [
  [
    `onclick="localStorage.removeItem('bn-consent');location.reload()"`,
    `onclick="bnOpenConsentSettings(this)" aria-controls="consent"`
  ],
  [
    `window.bnConsent=function(ok){try{localStorage.setItem('bn-consent',JSON.stringify({value:ok?'granted':'denied',at:Date.now()}));}catch(e){}`,
    `var settingsTrigger=null;
window.bnOpenConsentSettings=function(trigger){var b=document.getElementById('consent');if(!b)return;settingsTrigger=trigger;b.hidden=false;var reject=b.querySelector('button.c-no');if(reject)reject.focus();};
window.bnConsent=function(ok){var persisted=false;try{localStorage.setItem('bn-consent',JSON.stringify({value:ok?'granted':'denied',at:Date.now()}));persisted=true;}catch(e){if(!ok)try{localStorage.removeItem('bn-consent');}catch(e1){}}
if(ok&&!persisted)return;
if(ok&&window['ga-disable-G-PKLH4H5YKD']===true){location.reload();return;}`
  ],
  [
    `var b=document.getElementById('consent');if(b)b.hidden=true;};})();`,
    `var b=document.getElementById('consent');if(b)b.hidden=true;if(settingsTrigger){settingsTrigger.focus();settingsTrigger=null;}};})();`
  ]
];

export function hardenConsentDocument(html,label='ART document'){
  if(!html.includes("window.bnConsent=function(ok)"))return null;
  let output=html;
  for(const [old,replacement] of edits){
    const count=x=>output.split(x).length-1;
    const before=count(old),after=count(replacement);
    if(before===1&&after===0)output=output.replace(old,replacement);
    else if(before!==0||after!==1)throw new Error(label+': ambiguous or missing consent setting token');
  }
  return output;
}
export function hardenConsentArtifact(root){
  const updates=[],seen=new Set();
  function walk(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const file=path.join(dir,entry.name);
      if(entry.isDirectory()&&!['.git','.github','node_modules','tests','tools','docs','scripts'].includes(entry.name))walk(file);
      if(!entry.isFile()||!entry.name.endsWith('.html'))continue;
      const label=path.relative(root,file).split(path.sep).join('/');
      const old=fs.readFileSync(file,'utf8'),next=hardenConsentDocument(old,label);
      if(next===null)continue;
      seen.add(label);
      if(old!==next)updates.push([file,next]);
    }
  }
  walk(root);
  for(const file of ['index.html','hu/index.html','de-at/index.html','404.html','hu/404.html','de-at/404.html']){
    if(!seen.has(file))throw new Error(file+': ART consent runtime missing from artifact');
  }
  if(seen.size<96)throw new Error('ART consent coverage unexpectedly below baseline: '+seen.size);
  for(const [file,out] of updates)fs.writeFileSync(file,out,'utf8');
  return {checked:seen.size,updated:updates.length};
}

export function assertConsentRuntime(html){
  const code=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(x=>x.includes('function denyClarity')&&x.includes('window.bnConsent'));
  assert.equal(code.length,1,'expected one analytics consent runtime');
  function simulate(prior=null,fails=false){
    const cookies=new Map([['_ga','x'],['_clck','y'],['essential','z']]), loads=[],tags=[];
    const state=new Map(prior?[['bn-consent',JSON.stringify({value:prior,at:Date.now()})]]:[]);
    let focus='',reloads=0,onReady;
    const dialog={hidden:true,querySelector:s=>s==='button.c-no'?{focus:()=>{focus='reject'}}:null};
    const document={
      head:{appendChild(tag){tag.parentNode=this;tags.push(tag);loads.push(tag.src);},removeChild(tag){const i=tags.indexOf(tag);if(i>=0)tags.splice(i,1);}},
      createElement:()=>({}),
      getElementById:id=>id==='consent'?dialog:tags.find(x=>x.id===id),
      querySelectorAll:()=>tags.slice(),
      addEventListener:(name,fn)=>{if(name==='DOMContentLoaded')onReady=fn;},
      get cookie(){return [...cookies].map(([k,v])=>k+'='+v).join('; ');},
      set cookie(value){if(value.includes('Max-Age=0'))cookies.delete(value.split('=')[0]);}
    };
    const window={},sandbox={
      window,document,Date,
      localStorage:{getItem:k=>state.get(k)??null,setItem:(k,v)=>{if(fails)throw Error('blocked');state.set(k,v);},removeItem:k=>state.delete(k)},
      location:{hostname:'www.banhalmi.art',reload:()=>{reloads++;}},
      setTimeout:fn=>{fn();}
    };
    Object.defineProperty(sandbox,'dataLayer',{get:()=>window.dataLayer});
    vm.runInNewContext(code[0],sandbox,{timeout:1000});
    onReady?.();
    return {window,dialog,state,cookies,loads,tags,reloads:()=>reloads,focus:()=>focus,trigger:{focus(){focus='trigger';}}};
  }
  const fresh=simulate();
  assert.equal(fresh.dialog.hidden,false,'first visit offers consent');
  assert.deepEqual(fresh.loads,[],'no pre-consent network loads');
  const existing=simulate('granted');
  assert.equal(existing.loads.length,2,'stored grant enables two providers');
  const previouslySaved=existing.state.get('bn-consent');
  const clarity=existing.window.clarity;
  existing.window.bnOpenConsentSettings(existing.trigger);
  assert.equal(existing.state.get('bn-consent'),previouslySaved);
  assert.equal(existing.dialog.hidden,false);
  assert.equal(existing.focus(),'reject');
  assert.equal(existing.reloads(),0,'opening settings is not withdrawal');
  existing.window.bnConsent(false);
  assert.equal(JSON.parse(existing.state.get('bn-consent')).value,'denied');
  assert.equal(existing.window.dataLayer.at(-1)[2].analytics_storage,'denied');
  assert.ok(clarity.q.some(x=>x[0]==='consentv2'&&x[1].analytics_Storage==='denied'));
  assert.deepEqual([...existing.cookies.keys()],['essential']);
  assert.equal(existing.tags.length,0);
  assert.equal(existing.dialog.hidden,true);
  assert.equal(existing.focus(),'trigger');
  existing.window.bnOpenConsentSettings(existing.trigger);
  existing.window.bnConsent(true);
  assert.equal(JSON.parse(existing.state.get('bn-consent')).value,'granted');
  assert.equal(existing.reloads(),1,'after runtime withdrawal restart only on explicit grant');
  assert.equal(existing.loads.length,2,'no duplicate provider initialization before reload');
  const blocked=simulate(null,true);
  blocked.window.bnConsent(true);
  assert.equal(blocked.loads.length,0,'storage denial fails closed');
  assert.equal(blocked.reloads(),0);
}
