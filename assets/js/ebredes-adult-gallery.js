(() => {
  const gate = document.querySelector('[data-ebredes-age-gate]');
  if (!gate) return;
  const toggle = gate.querySelector('[data-ebredes-reveal]');
  const gallery = gate.querySelector('#ebredes-adult-works');
  const template = gate.querySelector('template[data-ebredes-works]');
  if (!toggle || !gallery || !template) return;
  const showLabel = toggle.textContent;
  const hideLabel = toggle.dataset.hideLabel;
  const origin = 'https://www.banhalmiphotography.com';
  const approvedFiles = /^\/assets\/img\/fine-art\/(?:archive-extended\/banhalmi-art-archive-|service-gallery\/banhalmi-fine-art-study-)\d{2}-[a-z0-9-]+\.webp$/;
  toggle.addEventListener('click', () => {
    if (!gallery.hidden) {
      gallery.hidden = true;
      gallery.replaceChildren();
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = showLabel;
      return;
    }
    const items = document.createDocumentFragment();
    for (const record of template.content.querySelectorAll('[data-ebredes-src]')) {
      const file = record.dataset.ebredesSrc;
      const caption = record.dataset.ebredesCaption;
      if (!approvedFiles.test(file) || !caption) continue;
      const item = document.createElement('li');
      const figure = document.createElement('figure');
      figure.setAttribute('role', 'button');
      figure.setAttribute('tabindex', '0');
      figure.setAttribute('aria-label', caption);
      const photo = document.createElement('img');
      photo.alt = caption;
      photo.loading = 'lazy';
      photo.decoding = 'async';
      photo.referrerPolicy = 'no-referrer';
      photo.crossOrigin = 'anonymous';
      photo.src = origin + file;
      const title = document.createElement('figcaption');
      title.textContent = caption;
      figure.append(photo, title);
      item.append(figure);
      items.append(item);
    }
    gallery.append(items);
    gallery.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.textContent = hideLabel;
  });
  toggle.hidden = false;
})();
