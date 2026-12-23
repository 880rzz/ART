(() => {
  const dialog = document.getElementById('lb');
  if (!dialog) return;

  const image = dialog.querySelector('img');
  const closeButton = dialog.querySelector('.lb-close');
  const previous = dialog.querySelector('.lb-prev');
  const next = dialog.querySelector('.lb-next');
  const controls = [closeButton, previous, next];
  if (!image || controls.some(control => !control)) return;
  const selector = '.collage figure, .masonry figure, .strip figure';
  const innerControl = 'a[href], button, input, select, textarea, summary, [contenteditable]';
  const adultSection = '#ebredes-adult-works';
  const untouchedBodySiblings = 'script, style, link, template';
  const placeholders = { src: image.getAttribute('src'), alt: image.getAttribute('alt') };

  let figures = [];
  let index = 0;
  let opener = null;
  let background = [];
  let scrollLock;

  function allTriggers() {
    return [...document.querySelectorAll(selector)].filter(figure => figure.querySelector('img') && !figure.matches('#lb figure'));
  }

  function registerTriggers() {
    for (const figure of allTriggers()) {
      // Preserve native links or buttons already contained in a figure.
      if (figure.querySelector(innerControl)) continue;
      if (!figure.hasAttribute('role')) figure.setAttribute('role', 'button');
      if (!figure.hasAttribute('tabindex')) figure.tabIndex = 0;
      const name = figure.querySelector('img').alt;
      if (name && !figure.hasAttribute('aria-label') && !figure.hasAttribute('aria-labelledby')) {
        figure.setAttribute('aria-label', name);
      }
      figure.setAttribute('aria-haspopup', 'dialog');
      figure.setAttribute('aria-controls', dialog.id);
    }
  }

  // Existing gallery loaders call this after adding deferred batches.
  window.__lbCollect = registerTriggers;
  registerTriggers();

  function show(nextIndex) {
    index = (nextIndex + figures.length) % figures.length;
    const source = figures[index].querySelector('img');
    // Preserve the request privacy attributes of the separate 18+ reference gallery.
    for (const attr of ['crossorigin', 'referrerpolicy']) {
      if (source.hasAttribute(attr)) image.setAttribute(attr, source.getAttribute(attr));
      else image.removeAttribute(attr);
    }
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    image.removeAttribute('aria-hidden');
  }

  function open(figure) {
    if (opener || !figure.getClientRects().length) return;
    const scope = figure.closest(adultSection);
    // Browsing either group may never expose images from the other group.
    figures = allTriggers().filter(item => item.getClientRects().length && item.closest(adultSection) === scope);
    const start = figures.indexOf(figure);
    if (start < 0) return;

    opener = figure;
    scrollLock = [document.body.style.getPropertyValue('overflow'), document.body.style.getPropertyPriority('overflow')];
    document.body.style.setProperty('overflow', 'hidden');
    for (const sibling of document.body.children) {
      if (sibling === dialog || sibling.matches(untouchedBodySiblings) || sibling.inert) continue;
      sibling.inert = true;
      background.push(sibling);
    }
    show(start);
    dialog.classList.add('open');
    dialog.setAttribute('aria-hidden', 'false');
    closeButton.focus({ preventScroll: true });
  }

  function close() {
    if (!opener) return;
    const previousOpener = opener;
    opener = null;
    const cameFromAdultSection = previousOpener.closest(adultSection);

    if (cameFromAdultSection) {
      image.removeAttribute('crossorigin');
      image.removeAttribute('referrerpolicy');
      image.setAttribute('src', placeholders.src);
      image.setAttribute('alt', placeholders.alt || '');
    }
    image.setAttribute('aria-hidden', 'true');
    for (const sibling of background) sibling.inert = false;
    background = [];
    document.body.style.setProperty('overflow', ...scrollLock);
    restoreFocus(previousOpener);
    dialog.classList.remove('open');
    dialog.setAttribute('aria-hidden', 'true');
    figures = [];
  }

  function restoreFocus(target) {
    if (target.isConnected && target.getClientRects().length && target.tabIndex >= 0) {
      target.focus({ preventScroll: true });
    } else {
      document.getElementById('main-content')?.focus({ preventScroll: true });
    }
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.target.closest(innerControl)) return;
    const figure = event.target.closest(selector);
    if (figure?.querySelector('img')) open(figure);
  });
  document.addEventListener('focusin', event => {
    if (opener && !dialog.contains(event.target)) closeButton.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => {
    if (!opener) {
      if (event.defaultPrevented || (event.key !== 'Enter' && event.key !== ' ')) return;
      if (event.target.matches(selector) && event.target.querySelector('img')) {
        event.preventDefault();
        open(event.target);
      }
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!['Escape', 'Tab', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') close();
    else if (event.key === 'ArrowLeft') show(index - 1);
    else if (event.key === 'ArrowRight') show(index + 1);
    else {
      const current = controls.indexOf(document.activeElement);
      const delta = event.shiftKey ? -1 : 1;
      const next = current === -1
        ? (event.shiftKey ? controls.length - 1 : 0)
        : (current + delta + controls.length) % controls.length;
      controls[next].focus({ preventScroll: true });
    }
  }, true);
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.tagName === 'FIGURE') close();
  });
  closeButton.addEventListener('click', close);
  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
})();
