(() => {
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element
      ? event.target.closest('button[data-art-contact-reveal]')
      : null;
    if (!button) return;
    const link = document.getElementById(button.getAttribute('aria-controls'));
    if (!link || !link.matches('a[data-art-contact-value]') || button.nextElementSibling !== link) return;
    link.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    link.focus({ preventScroll: true });
    button.hidden = true;
  });
})();
