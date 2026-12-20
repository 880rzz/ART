import fs from 'node:fs';
import { chromium } from 'playwright';
const base=(process.env.AUDIT_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const routes=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>https:\/\/www\.banhalmi\.art([^<]*)<\/loc>/g)].map(m=>m[1]||'/');
const widths=[375,390,768,1440];
const browser=await chromium.launch();const failures=[];let states=0;
// CSS rotates the arrow about the center of the square ::after box.
function controlAxisMisaligned(){
 const close=document.querySelector('body>nav:not(#menu) .burger[aria-expanded="true"]');
 const headings=[...document.querySelectorAll('#menu .art-menu-heading')];
 if(!close||headings.length!==3)return {missingClose:!close,headingCount:headings.length};
 const box=close.getBoundingClientRect();
 const center=box.right-box.width/2;
 const arrows=headings.map(heading=>{
  const arrow=getComputedStyle(heading,'::after');
  const x=heading.getBoundingClientRect().right-parseFloat(arrow.right)-parseFloat(arrow.width)/2;
  return {x,position:arrow.position};
 });
 if(box.width>=44&&box.height>=44&&arrows.every(({x,position})=>position==='absolute'&&Number.isFinite(x)&&Math.abs(x-center)<=1))return null;
 const menu=document.querySelector('#menu');
 const wrap=menu?.querySelector('.mwrap');
 const nav=close.closest('nav');
 return {closeX:center,closeWidth:box.width,closeHeight:box.height,arrows,menuDisplay:getComputedStyle(menu).display,wrapLeft:wrap?.getBoundingClientRect().left,wrapInlineAlignment:wrap&&getComputedStyle(wrap).justifySelf,headerPaddingRight:getComputedStyle(nav).paddingRight};
}
for(const width of widths){
 const page=await browser.newPage({viewport:{width,height:844}});
 for(const route of routes){
  await page.goto(base+route);
  const decline=page.locator('#consent .c-no');
  if(await decline.isVisible())await decline.click();
  await page.locator('.burger').first().click();
  await page.waitForFunction(()=>document.querySelector('main').inert);
  const misaligned=await page.evaluate(controlAxisMisaligned);
  const issues=await page.evaluate(()=>{
   const issues=[];const menu=document.querySelector('#menu'),nav=document.querySelector('body>nav');
   const groups=[...menu.querySelectorAll('.art-menu-group')];
   const headingNodes=groups.map(group=>group.querySelector('.art-menu-heading'));
   const headings=headingNodes.map(heading=>heading.getBoundingClientRect());
   const headingIcons=headingNodes.map(heading=>getComputedStyle(heading,'::before'));
   if(new Set(headingIcons.map(icon=>icon.maskImage)).size!==3||headingIcons.some(icon=>icon.maskImage==='none'||icon.content!=='""'||parseFloat(icon.width)!==14||parseFloat(icon.height)!==14))issues.push('Menu headings need three distinct decorative 14px icons');
   if(headingNodes.some(heading=>parseFloat(getComputedStyle(heading).columnGap)<8))issues.push('Menu heading icon touches its label');
   if(menu.dataset.artMenuAccordion!=='true'||groups.length!==3||groups.some(group=>group.open))issues.push('Menu did not start as three closed groups');
   if(headings.some((r,i)=>r.height<44||Math.abs(r.left-headings[0].left)>1||Math.abs(r.right-headings[0].right)>1||(i>0&&r.top<headings[i-1].bottom)))issues.push('Group headings are not one column of full-height targets');
   const geography=menu.querySelector('.art-menu-geography');
   const menuFooter=geography?.textContent||'';
   if(innerWidth<=700&&innerHeight>=780&&matchMedia('(orientation:portrait)').matches){
    const steps=headings.slice(1).map((heading,i)=>heading.top-headings[i].top);
    if(steps.some(step=>step<80||step>120)||!geography||geography.getBoundingClientRect().bottom-menu.getBoundingClientRect().top<innerHeight*.54)issues.push('Closed tall-phone menu does not use a comfortable vertical rhythm');
   }
   if(!/(?:Vienna|Bécs|Wien)[^<]*Budapest/.test(menuFooter))issues.push('Archive city priority is not Vienna then Budapest');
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
  if(misaligned)issues.push('Menu Close and the three disclosure arrows do not share the same column: '+JSON.stringify(misaligned));
  if(['/','/hu/','/de-at/','/exhibitions/euforia.html','/hu/exhibitions/euforia.html','/de-at/exhibitions/euforia.html'].includes(route)){
   const groups=page.locator('#menu .art-menu-group');
   await groups.nth(0).locator('summary').press('Enter');
   if(!await groups.nth(0).evaluate(group=>group.open))issues.push('Archive menu group did not open by keyboard');
   const openMisalignment=await page.evaluate(controlAxisMisaligned);
   if(openMisalignment)issues.push('Open disclosure arrow moved off the Close axis: '+JSON.stringify(openMisalignment));
   if(!await groups.nth(0).locator('.m-desc').first().isVisible())issues.push('Opened menu does not expose its descriptions');
   if(await groups.nth(1).locator('.m-desc').first().isVisible())issues.push('Closed menu exposes its descriptions');
   issues.push(...await groups.nth(0).evaluate(group=>{
    const warnings=[];const rows=[...group.querySelectorAll('.m-main')];
    for(let i=0;i<rows.length;i++){
     const row=rows[i],box=row.getBoundingClientRect(),desc=row.querySelector('.m-desc');
     if(box.height<44||!desc||row.getAttribute('aria-describedby')!==desc.id)warnings.push('Submenu row lacks a 44px target or an accessible description');
     if(i+1<rows.length&&desc&&rows[i+1].getBoundingClientRect().top-desc.getBoundingClientRect().bottom<16)warnings.push('Submenu description touches the next menu rule');
    }
    return warnings;
   }));
   await groups.nth(1).locator('summary').click();
   if(await page.locator('#menu .art-menu-group[open]').count()!==1||!await groups.nth(1).evaluate(group=>group.open))issues.push('More than one menu group is open after selection');
  }
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('main').inert);
  if(!await page.locator('.burger').first().evaluate(button=>document.activeElement===button))issues.push('Escape did not restore focus to the menu trigger');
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
for(const route of ['/','/hu/','/de-at/']){
 const page=await browser.newPage({viewport:{width:320,height:480}});
 await page.goto(base+route);
 const decline=page.locator('#consent .c-no');
 if(await decline.isVisible())await decline.click();
 const burger=page.locator('.burger').first();
 await burger.press('Enter');
 const menu=page.locator('#menu');
 await menu.locator('.art-menu-heading').first().waitFor({state:'visible'});
 const geometry=await menu.evaluate(element=>{
  const bounds=element.getBoundingClientRect();
  const groups=[...element.querySelectorAll('.art-menu-heading')];
  return {fit:groups.every(g=>g.getBoundingClientRect().bottom<=bounds.bottom+1),x:element.scrollWidth-element.clientWidth,first:document.activeElement===groups[0]};
 });
 if(!geometry.fit||geometry.x>1||!geometry.first)failures.push({width:320,route,issue:'Collapsed menu does not fit a short phone, or keyboard focus missed the first heading'});
 const shortMisalignment=await page.evaluate(controlAxisMisaligned);
 if(shortMisalignment)failures.push({width:320,route,issue:'Close and disclosure arrows are not aligned on a short phone: '+JSON.stringify(shortMisalignment)});
 // Production projects bare mail links into a reveal button plus a hidden
 // address. Prove the trap visits the actual terminal stop in both states.
 const entryUrl=page.url();
 const dismiss=menu.locator('.art-menu-dismiss');
 const reveal=menu.locator('.m-foot button[data-art-contact-reveal]');
 const email=menu.locator('.m-foot a[data-art-contact-value]');
 const hasFocus=async locator=>await locator.count()===1&&await locator.evaluate(element=>document.activeElement===element);
 const check=(ok,issue)=>{if(!ok)failures.push({width:320,route,issue});};
 check(await reveal.isVisible()&&!await email.isVisible(),'Menu email must start as one visible disclosure control, with the address hidden');
 await page.keyboard.press('Shift+Tab');
 check(await hasFocus(dismiss),'Reverse focus from the first heading missed the dialog close control');
 await page.keyboard.press('Shift+Tab');
 check(await hasFocus(reveal),'Reverse focus did not wrap to the visible email disclosure');
 await page.keyboard.press('Tab');
 check(await hasFocus(dismiss),'Forward focus did not wrap from the email disclosure');
 await page.keyboard.press('Shift+Tab');
 await page.keyboard.press('Enter');
 check(await email.isVisible()&&!await reveal.isVisible()&&await hasFocus(email),'Revealing the menu email did not expose and focus the address');
 await page.keyboard.press('Tab');
 check(await hasFocus(dismiss),'Forward focus did not wrap from the revealed email');
 await page.keyboard.press('Shift+Tab');
 check(await hasFocus(email),'Reverse focus did not wrap to the revealed email');
 check(page.url()===entryUrl,'Disclosing the menu email unexpectedly left the page');
 await page.keyboard.press('Escape');
 if(!await burger.evaluate(button=>document.activeElement===button))failures.push({width:320,route,issue:'Keyboard close did not restore the opener'});
 await page.close();
 states++;
}
await browser.close();fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/menu-footer-rhythm.json',JSON.stringify({states,widths,failures},null,2));
if(failures.length){console.error(JSON.stringify(failures));process.exit(1);}console.log(`Menu/footer overlay rhythm passed: ${states} page/viewport states.`);
