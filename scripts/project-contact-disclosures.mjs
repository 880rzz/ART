const CONTACT_RUNTIME = '/assets/js/contact-disclosure.js';
const contactHref = /\shref=(["'])(mailto:|tel:)([^"']+)\1/i;
const contactAnchor = /<a\b[^>]*>[\s\S]*?<\/a>/gi;

const showCopy = {
  en: { 'mailto:': 'Show email address', 'tel:': 'Show phone number' },
  hu: { 'mailto:': 'E-mail-cím megjelenítése', 'tel:': 'Telefonszám megjelenítése' },
  de: { 'mailto:': 'E-Mail-Adresse anzeigen', 'tel:': 'Telefonnummer anzeigen' }
};

function escapeAttr(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function withoutRawText(html, transform) {
  return html.split(/(<!--[\s\S]*?-->|<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)\s*>)/gi)
    .map((part, i) => i % 2 ? part : transform(part)).join('');
}

export function projectContactDisclosures(html, version) {
  if (!/<\/body\s*>/i.test(html) || html.includes('data-art-contact-runtime')) return html;
  const locale = html.match(/<html\b[^>]*\blang=["'](hu|de)\b/i)?.[1].toLowerCase() || 'en';
  let index = 0;
  let changed = 0;
  const ids = new Set([...html.matchAll(/\sid=(["'])([^"']+)\1/g)].map((match) => match[2]));
  const result = withoutRawText(html, (part) => part.replace(contactAnchor, (anchor) => {
    const opening = anchor.match(/^<a\b[^>]*>/i)[0];
    const hit = opening.match(contactHref);
    if (!hit) return anchor;
    const protocol = hit[2].toLowerCase();
    const address = hit[3].split('?')[0];
    const shown = anchor.slice(opening.length, -4);
    // Keep an existing descriptive call to action. Replace a bare address/number
    // with an explicit instruction, not a second marketing CTA.
    const originalText = shown.replace(/<[^>]*>/g, '').trim();
    const plain = protocol === 'mailto:' ? originalText.toLowerCase() === address.toLowerCase()
      : originalText.replace(/[^\d+]/g, '') === address.replace(/[^\d+]/g, '');
    const label = showCopy[locale][protocol];
    const buttonText = plain ? label : originalText;
    const aria = plain ? '' : ` aria-label="${escapeAttr(originalText)}: ${label}"`;
    const className = opening.match(/\sclass=(["'])([^"']*)\1/i)?.[2] || '';
    const buttonClasses = className.split(/\s+/).filter((name) => ['btn', 'btn-link', 'u-gold-text'].includes(name));
    let id = opening.match(/\sid=(["'])([^"']+)\1/i)?.[2];
    let revealed = opening;
    if (!id) {
      do { id = `art-contact-value-${++index}`; } while (ids.has(id));
      ids.add(id);
      revealed = revealed.replace(/>$/, ` id="${id}">`);
    }
    revealed = revealed.replace(/>$/, ' hidden data-art-contact-value>');
    changed += 1;
    return `<button type="button" class="${[...buttonClasses, 'art-contact-reveal'].join(' ')}" data-art-contact-reveal aria-expanded="false" aria-controls="${escapeAttr(id)}"${aria}>${buttonText}</button>${revealed}${plain ? shown : address}</a>`;
  }));
  return changed ? result.replace(/<\/body\s*>/i, `<script defer src="${CONTACT_RUNTIME}?v=${version}" data-art-contact-runtime></script></body>`) : html;
}
