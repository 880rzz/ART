import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('assets/js/art-lightbox.js','utf8');
let doc, fire;
const sel='.collage figure, .masonry figure, .strip figure', native='a[href], button, input, select, textarea, summary, [contenteditable]', adult={};
class E {
 constructor(tag,extra={}){Object.assign(this,{tagName:tag.toUpperCase(),a:{},cs:new Set(),events:{},tabIndex:-1,inert:false,visible:true,connected:true},extra);this.classList={add:x=>this.cs.add(x),remove:x=>this.cs.delete(x),contains:x=>this.cs.has(x)};}
 setAttribute(k,v){this.a[k]=String(v)} getAttribute(k){return this.a[k]??null} hasAttribute(k){return Object.hasOwn(this.a,k)} removeAttribute(k){delete this.a[k]}
 get isConnected(){return this.connected} getClientRects(){return this.visible?[{}]:[]} querySelector(s){return this.map?.[s]??null}
 matches(s){return s===sel?this.tagName==='FIGURE':s==='script, style, link, template'?['SCRIPT','STYLE','LINK','TEMPLATE'].includes(this.tagName):false;}
 closest(s){return s===sel?(this.tagName==='FIGURE'?this:this.parent?.tagName==='FIGURE'?this.parent:null):s==='#ebredes-adult-works'?(this.adult??null):s===native&&this.native?this:null;}
 focus(){doc.activeElement=this;fire('focusin',this)} contains(e){return e===this||e?.parent===this} addEventListener(k,f){this.events[k]=f}
}
const media=(src,alt,a={})=>new E('img',{src,alt,a:{src,alt,...a}});
const view=media('/assets/img/favicon.svg','',{'aria-hidden':'true'}), c=new E('button'), p=new E('button'), n=new E('button');
const dialog=new E('div',{id:'lb',a:{'aria-hidden':'true'},map:{img:view,'.lb-close':c,'.lb-prev':p,'.lb-next':n}}); for(const t of [c,p,n,view])t.parent=dialog;
const main=new E('main'), consent=new E('div'), pre=new E('aside',{inert:true}), code=new E('script');
const body={children:[main,dialog,consent,pre,code],style:{value:'clip',priority:'important',getPropertyValue(){return this.value},getPropertyPriority(){return this.priority},setProperty(k,v,p=''){this.value=v;this.priority=p}}};
function figure(src,alt,props={},a={}){const image=media(src,alt,a), f=new E('figure',{map:{img:image},...props});image.parent=f;return f;}
const a=figure('/a.webp','One'), b=figure('/b.webp','Two'), h=figure('/hidden.webp','Hidden',{visible:false}), g=figure('/adult.webp','Adult',{adult},{crossorigin:'anonymous',referrerpolicy:'no-referrer'}), l=figure('/linked.webp','Linked',{visible:false}), anchor=new E('a',{native:true,parent:l}); l.map[native]=anchor;
const figs=[a,b,h,g,l], events={}, window={};doc={body,activeElement:main,getElementById:x=>x==='lb'?dialog:main,querySelectorAll:()=>figs,addEventListener:(k,f)=>events[k]=f};
fire=(k,target,key,opts={})=>{const e={target,key,defaultPrevented:false,preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true},...opts};events[k]?.(e);return e;};
vm.runInNewContext(js,{document:doc,window});
assert.equal(a.tabIndex,0); assert.equal(a.getAttribute('aria-controls'),'lb'); assert.equal(l.tabIndex,-1);
const lazy=figure('/more.webp','More',{visible:false});figs.push(lazy);window.__lbCollect();assert.equal(lazy.tabIndex,0);
assert(fire('keydown',a,' ').defaultPrevented);assert.equal(doc.activeElement,c);assert.equal(dialog.getAttribute('aria-hidden'),'false');assert.equal(view.src,'/a.webp');
assert(main.inert&&consent.inert&&pre.inert&&!code.inert);assert.equal(body.style.value,'hidden');
fire('keydown',c,'Tab');assert.equal(doc.activeElement,p);fire('keydown',p,'Tab',{shiftKey:true});fire('keydown',c,'Tab',{shiftKey:true});assert.equal(doc.activeElement,n);
assert(!fire('keydown',n,'ArrowRight',{altKey:true}).defaultPrevented);assert.equal(view.src,'/a.webp');
fire('keydown',n,'ArrowRight');assert.equal(view.src,'/b.webp');fire('keydown',n,'ArrowRight');assert.equal(view.src,'/a.webp');
fire('keydown',n,'Escape');assert.equal(doc.activeElement,a);assert.equal(dialog.getAttribute('aria-hidden'),'true');assert(view.hasAttribute('aria-hidden'));assert(!main.inert&&!consent.inert&&pre.inert);assert.deepEqual([body.style.value,body.style.priority],['clip','important']);
fire('keydown',g,'Enter');assert.equal(view.src,'/adult.webp');assert.equal(view.getAttribute('crossorigin'),'anonymous');assert.equal(view.getAttribute('referrerpolicy'),'no-referrer');fire('keydown',c,'ArrowRight');assert.equal(view.src,'/adult.webp');fire('keydown',c,'Escape');assert.equal(doc.activeElement,g);assert(!view.hasAttribute('crossorigin')&&!view.hasAttribute('referrerpolicy'));assert.equal(view.getAttribute('src'),'/assets/img/favicon.svg');
assert(!fire('click',anchor).defaultPrevented&&!dialog.classList.contains('open'));fire('click',b.map.img);assert.equal(view.src,'/b.webp');assert(dialog.classList.contains('open'));c.events.click();assert.equal(doc.activeElement,b);assert(!dialog.classList.contains('open'));
console.log('ART lightbox behavior: keyboard focus, native links, privacy attributes, group isolation, and scroll/inert restoration passed.');
