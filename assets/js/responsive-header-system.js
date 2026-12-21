(() => {
  /* GSC-backed legacy language consolidation. The canonical English root stays
     untouched; only the historically indexed Wix-style ?lang=de variant is
     sent to the existing self-canonical German archive owner. Preserve any
     unrelated query parameters and fragments, but retire the legacy lang key. */
  const legacyParams = new URLSearchParams(window.location.search);
  const legacyLanguage = String(legacyParams.get('lang') || '').toLowerCase();
  if (window.location.pathname === '/' && legacyLanguage === 'de') {
    const target = new URL('/de-at/', window.location.origin);
    for (const [key, value] of legacyParams.entries()) {
      if (key !== 'lang') target.searchParams.append(key, value);
    }
    target.hash = window.location.hash;
    window.location.replace(target.href);
    return;
  }

  const body = document.body;
  if (!body || !body.classList.contains('apple-archive')) return;


  /* CLEAN-AUTHORITY: all presentation is in /assets/css/site.css. */
  const language = (document.documentElement.lang || 'en').toLowerCase();
  const viennaPhoneHref = '+4367761655592';
  const viennaPhoneDisplay = '+43 677 616 55592';
  const whatsappPhoneHref = '+4367761655592';
  const whatsappPhoneDisplay = '+43 677 616 55592';
  const cleanPath = window.location.pathname.replace(/\/+$/, '');

  /* Stage 75: exhibition and book record pages share one catalogue design
     without rewriting their archival HTML. The canonical path is sufficient
     to classify the record family in all three language trees. */
  const isExhibitionRecord = /\/exhibitions\/[^/]+\.html$/i.test(cleanPath);
  const isBookRecord = /\/books\/[^/]+\.html$/i.test(cleanPath);
  if (isExhibitionRecord) {
    body.dataset.recordType = 'exhibition';
    body.dataset.recordSlug = (cleanPath.split('/').pop() || '').replace(/\.html$/i, '');
  } else if (isBookRecord) {
    body.dataset.recordType = 'book';
    body.dataset.recordSlug = (cleanPath.split('/').pop() || '').replace(/\.html$/i, '');
  }

  let page = cleanPath.split('/').pop() || 'index';
  page = page.replace(/\.html$/i, '');
  if (page === 'hu' || page === 'de-at' || page === '') page = 'index';

  const curatorialPages = new Set(['curators', 'press', 'community', 'writing']);
  const archivePages = new Set(['index', ...curatorialPages]);
  if (archivePages.has(page)) body.dataset.archivePage = page;

  /* STAGE80-CONTENT-FAMILY-CLASSIFIER
     Every non-record page receives one restrained editorial family. This is
     presentation metadata only: URLs, visible copy, schema and source facts
     stay untouched. It lets the archive simplify dense pages consistently
     instead of adding another page-specific CSS patch. */
  if (!body.dataset.recordType) {
    const familyPage = page.toLowerCase();
    const collectionPages = new Set(['archive','archives','exhibitions','books','projects','works','gallery','search']);
    const chronologyPages = new Set(['chronology','timeline','life','journey','oeuvre']);
    const utilityPages = new Set(['contact','contacts','imprint','impressum','privacy','cookies','cookie-policy','accessibility','404']);
    if (familyPage === 'index') body.dataset.contentFamily = 'home';
    else if (curatorialPages.has(familyPage)) body.dataset.contentFamily = 'curatorial';
    else if (collectionPages.has(familyPage)) body.dataset.contentFamily = 'collection';
    else if (chronologyPages.has(familyPage)) body.dataset.contentFamily = 'chronology';
    else if (utilityPages.has(familyPage)) body.dataset.contentFamily = 'utility';
    else body.dataset.contentFamily = 'editorial';
  }

  /* STAGE89-PAGE-BY-PAGE-DENSITY */
  const densityMain = document.querySelector('main');
  if (densityMain) {
    const densitySections = [...densityMain.querySelectorAll(':scope > section')];
    const densityWords = (densityMain.textContent || '').trim().split(/\s+/).filter(Boolean).length;
    const densityLinks = densityMain.querySelectorAll('a').length;
    const densityItems = densityMain.querySelectorAll('li').length;
    const pageDensityScore = densityWords + densityLinks * 18 + densityItems * 10 + densitySections.length * 55;
    body.dataset.pageDensity = pageDensityScore > 2600 ? 'dense' : pageDensityScore > 1350 ? 'balanced' : 'quiet';
    const secondaryHeading = /^(sources?|references?|documentation|related|further|see also|forr[aá]s|hivatkoz[aá]s|dokument[aá]ci[oó]|kapcsol[oó]d[oó]|tov[aá]bbi|quellen?|referenzen?|dokumentation|verwandt|weiterf[uü]hrend)/i;
    densitySections.forEach(section => { const words=(section.textContent||'').trim().split(/\s+/).filter(Boolean).length; const links=section.querySelectorAll('a').length; const items=section.querySelectorAll('li').length; const score=words+links*20+items*12; section.dataset.sectionDensity=score>900?'heavy':score>450?'medium':'light'; const heading=(section.querySelector('h2,h3')?.textContent||'').trim(); if(secondaryHeading.test(heading)) section.dataset.sectionRole='secondary'; });
  }

  /* STAGE101-PROGRESSIVE-DISCLOSURES
     Keep the page's thesis and narrative visible, but let genuinely long
     catalogue material open on demand. Source content remains in the DOM and
     is fully available without JavaScript in the original HTML. */
  const disclosureLabels = language.startsWith('hu')
    ? { press: 'A teljes sajtóarchívum megnyitása', gallery: 'A kiállítás képeinek megnyitása' }
    : language.startsWith('de')
      ? { press: 'Das vollständige Pressearchiv öffnen', gallery: 'Werke der Ausstellung öffnen' }
      : { press: 'Open the complete press archive', gallery: 'View works from the exhibition' };

  const wrapInDisclosure = (node, className, label) => {
    if (!node || node.parentElement?.tagName === 'DETAILS') return;
    const disclosure = document.createElement('details');
    disclosure.className = className;
    const summary = document.createElement('summary');
    const text = document.createElement('span');
    text.textContent = label;
    summary.append(text);
    node.before(disclosure);
    disclosure.append(summary, node);
  };

  if (page === 'press') {
    wrapInDisclosure(document.querySelector('#press-list'), 'press-archive-disclosure', disclosureLabels.press);
  }

  if (isExhibitionRecord) {
    document.querySelectorAll('.gal-batch[hidden]').forEach((batch) => {
      batch.hidden = false;
      batch.querySelectorAll('img').forEach((image) => { image.loading = 'lazy'; });
    });
    const more = document.getElementById('galmore');
    if (more) more.hidden = true;
    const disclosure = document.querySelector('details.record-gallery-disclosure');
    if (disclosure) {
      const summary = disclosure.querySelector(':scope > summary');
      summary?.remove();
      disclosure.replaceWith(...disclosure.childNodes);
    }
  }

  const main = document.querySelector('main');

  /* One structural contract for Curators, Press, Community and Writing.
     Press historically placed a guide before its actual page header; the
     shared hero is now the first element in visual and reading order. */
  if (main && curatorialPages.has(page)) {
    const hero = main.querySelector(':scope > header') || main.querySelector('header');
    if (hero) {
      hero.classList.add('curatorial-hero');
      if (main.firstElementChild !== hero) main.prepend(hero);
    }

    [...main.children]
      .filter((element) => element.tagName === 'SECTION')
      .forEach((section, index) => {
        section.classList.add('curatorial-section');
        /* Strict 1/2 alternation. The previous 1/2/3 cycle mapped 3 back to
           dark, which created dark-dark joins between cycles. */
        section.dataset.curatorialSurface = String((index % 2) + 1);
      });
  }

  /* Curatorial subpages must keep the visitor on the equivalent page when
     switching language. A copied Press header still pointed to Curators;
     normalising the three links at runtime prevents that class of regression
     on Press, Community, Writing and Curators in every language. */
  if (curatorialPages.has(page)) {
    const switcher = document.querySelector('.langs');
    if (switcher) {
      const filename = `${page}.html`;
      const routes = {
        en: `/${filename}`,
        de: `/de-at/${filename}`,
        hu: `/hu/${filename}`
      };
      const links = [...switcher.querySelectorAll('a')];
      links.forEach((link) => {
        const hreflang = String(link.getAttribute('hreflang') || link.getAttribute('lang') || '').toLowerCase();
        const key = hreflang.startsWith('de') ? 'de' : hreflang.startsWith('hu') ? 'hu' : 'en';
        link.href = routes[key];
        link.classList.toggle('on',
          (key === 'hu' && language.startsWith('hu')) ||
          (key === 'de' && language.startsWith('de')) ||
          (key === 'en' && !language.startsWith('hu') && !language.startsWith('de'))
        );
      });
    }
  }

  /* The introduction now speaks from the central thesis of the oeuvre rather
     than using a generic autobiographical label. Source HTML is migrated in
     the same release; this also protects visitors with a stale HTML shell. */
  if (page === 'index') {
    const aboutHeading = document.querySelector('#about h2');
    const presenceHeading = language.startsWith('hu')
      ? 'Visszatérő témák a munkákban'
      : language.startsWith('de')
        ? 'Wiederkehrende Themen im Werk'
        : 'Recurring themes in the work';
    if (aboutHeading) aboutHeading.textContent = presenceHeading;
  }

  /* Fragment alignment is owned by CSS scroll-margin-top. The runtime never
     reads layout and writes scroll position in the same turn; that old
     defensive loop caused forced reflow and is now removed from source, not
     merely patched in the deployment artifact. */
  const alignFragmentTarget = (focusTarget = false) => {
    if (page !== 'index' || !window.location.hash) return false;
    let target;
    try {
      target = document.querySelector(window.location.hash);
    } catch {
      return false;
    }
    if (!target) return false;
    target.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (focusTarget) {
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
    return true;
  };

  if (page === 'index') {
    document.querySelectorAll('main a[href="tel:'+viennaPhoneHref+'"]').forEach((phoneLink) => {
      const row = phoneLink.closest('p');
      if (!row || row.querySelector('a[href^="https://wa.me/"]')) return;
      const textNode = [...row.childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent.includes('WhatsApp')
      );
      if (!textNode) return;
      const marker = 'WhatsApp';
      const markerIndex = textNode.textContent.indexOf(marker);
      const whatsappLink = document.createElement('a');
      whatsappLink.href = 'https://wa.me/' + whatsappPhoneHref.replace('+','');
      whatsappLink.target = '_blank';
      whatsappLink.rel = 'noopener noreferrer';
      whatsappLink.textContent = marker;
      whatsappLink.setAttribute('aria-label', 'WhatsApp · ' + whatsappPhoneDisplay);
      textNode.replaceWith(
        document.createTextNode(textNode.textContent.slice(0, markerIndex)),
        whatsappLink,
        document.createTextNode(textNode.textContent.slice(markerIndex + marker.length))
      );
    });
  }

  /* v67: visually emphasise one meaningful word/phrase in archive heroes.
     Text content is not rewritten, so headings keep their original human/SEO meaning.
     Prefer plural forms first so "portraits"/"Porträts" are never split mid-word. */
  const heroHeading = main?.querySelector(':scope > header h1, :scope > .hero h1, h1');
  if (heroHeading && !heroHeading.querySelector('.art-hero-accent') && heroHeading.children.length === 0) {
    const patterns = language.startsWith('hu')
      ? [/jelenlét/i,/eufória/i,/ébredés/i,/nő világa/i,/portrék/i,/portré/i,/aktfotózás/i,/fotográfia/i,/archívum/i,/sajtó/i,/kurátor/i,/közösség/i,/könyv/i,/kiállítás/i,/projekt/i]
      : language.startsWith('de')
        ? [/präsenz/i,/euforia/i,/erwachen/i,/welt der frau/i,/porträts/i,/porträt/i,/aktfotografie/i,/fotografie/i,/archiv/i,/presse/i,/kurat/i,/gemeinschaft/i,/bücher/i,/buch/i,/ausstellung/i,/projekt/i]
        : [/presence/i,/euphoria|euforia/i,/awakening/i,/world of woman/i,/portraits/i,/portrait/i,/nude/i,/photography/i,/archive/i,/press/i,/curator/i,/community/i,/books/i,/book/i,/exhibition/i,/project/i];
    const source = heroHeading.textContent || '';
    const letter = /[A-Za-zÀ-ÖØ-öø-ÿ]/;
    const match = patterns
      .map((pattern) => source.match(pattern))
      .find((candidate) => {
        if (!candidate || !Number.isInteger(candidate.index)) return false;
        const start = candidate.index;
        const end = start + candidate[0].length;
        if (start > 0 && letter.test(source[start - 1])) return false;
        if (end < source.length && letter.test(source[end])) return false;
        return true;
      });
    if (match && Number.isInteger(match.index)) {
      const before = source.slice(0, match.index);
      const hit = source.slice(match.index, match.index + match[0].length);
      const after = source.slice(match.index + match[0].length);
      const accent = document.createElement('span');
      accent.className = 'art-hero-accent';
      accent.textContent = hit;
      heroHeading.replaceChildren(document.createTextNode(before), accent, document.createTextNode(after));
    }
  }

  const buttons = [...document.querySelectorAll('.burger')];
  const menu = document.querySelector('#menu, body > .menu');
  const menuLabels = language.startsWith('hu')
    ? { open: 'Menü megnyitása', close: 'Menü bezárása' }
    : language.startsWith('de')
      ? { open: 'Menü öffnen', close: 'Menü schließen' }
      : { open: 'Open menu', close: 'Close menu' };

  buttons.forEach((button) => {
    if (!button.querySelector('span')) {
      button.textContent = '';
      for (let index = 0; index < 3; index += 1) button.append(document.createElement('span'));
    }
  });

  /* ART menu contents: promote the existing three archive groups without
     changing their localized destinations or their no-runtime source links. */
  const menuGroups = [];
  const menuHeaders = [];
  let menuDismiss = null;
  let menuOpener = null;
  let menuWasOpen = false;
  const menuWrap = menu?.querySelector(':scope > .mwrap');
  const sourceGroups = [...(menuWrap?.querySelectorAll(':scope > .m-group') || [])];
  if (sourceGroups.length === 3 && sourceGroups.every((group) => group.querySelector(':scope > .m-group-title'))) {
    menu.dataset.artMenuAccordion = 'true';
    sourceGroups.forEach((group, groupIndex) => {
      const title = group.querySelector(':scope > .m-group-title');
      const section = document.createElement('details');
      section.className = 'art-menu-group';
      section.name = 'art-navigation-groups';
      const summary = document.createElement('summary');
      summary.className = 'art-menu-heading';
      summary.textContent = title.textContent;
      const options = document.createElement('div');
      options.className = 'art-menu-submenu';
      title.remove();
      options.append(...group.childNodes);
      options.querySelectorAll(':scope > a.m-main').forEach((link, index) => {
        const description = link.nextElementSibling;
        if (!description?.matches('.m-desc') || description.querySelector('a,button,input,select,textarea,summary')) return;
        const label = document.createElement('span');
        label.className = 'art-menu-link-label';
        label.id = `art-menu-label-${groupIndex}-${index}`;
        label.append(...link.childNodes);
        if (!description.id) description.id = `art-menu-description-${groupIndex}-${index}`;
        link.setAttribute('aria-labelledby', label.id);
        link.setAttribute('aria-describedby', description.id);
        link.append(label, description);
      });
      section.append(summary, options);
      group.replaceWith(section);
      menuGroups.push(section);
      menuHeaders.push(summary);
      // Old browsers without native name-group support still open only one.
      section.addEventListener('toggle', () => {
        if (!section.open || !body.classList.contains('menu-open')) return;
        menuGroups.forEach((other) => { if (other !== section) other.open = false; });
        requestAnimationFrame(() => {
          if (section.open && body.classList.contains('menu-open')) summary.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        });
      });
    });
    menuDismiss = document.createElement('button');
    menuDismiss.type = 'button';
    menuDismiss.className = 'art-menu-dismiss';
    menuDismiss.textContent = menuLabels.close;
    menuWrap.prepend(menuDismiss);
  }

  const menuBackground = new Map();
  const syncMenu = () => {
    const open = body.classList.contains('menu-open');
    buttons.forEach((button) => {
      button.setAttribute('aria-expanded', String(open));
      if (!button.hasAttribute('aria-controls') && menu?.id) button.setAttribute('aria-controls', menu.id);
      button.setAttribute('aria-label', open ? menuLabels.close : menuLabels.open);
    });
    if (menu) {
      menu.setAttribute('aria-hidden', String(!open));
      menu.inert = !open;
    }
    // The overlay owns interaction while open; restore each original state.
    if (open) {
      if (!menuWasOpen && menu) menu.scrollTop = 0;
      document.querySelectorAll('main, footer, .banhalmi-contact-dock').forEach((element) => {
        if (!menuBackground.has(element)) menuBackground.set(element, element.inert);
        element.inert = true;
      });
    } else {
      menuBackground.forEach((inert, element) => { element.inert = inert; });
      menuBackground.clear();
      if (menuWasOpen) menuGroups.forEach((section) => { section.open = false; });
    }
    menuWasOpen = open;
  };

  const closeMenu = (restoreFocus = false) => {
    body.classList.remove('menu-open');
    syncMenu();
    if (restoreFocus) (menuOpener || buttons[0])?.focus({ preventScroll: true });
  };

  /* Same-page fragment navigation runs only after the fixed overlay releases
     the body's scroll lock. Cross-page fragments use the browser's native
     anchor scroll plus CSS scroll-margin-top. */
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || page !== 'index') return;

    let destination;
    try {
      destination = new URL(link.href, window.location.href);
    } catch {
      return;
    }
    if (destination.origin !== window.location.origin || !destination.hash) return;
    if (destination.pathname.replace(/\/+$/, '') && destination.pathname.replace(/\/+$/, '') !== cleanPath) return;

    const target = document.querySelector(destination.hash);
    if (!target) return;
    event.preventDefault();
    closeMenu();
    target.setAttribute('tabindex', '-1');
    history.pushState(null, '', `${destination.pathname}${destination.search}${destination.hash}`);

    requestAnimationFrame(() => {
      alignFragmentTarget(true);
    });
  }, true);

  if (!buttons.length || !menu) return;

  buttons.forEach((button) => {
    button.addEventListener('click', (event) => {
      menuOpener = button;
      syncMenu();
      if (event.detail === 0 && body.classList.contains('menu-open')) {
        (menuHeaders[0] || menu.querySelector('a[href]'))?.focus({ preventScroll: true });
      }
    });
  });

  menuDismiss?.addEventListener('click', () => closeMenu(true));
  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link) return;
    closeMenu();
  });

  const menuFocusables = () => [...menu.querySelectorAll('a[href],button,summary,[tabindex]')].filter((element) => {
    if ((element.tabIndex < 0 && !element.matches('summary:not([tabindex])')) || element.matches(':disabled') || !element.getClientRects().length) return false;
    const closedGroup = element.closest('details:not([open])');
    return !closedGroup || (element.matches('summary') && element.parentElement === closedGroup);
  });

  // Handle the boundaries before legacy archival pages' inline bubble handlers.
  document.addEventListener('keydown', (event) => {
    if (!body.classList.contains('menu-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
      return;
    }
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    const stops = menuFocusables();
    if (!stops.length) return;
    const active = document.activeElement;
    const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
    if (active !== edge && stops.includes(active)) return;
    event.preventDefault();
    event.stopPropagation();
    (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
  }, true);

  // Archival pages also close the menu through their original inline handlers.
  new MutationObserver(syncMenu).observe(body, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', syncMenu, { passive: true });
  syncMenu();
})();

/* ART-ONLY: no commercial floating contact dock; footer keeps curatorial email. */

/* ART-CONTEXTUAL-VIDEO-V1: click-to-load, no YouTube request before consent */
(function(){
  /* First-party poster assets for reviewed, individually identified ART films.
   Publishing a thumbnail does not claim rights to the underlying video. */
  var contextualPosterIds=new Set(["0-snau_-Rlo", "3jmljUgMxSk", "5ylseh-rduo", "8mopSA5P-fs", "9SFMwYpgr8A", "AfK29ELPWBY", "Fv3J_l8Mp_I", "KAhKsLnSO_c", "LT3W4Ck7Fbg", "Q9vXitVpo7Y", "XI5WavAwFOY", "beVLw0zzKNM", "cCylPUNJbzU", "ch66zZp4--w", "cuPzuMSXxMc", "dDfbT7JlDi4", "emvkvn4kKr8", "i8v_7xEp_go", "npJ6YeYxQ64", "nyKyRWrtn7Q", "rkSlrX6kEyg", "xmZXqdL82-U", "zCHkRlv-ZB0", "c-C5g2l_gLE", "cGXUqKWcRFY"]);
  var contextualPosterObserver;
  function showContextualPoster(frame){
    if(!frame.querySelector('button'))return;
    frame.style.backgroundImage='url("/assets/img/video/'+frame.dataset.contextualPoster+'.jpg")';
    frame.style.backgroundPosition='center';
    frame.style.backgroundSize='contain';
    frame.style.backgroundRepeat='no-repeat';
  }
  function bindContextualPoster(frame,id){
    if(!contextualPosterIds.has(id))return;
    frame.dataset.contextualPoster=id;
    if(!('IntersectionObserver' in window)){showContextualPoster(frame);return}
    if(!contextualPosterObserver)contextualPosterObserver=new IntersectionObserver(function(entries,observer){
      entries.forEach(function(entry){
        if(!entry.isIntersecting)return;
        observer.unobserve(entry.target);
        showContextualPoster(entry.target);
      });
    },{rootMargin:'240px 0px'});
    contextualPosterObserver.observe(frame);
  }
  function init(){
    var main=document.querySelector('main');if(!main)return;
    var lang=document.documentElement.lang||'en';
    var labels=lang.startsWith('hu')?['Videó megtekintése','YouTube-videó betöltése','A videó elindításakor a YouTube adatokat kezelhet.']:lang.startsWith('de')?['Video ansehen','YouTube-Video laden','Beim Abspielen kann YouTube Daten verarbeiten.']:['Watch video','Load YouTube video','Playing may allow YouTube to process data.'];
    var seen=new Set();
    
    main.querySelectorAll('a[href*="youtu.be/"],a[href*="youtube.com/watch"],a[href*="youtube.com/playlist"]').forEach(function(a){
      if(a.closest('.art-video'))return;
      var u;try{u=new URL(a.href)}catch(e){return}
      var host=u.hostname.replace(/^www\./,'');if(!['youtube.com','m.youtube.com','youtu.be'].includes(host))return;
      var id=host==='youtu.be'?u.pathname.split('/')[1]:u.searchParams.get('v');
      var playlist=u.searchParams.get('list');if(!/^[A-Za-z0-9_-]{11}$/.test(id||'')){if(!/^PL[A-Za-z0-9_-]+$/.test(playlist||''))return;id=null}
      var key=id||'list:'+playlist;if(seen.has(key))return;seen.add(key);
      var parent=a.closest('li,p,article');if(!parent)return;
      var fig=document.createElement('figure');fig.className='art-video';fig.setAttribute('data-video-id',key);
      var frame=document.createElement('div');frame.className='art-video__frame';
      var button=document.createElement('button');button.type='button';button.textContent=labels[1]+' ▶';button.setAttribute('aria-label',button.textContent+' — '+a.textContent.trim());
      button.addEventListener('click',function(){var f=document.createElement('iframe');f.title=a.textContent.trim()||labels[0];f.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.src=id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id):'https://www.youtube-nocookie.com/embed/videoseries?list='+encodeURIComponent(playlist);f.tabIndex=0;frame.replaceChildren(f);f.focus()});
      frame.appendChild(button);fig.appendChild(frame);
      var cap=document.createElement('figcaption');cap.textContent=a.textContent.trim()+' — '+labels[2];fig.appendChild(cap);
      if(parent.tagName==='LI')parent.appendChild(fig);else parent.insertAdjacentElement('afterend',fig);
      if(id)bindContextualPoster(frame,id);
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
