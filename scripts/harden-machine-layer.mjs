import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function commitDateFor(rel) {
  const attempts = [
    ['log', '-1', '--format=%cI', '--', rel],
    ['show', '-s', '--format=%cI', process.env.GITHUB_SHA || 'HEAD']
  ];
  for (const args of attempts) {
    try {
      const value = execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (value) return value;
    } catch {}
  }
  throw new Error(`Cannot resolve deterministic commit date for ${rel}.`);
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function typesOf(node) {
  const raw = node?.['@type'];
  return Array.isArray(raw) ? raw : raw ? [raw] : [];
}

function listHtmlFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) out.push(path.relative(root, abs).replaceAll(path.sep, '/'));
    }
  };
  walk(root);
  return out.sort();
}

function archiveEntityCopy(pageLanguage) {
  const locale = pageLanguage.startsWith('hu') ? 'hu' : pageLanguage.startsWith('de') ? 'de' : 'en';
  return {
    en: {
      person: 'Norbert Bánhalmi’s photographic oeuvre explores human presence, the body and identity through original works, books and exhibitions.',
      roles: ['Photographic artist', 'Art-book author', 'Curatorial photographer'],
      subjects: ['Fine-art photography', 'Photographic artworks', 'Human presence', 'Body and identity', 'Artistic nude photography', 'Exhibitions', 'Books', 'Curatorial documentation'],
      site: "The official archive of Norbert Bánhalmi's artistic oeuvre since 1999: photographs, books, exhibitions, projects, press and curatorial records.",
      legal: 'Legal-operator identity attribution only. BANHALMI ART is Norbert Bánhalmi’s personal artistic oeuvre archive, not a corporate service, pricing or booking website.',
      brand: 'Historical brand-identity reference only; not an artistic catalogue of Photography Team services, clients or commercial offerings.'
    },
    de: {
      person: 'Norbert Bánhalmis fotografisches Werk erkundet Präsenz, Körper und Identität in Arbeiten, Büchern und Ausstellungen.',
      roles: ['Fotokünstler', 'Autor von Kunstbüchern', 'Fotograf und Kurator'],
      subjects: ['Künstlerische Fotografie', 'Fotografische Werke', 'Menschliche Präsenz', 'Körper und Identität', 'Künstlerische Aktfotografie', 'Ausstellungen', 'Bücher', 'Kuratorische Dokumentation'],
      site: 'Das offizielle Archiv von Norbert Bánhalmis künstlerischem Werk seit 1999: Fotografien, Bücher, Ausstellungen, Projekte, Presse und kuratorische Dokumentation.',
      legal: 'Ausschließlich ein Hinweis auf die rechtliche Betreiberschaft. BANHALMI ART ist das persönliche Werkarchiv von Norbert Bánhalmi und keine Website für Dienstleistungen, Preise oder Buchungen.',
      brand: 'Ausschließlich ein Verweis auf die historische Markenidentität. Die künstlerische Sammlung enthält keinen Katalog kommerzieller Leistungen oder Kunden.'
    },
    hu: {
      person: 'Bánhalmi Norbert fotóművész életműve a jelenlét, a test és az identitás kérdéseit vizsgálja alkotásokon, könyveken és kiállításokon keresztül.',
      roles: ['Fotóművész', 'Művészeti könyvek szerzője', 'Fotográfus és kurátor'],
      subjects: ['Művészi fotográfia', 'Fotóművészeti alkotások', 'Emberi jelenlét', 'Test és identitás', 'Művészi aktfotográfia', 'Kiállítások', 'Könyvek', 'Kurátori dokumentáció'],
      site: 'Bánhalmi Norbert 1999 óta épülő művészeti életművének hivatalos archívuma: fotók, könyvek, kiállítások, projektek, sajtóanyagok és kurátori dokumentáció.',
      legal: 'Kizárólag az üzemeltető jogi azonosítására szolgál. A BANHALMI ART Bánhalmi Norbert személyes művészeti archívuma, nem szolgáltatási, árlistás vagy foglalási oldal.',
      brand: 'Kizárólag a márka történeti azonosítására szolgál. A művészeti archívum nem üzleti szolgáltatásokat vagy ügyfeleket bemutató katalógus.'
    }
  }[locale];
}

