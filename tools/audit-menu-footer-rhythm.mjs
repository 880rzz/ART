import fs from 'node:fs';
import { chromium } from 'playwright';
const base=(process.env.AUDIT_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const routes=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>https:\/\/www\.banhalmi\.art([^<]*)<\/loc>/g)].map(m=>m[1]||'/');
const widths=[375,390,768,1440];
const browser=await chromium.launch();const failures=[];let states=0;
for(const width of widths){
 const page=await browser.newPage({viewport:{width,height:844}});
 for(const route of routes){
  await page.goto(base+route);
  const decline=page.locator('#consent .c-no');
  if(await decline.isVisible())await decline.click();
  await page.locator('.burger').first().click();
  await page.waitForFunction(()=>document.querySelector('main').inert);
  const issues=await page.evaluate(()=>{
   const issues=[];const menu=document.querySelector('#menu'),nav=document.querySelector('body>nav');
   if(menu.getBoundingClientRect().top>nav.getBoundingClientRect().bottom+.1)issues.push('Background gap between header and menu');
   if(getComputedStyle(menu).backgroundColor!=='rgb(32, 37, 48)')issues.push('Menu background is translucent');
   const dock=document.querySelector('.banhalmi-contact-dock');
   if(dock&&getComputedStyle(dock).visibility!=='hidden')issues.push('Contact dock covers the menu');
   for(const description of menu.querySelectorAll('.m-desc')){
    const next=description.nextElementSibling;
    if(next?.matches('.m-main')&&next.getBoundingClientRect().top-description.getBoundingClientRect().bottom<16)issues.push('Description touches the next menu rule');
   }
   menu.scrollTop=menu.scrollHeight;
   for(const link of menu.querySelectorAll('.m-foot a')){
    const r=link.getBoundingClientRect();if(r.width&&r.top>nav.getBoundingClientRect().bottom&&r.bottom<innerHeight){const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!link.contains(hit))issues.push('Menu footer link is covered');}
   }
   return issues;
  });
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('main').inert);
  const closed=await page.evaluate(()=>!document.querySelector('main').inert&&!document.body.classList.contains('menu-open'));
  if(!closed)issues.push('Closing menu did not restore the page');
  issues.push(...await page.evaluate(()=>{
   const issues=[];
   const email=document.querySelector('footer p.meta a');
   if(email&&parseFloat(getComputedStyle(email).paddingBottom)<6)issues.push('Footer email rule touches its label');
   for(const link of document.querySelectorAll('footer .banhalmi-ecosystem>a'))if(parseFloat(getComputedStyle(link).borderRightWidth)>0)issues.push('Redundant footer vertical separator');
   if(innerWidth<=560)for(const label of document.querySelectorAll('footer .socials.lang-switch>*'))if(parseFloat(getComputedStyle(label).paddingBottom)<12)issues.push('Footer language rule touches its label');
   for(const control of document.querySelectorAll('main .btn,main .actions a,main .gal-actions label,main .svc-cta')){
    const box=control.getBoundingClientRect();if(!box.width||!box.height||!parseFloat(getComputedStyle(control).borderWidth))continue;
    const range=document.createRange();range.selectNodeContents(control);const text=range.getBoundingClientRect();
    if(Math.min(text.left-box.left,box.right-text.right,text.top-box.top,box.bottom-text.bottom)<7)issues.push('Button border touches its label');
   }
   for(const row of document.querySelectorAll('main .gal-actions,main .actions,main .buttons,main .cta-row,main .hero-cta')){
    const note=row.nextElementSibling;if(!note?.matches('p,ul,blockquote'))continue;
    const controls=[...row.querySelectorAll('button,a,label')].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
    const noteBox=note.getBoundingClientRect();if(!controls.length||!noteBox.width||!noteBox.height)continue;
    if(noteBox.top-Math.max(...controls.map(r=>r.bottom))<20)issues.push('Supporting text touches the control row');
   }
   return issues;
  }));


  // ART is an artistic archive: commercial floating contact disclosures are
  // prohibited, including hidden/inert dock DOM left behind by old scripts.
  // Keep the existing menu, footer spacing and CTA overlap assertions above.
  const retired=await page.locator('.banhalmi-contact-dock, .banhalmi-contact-trigger, .banhalmi-contact-panel').count();
  if(retired)issues.push('Retired commercial floating Contact dock exists on ART');
  const artisticEmail=page.locator('footer a[href="mailto:hello@norbertbanhalmi.com"]');
  const licenceMail=page.locator('footer a[href^="mailto:hello@norbertbanhalmi.com?subject=Artwork%20enquiry"]');
  if(await licenceMail.count()>1)issues.push('Duplicate image licensing contact in footer');
  if(await artisticEmail.count()!==1){
    issues.push('Footer must provide exactly one discreet art/licensing email link');
  }
  for(const [name, links, input] of [['artistic email',artisticEmail,'keyboard'], ['image licensing',licenceMail,'pointer']]) {
    if(await links.count()!==1)continue;
    const link=links.first();
    if(await link.isVisible())issues.push('Footer '+name+' was visible before disclosure');
    const id=await link.getAttribute('id');
    const reveal=page.locator(`footer button[data-art-contact-reveal][aria-controls="${id}"]`);
    if(await reveal.count()!==1 || !(await reveal.isVisible())){
      issues.push('Footer '+name+' is missing an available disclosure control');continue;
    }
    const label=await reveal.innerText();
    if(!label.trim() || /@/.test(label))issues.push('Footer '+name+' disclosure label leaks an address');
    await reveal.scrollIntoViewIfNeeded();
    if(input==='keyboard')await reveal.press('Enter');
    else await reveal.click();
    if(!(await link.isVisible()))issues.push('Footer '+name+' did not reveal the email');
    if(!(await link.evaluate(el=>document.activeElement===el)))issues.push('Revealed '+name+' did not receive focus');
    if(/request.quote|booking|package|corporate|executive/i.test(await link.getAttribute('href')||''))issues.push('Footer art email became commercial lead generation');
  }
  const legalPaths=route.startsWith('/hu/')
     ? [['Impresszum','/hu/impresszum/'],['Adatvédelem','/hu/adatvedelem/']]
     : route.startsWith('/de-at/')
       ? [['Impressum','/de-at/impressum/'],['Datenschutz','/de-at/datenschutz/']]
       : [['Imprint','/impressum/'],['Privacy','/privacy-policy/']];
   for(const [name,path] of legalPaths){
     const link=page.locator('footer a[href="https://www.banhalmiphotography.com'+path+'"]');
     if(!(await link.count()))issues.push(name+' localized legal link missing from ART footer');
     else if(!(await link.first().isVisible()))issues.push(name+' localized legal link hidden from ART footer');
   }
  for(const issue of issues)failures.push({width,route,issue});states++;
 }
 await page.close();
}
await browser.close();fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/menu-footer-rhythm.json',JSON.stringify({states,widths,failures},null,2));
if(failures.length){console.error(JSON.stringify(failures));process.exit(1);}console.log(`Menu/footer overlay rhythm passed: ${states} page/viewport states.`);