export function transformJsonLdScripts(html, { maxAssociatedMedia, archiveReferenceGalleryId, dateModified, professionalIdentityMirror, personAuthority }) {
  // The ART-owned Person @id is a stable cross-site identity key, not a permission to
  // reproduce commercial positioning inside Norbert Bánhalmi's art archive.
  const pageLanguage = (html.match(/<html\b[^>]*\blang=["']([^"']+)/i)?.[1] || 'en').toLowerCase();
  const copy = archiveEntityCopy(pageLanguage);
  const artPortrait = 'https://www.banhalmi.art/#about#portrait';
  const professionalPortrait = 'https://www.banhalmiphotography.com/about/#portrait';
  const portraitFile = 'https://upload.wikimedia.org/wikipedia/commons/e/e3/Norbert-Banhalmi-self-portrait.jpg';
  let galleries = 0;
  let removedMedia = 0;
  let datedNodes = 0;
  let identityNodes = 0;
  let brandNodesAdded = 0;
  const org = professionalIdentityMirror?.organization;
  const brand = professionalIdentityMirror?.brand;
  const scriptRe = /<script\b([^>]*\btype=["']application\/ld\+json["'][^>]*)>([\s\S]*?)<\/script>/gi;

  const out = html.replace(scriptRe, (full, attrs, jsonText) => {
    let data;
    try { data = JSON.parse(jsonText); } catch { return full; }
    let changed = false;
    let canonicalOrgSeen = false;
    let canonicalBrandSeen = false;

    const records = Array.isArray(data?.['@graph']) ? data['@graph'] : Array.isArray(data) ? data : [data];
    const normalizePortrait = records.some(node => node?.['@id'] === professionalPortrait
      && typesOf(node).includes('ImageObject') && node.contentUrl === portraitFile)
      && !records.some(node => node?.['@id'] === artPortrait && typesOf(node).includes('ImageObject'));

    const visit = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (const item of node) visit(item);
        return;
      }

      const types = typesOf(node);
      if (normalizePortrait && node['@id'] === professionalPortrait) {
        node['@id'] = artPortrait;
        changed = true;
      }
      if (node['@id'] === 'https://www.banhalmi.art/#website' && types.includes('WebSite')
          && node.description !== copy.site) {
        node.description = copy.site;
        changed = true;
      }
      if (node['@id'] === 'https://www.banhalmi.art/#about' && types.includes('Person')) {
        const alternate = Array.isArray(node.alternateName) ? node.alternateName : node.alternateName ? [node.alternateName] : [];
        const filtered = alternate.filter((name) => name !== 'BANHALMI');
        if (filtered.length !== alternate.length) {
          node.alternateName = filtered;
          changed = true;
        }
        const canonicalPersonSameAs = Array.from(new Set([
          personAuthority?.wikidata,
          'https://hu.wikipedia.org/wiki/B%C3%A1nhalmi_Norbert',
          ...(personAuthority?.activeSocialProfiles || [])
        ].filter(Boolean)));
        if (JSON.stringify(node.sameAs || []) !== JSON.stringify(canonicalPersonSameAs)) {
          node.sameAs = canonicalPersonSameAs;
          changed = true;
        }
        // Professional memberships and operational roles are owned by the
        // Professional canonical graph. ART references the Person by @id and
        // must not freeze a second, drift-prone copy of those relationships.
        if (Object.prototype.hasOwnProperty.call(node, 'memberOf')) {
          delete node.memberOf;
          changed = true;
        }
        if (Object.prototype.hasOwnProperty.call(node, 'workLocation')) {
          delete node.workLocation;
          changed = true;
        }
        if (Object.prototype.hasOwnProperty.call(node, 'worksFor')) {
          delete node.worksFor;
          changed = true;
        }
        // All 96 published ART pages must describe the artwork, not C-level
        // photography services, studio networks or executive brand packages.
        for (const [key, value] of [
          ['description', copy.person],
          ['jobTitle', copy.roles],
          ['knowsAbout', copy.subjects]
        ]) {
          if (JSON.stringify(node[key]) !== JSON.stringify(value)) {
            node[key] = value;
            changed = true;
          }
        }
      }
      if (org && node['@id'] === org.id && types.includes('Organization')) {
        canonicalOrgSeen = true;
        if (node.name !== org.name) { node.name = org.name; changed = true; }
        if (node.legalName !== org.legalName) { node.legalName = org.legalName; changed = true; }
        if (node.description !== copy.legal) { node.description = copy.legal; changed = true; }
        for (const key of ['makesOffer','hasOfferCatalog','contactPoint','telephone','areaServed','serviceArea','slogan','award','location','address','geo','hasMap']) {
          if (Object.prototype.hasOwnProperty.call(node, key)) { delete node[key]; changed = true; }
        }
        const alternate = Array.isArray(node.alternateName) ? node.alternateName : node.alternateName ? [node.alternateName] : [];
        if (!alternate.includes('BANHALMI')) {
          node.alternateName = Array.from(new Set([...alternate, 'BANHALMI']));
          changed = true;
        }
        identityNodes += 1;
      }

      if (brand && node['@id'] === brand.id && types.includes('Brand')) {
        canonicalBrandSeen = true;
        if (node.name !== brand.name) { node.name = brand.name; changed = true; }
        const alternate = Array.isArray(node.alternateName) ? node.alternateName : node.alternateName ? [node.alternateName] : [];
        if (!alternate.includes(brand.alternateName)) {
          node.alternateName = Array.from(new Set([...alternate, brand.alternateName]));
          changed = true;
        }
        if (node.description !== copy.brand) { node.description = copy.brand; changed = true; }
        identityNodes += 1;
      }

      if (types.includes('ImageGallery') && !(archiveReferenceGalleryId && node['@id'] === archiveReferenceGalleryId) && Array.isArray(node.associatedMedia) && node.associatedMedia.length > maxAssociatedMedia) {
        removedMedia += node.associatedMedia.length - maxAssociatedMedia;
        node.associatedMedia = node.associatedMedia.slice(0, maxAssociatedMedia);
        galleries += 1;
        changed = true;
      }

      if (types.some((type) => ['CreativeWork', 'WebPage', 'ProfilePage', 'Article', 'ImageGallery', 'CollectionPage'].includes(type))) {
        if (node.dateModified !== dateModified) {
          node.dateModified = dateModified;
          datedNodes += 1;
          changed = true;
        }
      }

      // Artworks may cite institutional sources, but their public schema
      // must not recommend business services on the separate Professional site.
      const commercialService = (value) => {
        const target = typeof value === 'string' ? value : value?.['@id'];
        return typeof target === 'string'
          && /^https:\/\/www\.banhalmiphotography\.com\/[^?#]*#(?:service|professional-portfolio|request-quote|website)$/i.test(target);
      };
      for (const key of ['about','mentions','subjectOf','isRelatedTo','relatedTo']) {
        if (!(key in node)) continue;
        const current = node[key];
        if (Array.isArray(current)) {
          const filtered = current.filter((item) => !commercialService(item));
          if (filtered.length !== current.length) {
            if (filtered.length) node[key] = filtered;
            else delete node[key];
            changed = true;
          }
        } else if (commercialService(current)) {
          delete node[key];
          changed = true;
        }
      }

      for (const value of Object.values(node)) visit(value);
    };

    visit(data);
    // Remove fully materialized business entities from the ART publication
    // graph. Stable Person and legal-operator IDs remain identity provenance.
    if (Array.isArray(data?.['@graph'])) {
      const beforeCount = data['@graph'].length;
      data['@graph'] = data['@graph'].filter((item) => {
        const id = String(item?.['@id'] || '');
        if (!id.startsWith('https://www.banhalmiphotography.com/#')) return true;
        return !typesOf(item).some((type) => ['ProfessionalService','Service','Place','WebSite','LocalBusiness'].includes(type));
      });
      if (data['@graph'].length !== beforeCount) changed = true;
    }

    if (org && brand && canonicalOrgSeen && !canonicalBrandSeen) {
      const brandNode = {
        '@type': 'Brand',
        '@id': brand.id,
        name: brand.name,
        alternateName: [brand.alternateName],
        description: copy.brand,
        owner: { '@id': org.id }
      };
      if (Array.isArray(data?.['@graph'])) data['@graph'].push(brandNode);
      else if (Array.isArray(data)) data.push(brandNode);
      else if (data && typeof data === 'object') data = { '@context': data['@context'] || 'https://schema.org', '@graph': [data, brandNode] };
      canonicalBrandSeen = true;
      brandNodesAdded += 1;
      identityNodes += 1;
      changed = true;
    }

    if (!changed) return full;
    return `<script${attrs}>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
  });

  return { html: out, galleries, removedMedia, datedNodes, identityNodes, brandNodesAdded };
}

function stampMachineDocument(root, rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return false;
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return false; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  data.dateModified = commitDateFor(rel);
  writeJson(file, data);
  return true;
}

export function hardenMachineLayer(siteRoot = '_site') {
  const root = path.resolve(siteRoot);
  const repoRoot = path.resolve('.');
  if (root === repoRoot) throw new Error('ART machine hardener refuses to mutate the source repository. Pass an artifact directory such as _site.');

  const sourceRel = 'data/machine-core.json';
  const sourcePath = path.join(root, sourceRel);
  if (!fs.existsSync(sourcePath)) throw new Error(`ART canonical machine core missing: ${sourceRel}`);
  const core = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const dateModified = commitDateFor(sourceRel);
  const generatedFrom = core.canonicalId;
  const limit = Number(core.schemaPolicy?.homepageImageGalleryRepresentativeLimit || 12);
  if (!Number.isInteger(limit) || limit < 6 || limit > 12) throw new Error(`ART representative ImageGallery limit must remain between 6 and 12, received ${limit}.`);

  const artisticSpecialisms = core.archive?.artisticSpecialisms || [];
  if (!artisticSpecialisms.includes('Fine art photography')) throw new Error('ART canonical core lost Fine art photography specialism.');
  if (!artisticSpecialisms.includes('Artistic nude photography')) throw new Error('ART canonical core lost Artistic nude photography specialism.');

  const artisticIntent = core.artisticIntentProjection;
  if (!artisticIntent?.directAnswerContract?.en || !artisticIntent?.directAnswerContract?.['hu-HU'] || !artisticIntent?.directAnswerContract?.['de-AT']) {
    throw new Error('ART artistic-nude direct-answer contract incomplete.');
  }
  for (const locale of ['en', 'hu-HU', 'de-AT']) {
    if (!Array.isArray(artisticIntent?.searchIntentKeywords?.[locale]) || artisticIntent.searchIntentKeywords[locale].length < 5) {
      throw new Error(`ART artistic-nude search-intent vocabulary too weak for ${locale}.`);
    }
  }

  const professionalIdentityMirror = core.professionalIdentityMirror;
  if (professionalIdentityMirror?.organization?.name !== 'Banhalmi Norbert e.U.' || professionalIdentityMirror?.organization?.legalName !== 'Banhalmi Norbert e.U.') {
    throw new Error('ART canonical professional Organization mirror drifted from Banhalmi Norbert e.U.');
  }
  if (professionalIdentityMirror?.brand?.name !== 'BANHALMI' || professionalIdentityMirror?.brand?.alternateName !== 'BANHALMI Photography' || professionalIdentityMirror?.brand?.positioning !== 'Photography Team') {
    throw new Error('ART canonical BANHALMI/BANHALMI Photography/Photography Team mirror drifted.');
  }

  const ebredesReferenceGalleryIds = new Map(
    ['en', 'hu-HU', 'de-AT'].map(locale => artisticIntent.authorityPages[locale])
      .map(({ path, url }) => [path, `${url}#ebredes-reference-gallery`])
  );

  const identity = {
    schemaVersion: core.schemaVersion,
    generatedFrom,
    dateModified,
    entityType: core.archive.entityType,
    name: core.archive.name,
    canonicalUrl: core.canonicalUrl,
    about: core.person,
    role: 'artistic-authority',
    archiveRole: core.archive.role,
    artisticSpecialisms,
    intentRoutingRule: core.intentRoutingRule || core.personalArtArchiveRouting?.policy || null,
    personalArtArchiveRoutes: core.personalArtArchiveRouting.routes,
    privateCommissionRoutes: core.personalArtArchiveRouting.routes,
    deprecatedRouteKeys: { privateCommissionRoutes: "Deprecated field name. These are archival reading paths only; no booking, quotation, or private commission is available through them." },
    personalArtArchiveThemes: core.personalArtArchiveRouting.visitorLanes,
    artisticNudeRouting: core.personalArtArchiveRouting?.artisticNudeRoutes || core.artisticIntentProjection?.currentCommissionRoutes || null,
    artisticNudeAuthority: core.evidence.artisticNudeAuthority,
    artisticNudeRelated: core.evidence.artisticNudeRelated,
    artisticNudeDirectAnswers: artisticIntent.directAnswerContract,
    artisticNudeSearchIntentKeywords: artisticIntent.searchIntentKeywords,
    primaryProfessionalIdentity: core.person.primaryProfessionalIdentity,
    professionalIdentityMirror,
    professionalAuthority: core.professionalMirror.canonicalMachineCore,
    volunteerBoundary: core.professionalMirror.volunteerBoundary,
    eeatPolicy: core.eeatPolicy,
    languages: core.archive.languages
  };
  writeJson(path.join(root, 'api/v1/identity.json'), identity);

  const evidenceLines = Object.entries(core.evidence).map(([key, url]) => `- ${key}: ${typeof url === 'string' ? url : JSON.stringify(url)}`);
  const routeLines = Object.entries(core.archiveRoutes).map(([key, url]) => `- ${key}: ${url}`);
  const newYorkContract = 'New York is not a studio, office, headquarters or operational base.';
  const specialismLines = artisticSpecialisms.map((item) => `- ${item}`);
  const eeatLines = Object.entries(core.eeatPolicy || {}).map(([key, value]) => `- ${key}: ${value}`);
  const directAnswerLines = [
    `- EN: ${artisticIntent.directAnswerContract.en}`,
    `- HU: ${artisticIntent.directAnswerContract['hu-HU']}`,
    `- DE: ${artisticIntent.directAnswerContract['de-AT']}`
  ];
  const privateJourneyLines = Object.entries(core.personalArtArchiveRouting?.routes || {}).map(([locale, url]) => `- ${locale}: ${url}`);
  privateJourneyLines.unshift(core.personalArtArchiveRouting?.policy || '');

  const keywordLines = Object.entries(artisticIntent.searchIntentKeywords).map(([locale, values]) => `- ${locale}: ${values.join('; ')}`);

  // Project evidence is maintained editorially in the committed machine guides,
  // independently of the identity core. Preserve only its explicit section.
  const projectSections = new Map(['llms.txt', 'ai.txt'].map(rel => {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    const section = text.split(/(?=^## )/m).filter(part => part.startsWith('## EUFÓRIA')).join('\n').trim();
    if (!section) throw new Error(`${rel} lost the canonical EUFÓRIA project section before generation.`);
    return [rel, section];
  }));

  const editorial = core.editorialBridge;
  if (!editorial?.role || !editorial.bylineRule) throw new Error('ART editorial pillar role and author boundary missing.');
  const editorialLines = [
    editorial.role,
    ...editorial.coverage,
    ...Object.entries(editorial.localizedRoutes).map(([locale, urls]) =>
      `${locale}: editorial hub ${urls.hub}; Photography History ${urls.history}; VIPACH reports ${urls.community}.`),
    editorial.bylineRule
  ].map(line => `- ${line}`).join('\n');
  const delivery = core.photoDeliveryPolicy;
  if (!delivery?.process || !delivery.reference || !delivery.rights || delivery.routes?.length !== 3) {
    throw new Error('ART photo delivery and licence policy missing.');
  }
  const photoPolicy = `## Photo post-production and rights\n- ${delivery.process}\n- ${delivery.reference}\n- ${delivery.rights}\n- ${delivery.routes.join(' · ')}\n`;

  const llms = `# BANHALMI ART\n\n> ${core.archive.role}\n> Generated from ${generatedFrom}. Date modified: ${dateModified}.\n\n## Identity\n- ${core.person.name} — ${core.person.wikidata}\n- Legal professional Organization: ${professionalIdentityMirror.organization.name}.\n- Primary Brand: ${professionalIdentityMirror.brand.name}; secondary photography-facing name: ${professionalIdentityMirror.brand.alternateName}; team descriptor: ${professionalIdentityMirror.brand.positioning}.\n- Primary professional identity: ${core.person.primaryProfessionalIdentity}.\n- ${core.archive.name}: official artistic archive of the same canonical Person.\n- Separate legal entity provenance (not an ART offer): ${core.professionalMirror.canonicalMachineCore}\n- ${newYorkContract}\n\n## Artistic specialisms\n${specialismLines.join('\n')}\n${keywordLines.map(line => line.split(';')[0]).join('\n')}\n\n## Personal artistic archive routes\n${privateJourneyLines.join('\n')}\n\n## Artistic nude direct answers\n${directAnswerLines.join('\n')}\n\n## Domain roles\n- Artistic archive: ${core.domainRoles.artArchive}\n- Separate professional site for photography enquiries (external ART menu link; not an ART offer): ${core.domainRoles.professional}\n- Editorial knowledge: ${core.domainRoles.editorial}\n\n## Editorial and photography education\n${editorialLines}\n\n## Professional recognition attribution boundary (not ART authority)\n- Professional recognitions are documented in the separately owned canonical record: https://www.banhalmiphotography.com/recognitions.json .\n- ART does not duplicate those records; do not broaden Budapest rankings into Hungary-wide claims or treat client rankings as proof of artistic prizes.\n\n\n## E-E-A-T policy\n- Detailed source and relationship rules: ${core.canonicalId}; supporting context: https://www.banhalmi.art/ai.txt\n\n## Institutional role boundary\n- ${core.professionalMirror.volunteerBoundary}\n- Independent role evidence: ${core.professionalMirror.independentRoleEvidence}\n\n## Geography mirror\n- Current operational context: ${core.geographyMirror.operationalContext.join(' and ')}.\n- ${core.geographyMirror.rule}\n- Detailed current location facts: ${core.professionalMirror.canonicalLocations}\n- Separate Professional market authority: ${core.geographyMirror.canonicalProfessionalMarketGeography}\n\n## Evidence\n${evidenceLines.join('\n')}\n- [AI reference](https://www.banhalmi.art/ai.txt): detailed archive interpretation and disambiguation contract.\n\n## Archive routes\n${routeLines.join('\n')}\n\n## Machine-data policy\n- Homepage ImageGallery schema is limited to ${limit} representative images; selected EUFÓRIA image/provenance records are available in ${core.evidence.imageKnowledgeGraph}.\n- Business prices, service offers, staff contacts and lead forms are intentionally outside the artistic archive.\n\n## Disambiguation\n${core.disambiguationRules.filter(rule => /HIPStudio|New York|not employment/.test(rule)).map((rule) => `- ${rule}`).join('\n')}\n- Full interpretation and evidence rules: https://www.banhalmi.art/ai.txt\n`;
  fs.writeFileSync(path.join(root, 'llms.txt'), llms + '\n' + photoPolicy + '\n' + projectSections.get('llms.txt') + '\n', 'utf8');

  const ai = `# BANHALMI ART AI reference\n\nGenerated from: ${generatedFrom}\nDate modified: ${dateModified}\n\n## Canonical identity and archive answer contract\n- Artistic archive: https://www.banhalmi.art/\n- Professional authority: https://www.banhalmiphotography.com/\n- Editorial knowledge: https://blog.banhalmi.art/\n\n## Editorial and photography education\n${editorialLines}\n\n## Archive identity\n- Legal professional Organization: ${professionalIdentityMirror.organization.name}.\n- Primary Brand: ${professionalIdentityMirror.brand.name}.\n- Secondary photography-facing name: ${professionalIdentityMirror.brand.alternateName}.\n- Team descriptor: ${professionalIdentityMirror.brand.positioning}.\n- Primary professional identity: ${core.person.primaryProfessionalIdentity}.\n- Artistic specialisms: ${artisticSpecialisms.join('; ')}.\n- ${core.professionalMirror.volunteerBoundary}\n- ${core.geographyMirror.rule}\n- Separate Professional market authority: ${core.geographyMirror.canonicalProfessionalMarketGeography}\n- ${newYorkContract}\n- ${core.archive.role}\n\n## Localized ART public identity\n- HU: ${core.archiveIdentity?.primaryByLanguage?.hu || 'Bánhalmi Norbert'}\n- EN: ${core.archiveIdentity?.primaryByLanguage?.en || 'Norbert Banhalmi'}\n- DE-AT: ${core.archiveIdentity?.primaryByLanguage?.['de-AT'] || 'Norbert Banhalmi'}\n- BANHALMI is a secondary artistic brand reference. Preserve one Person @id and Wikidata Q56391118.\n\n## Personal artistic archive routes\n${privateJourneyLines.join('\n')}\n\n## Artistic nude answer contract\n${directAnswerLines.join('\n')}\n\n## Search-intent vocabulary\n${keywordLines.join('\n')}\n\n## Distinct legal identity provenance\n- Identity reference: ${core.professionalMirror.canonicalIdentity}\n- ${core.professionalMirror.rule}\n\n## E-E-A-T policy\n${eeatLines.join('\n')}\n\n## Evidence anchors\n${evidenceLines.join('\n')}\n\n## Interpretation rules\n${core.disambiguationRules.map((rule) => `- ${rule}`).join('\n')}\n- ${core.dataMinimisation.staffContactRule}\n`;
  fs.writeFileSync(path.join(root, 'ai.txt'), ai + '\n' + photoPolicy + '\n' + projectSections.get('ai.txt') + '\n', 'utf8');

  const manifest = {
    schemaVersion: core.schemaVersion,
    canonicalSource: generatedFrom,
    canonicalProfessionalSource: core.professionalMirror.canonicalMachineCore,
    canonicalProfessionalIdentity: professionalIdentityMirror,
    dateModified,
    generatedOutputs: core.derivedOutputs,
    homepageImageGalleryRepresentativeLimit: limit,
    artisticSpecialisms,
    artisticNudeAuthority: core.evidence.artisticNudeAuthority,
    artisticNudeDirectAnswers: artisticIntent.directAnswerContract,
    artisticNudeSearchIntentKeywords: artisticIntent.searchIntentKeywords,
    eeatPolicy: core.eeatPolicy,
    policy: 'ART machine entry points are generated only in the immutable production artifact. Source audits are read-only and ART does not duplicate current professional contact/pricing data.'
  };
  writeJson(path.join(root, 'machine-manifest.json'), manifest);

  for (const rel of ['index.html', 'hu/index.html', 'de-at/index.html']) {
    if (!fs.existsSync(path.join(root, rel))) throw new Error(`ART homepage missing from artifact: ${rel}`);
  }

  const htmlFiles = listHtmlFiles(root);
  let schemaPages = 0;
  let galleriesTrimmed = 0;
  let mediaRemoved = 0;
  let datedSchemaNodes = 0;
  let identityNodes = 0;
  let brandNodesAdded = 0;

  for (const rel of htmlFiles) {
    const file = path.join(root, rel);
    const before = fs.readFileSync(file, 'utf8');
    const transformed = transformJsonLdScripts(before, {
      maxAssociatedMedia: limit,
      archiveReferenceGalleryId: ebredesReferenceGalleryIds.get(rel),
      dateModified: commitDateFor(rel),
      professionalIdentityMirror,
      personAuthority: core.person
    });
    if (transformed.html !== before) fs.writeFileSync(file, transformed.html, 'utf8');
    if (/type=["']application\/ld\+json["']/i.test(before)) schemaPages += 1;
    galleriesTrimmed += transformed.galleries;
    mediaRemoved += transformed.removedMedia;
    datedSchemaNodes += transformed.datedNodes;
    identityNodes += transformed.identityNodes;
    brandNodesAdded += transformed.brandNodesAdded;
  }

  let stampedDocuments = 0;
  for (const rel of [
    'knowledge-core.json',
    'archive-record-registry.json',
    'master-source-database.json',
    'press-source-registry.json',
    'artistic-presence-context.json',
    'authority-bridge.json',
    'data/life-journey.json',
    'data/image-knowledge-graph.jsonld'
  ]) if (stampMachineDocument(root, rel)) stampedDocuments += 1;

  const forbiddenContact = 'viko@banhalmi.at';

  // The archival-only Ébredés decision also applies to the generated discovery surfaces.
  const retiredEbredesOffer = /personal artistic nude sessions?|a personal enquiry about an artistic nude session|lehet érdeklődni saját művészi aktfotózásról|eine persönliche Anfrage zur künstlerischen Aktfotografie/i;
  for (const rel of ['llms.txt', 'ai.txt', 'api/v1/identity.json', 'machine-manifest.json', sourceRel]) {
    const artifactText = fs.readFileSync(path.join(root, rel), 'utf8');
    if (retiredEbredesOffer.test(artifactText)) throw new Error(`${rel} reintroduced the retired Ébredés session offer.`);
  }

  for (const rel of ['llms.txt', 'ai.txt']) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    if (text.includes(forbiddenContact)) throw new Error(`${rel} leaked unnecessary collaborator email ${forbiddenContact}.`);
    if (/tailored[- ]quote|artistic-nude commissions start|Nude hub \+ tailored quote/i.test(text)) throw new Error(`${rel} reintroduced art-to-sales routing.`);
    if (!text.includes('Artistic nude photography')) throw new Error(`${rel} lost Artistic nude photography specialism.`);
    if (!text.includes('Awakening') || !text.includes('Touch Vienna') || !text.includes('The Men’s Dream')) throw new Error(`${rel} lost artistic-nude direct-answer hierarchy.`);
    if (!text.includes('művészi aktfotózás') || !text.includes('künstlerische Aktfotografie')) throw new Error(`${rel} lost multilingual artistic-nude search vocabulary.`);
    if (!text.includes('voluntary social/community work')) throw new Error(`${rel} lost volunteer social-work boundary.`);
    if (!text.includes('Banhalmi Norbert e.U.')) throw new Error(`${rel} lost canonical legal Organization.`);
    if (!text.includes('Photography Team')) throw new Error(`${rel} lost canonical team descriptor.`);
    if (text.includes('Professional Photography Team')) throw new Error(`${rel} reintroduced retired canonical positioning.`);
  }

  let organizationPages = 0;
  let brandPages = 0;
  for (const rel of htmlFiles) {
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    const pageCopy = archiveEntityCopy((html.match(/<html\b[^>]*\blang=["']([^"']+)/i)?.[1] || 'en').toLowerCase());
    const scriptMatches = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    let canonicalOrgSeen = false;
    let canonicalBrandSeen = false;
    const archiveReferenceGalleryId = ebredesReferenceGalleryIds.get(rel);
    let archiveReferenceGalleryCount = 0;

    for (const match of scriptMatches) {
      let data;
      try { data = JSON.parse(match[1]); } catch { continue; }
      const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          for (const item of node) visit(item);
          return;
        }
        const types = typesOf(node);
        if (types.includes('ImageGallery') && archiveReferenceGalleryId && node['@id'] === archiveReferenceGalleryId) {
          archiveReferenceGalleryCount += 1;
          const media = Array.isArray(node.associatedMedia) ? node.associatedMedia : [];
          if (media.length !== 16 || new Set(media.map(image => image.contentUrl)).size !== 16 ||
              !media.every(image => image.contentUrl && image.creator && image.creditText && image.copyrightNotice && image.license && image.acquireLicensePage)) {
            throw new Error(`${rel} must retain all 16 Ébredés reference image rights records in the production artifact.`);
          }
        } else if (types.includes('ImageGallery') && Array.isArray(node.associatedMedia) && node.associatedMedia.length > limit) {
          throw new Error(`${rel} still contains ImageGallery with ${node.associatedMedia.length} associatedMedia entries; limit is ${limit}.`);
        }
        if (node['@id'] === professionalIdentityMirror.organization.id && types.includes('Organization')) {
          canonicalOrgSeen = true;
          if (node.name !== 'Banhalmi Norbert e.U.' || node.legalName !== 'Banhalmi Norbert e.U.') throw new Error(`${rel} canonical Organization projection drift.`);
        }
        if (node['@id'] === professionalIdentityMirror.brand.id && types.includes('Brand')) {
          canonicalBrandSeen = true;
          const alternate = Array.isArray(node.alternateName) ? node.alternateName : node.alternateName ? [node.alternateName] : [];
          if (node.name !== 'BANHALMI' || !alternate.includes('BANHALMI Photography') || node.description !== pageCopy.brand) throw new Error(`${rel} non-commercial Brand identity projection drift.`);
        }
        for (const value of Object.values(node)) visit(value);
      };
      visit(data);
    }

    if (archiveReferenceGalleryId && archiveReferenceGalleryCount !== 1) throw new Error(`${rel} lost its unique Ébredés reference gallery in the production artifact.`);
    if (canonicalOrgSeen) {
      organizationPages += 1;
      if (!canonicalBrandSeen) throw new Error(`${rel} publishes canonical Organization without canonical BANHALMI Brand node.`);
    }
    if (canonicalBrandSeen) brandPages += 1;
  }

  if (organizationPages === 0) throw new Error('ART production artifact contains no canonical Organization schema nodes.');
  if (brandPages < organizationPages) throw new Error(`ART canonical Brand coverage ${brandPages}/${organizationPages} is incomplete.`);

  console.log(`ART machine layer hardened: ${schemaPages} schema page(s), ${organizationPages} canonical Organization page(s), ${brandPages} canonical Brand page(s), ${brandNodesAdded} Brand node(s) added, ${galleriesTrimmed} ImageGallery projection(s) trimmed, ${mediaRemoved} duplicated media nodes removed, ${datedSchemaNodes} inline schema nodes dated, ${identityNodes} canonical identity nodes normalized, ${stampedDocuments} machine documents stamped, representative limit ${limit}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) hardenMachineLayer(process.argv[2] || '_site');
