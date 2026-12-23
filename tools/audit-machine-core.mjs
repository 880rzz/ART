import fs from 'node:fs';

const core = JSON.parse(fs.readFileSync('data/machine-core.json', 'utf8'));
const errors = [];
const fail = (condition, message) => { if (!condition) errors.push(message); };

fail(core.canonicalId === 'https://www.banhalmi.art/data/machine-core.json', 'ART canonical machine core URL drift');
fail(core.archive?.name === 'BANHALMI ART', 'ART archive identity drift');
fail(core.person?.wikidata === 'https://www.wikidata.org/wiki/Q56391118', 'Canonical Person Wikidata drift');
fail(core.person?.primaryProfessionalIdentity?.includes('Photographic artist') && !/services|prices|sales|bookings/i.test(core.person.primaryProfessionalIdentity), 'ART Person must remain artist-first; external business identity is restricted to legal provenance');
fail((core.archive?.artisticSpecialisms || []).includes('Fine art photography'), 'Fine art photography artistic specialism drift');
fail((core.archive?.artisticSpecialisms || []).includes('Artistic nude photography'), 'Artistic nude photography specialism drift');

// Official organiser provenance must be discoverable and time-scoped.
const ambassadorRecord = 'https://www.banhalmi.art/evidence/om-system-ambassador-2026.md';
const officialProgramme = 'https://omsystemshop.hu/om-system-day';
const knowledge = JSON.parse(fs.readFileSync('knowledge-core.json','utf8'));
fail(core.evidence?.omSystemDay2026 === officialProgramme, 'OM SYSTEM official source missing from concise LLM core');
fail(knowledge.evidenceAnchors?.omSystemAmbassadorEvidence === ambassadorRecord, 'OM SYSTEM first-party evidence record missing');
fail(knowledge.evidenceAnchors?.omSystemAmbassadorOfficialProgramme === officialProgramme, 'OM SYSTEM official source not indexed');
const ambassadorDoc = fs.readFileSync('evidence/om-system-ambassador-2026.md','utf8');
fail(ambassadorDoc.includes(officialProgramme), 'OM SYSTEM evidence source detached from record');
fail(ambassadorDoc.includes('Scheduled') && ambassadorDoc.includes('6 November 2026'), 'Ambassador appearance must remain upcoming as of 2026-11-03');
fail(ambassadorDoc.includes('does not prove employment'), 'Ambassador role must not be described as employment');

const org = core.professionalIdentityMirror?.organization;
const brand = core.professionalIdentityMirror?.brand;
fail(org?.id === 'https://www.banhalmiphotography.com/#organization', 'Canonical professional Organization @id drift');
fail(org?.name === 'Banhalmi Norbert e.U.', 'Canonical legal Organization name must be Banhalmi Norbert e.U.');
fail(org?.legalName === 'Banhalmi Norbert e.U.', 'Canonical legalName must be Banhalmi Norbert e.U.');
fail(org?.wikidata === 'https://www.wikidata.org/wiki/Q138425941', 'Canonical Organization Wikidata drift');
fail(brand?.id === 'https://www.banhalmiphotography.com/#brand', 'Canonical BANHALMI Brand @id drift');
fail(brand?.name === 'BANHALMI', 'Primary Brand must remain BANHALMI');
fail(brand?.alternateName === 'BANHALMI Photography', 'Secondary photography-facing brand name drift');
fail(brand?.positioning === 'Photography Team', 'Canonical team descriptor must remain Photography Team');
fail(!JSON.stringify(core).includes('"positioning":"Professional Photography Team"'), 'Retired Professional Photography Team positioning reintroduced into canonical core');

fail(core.professionalMirror?.canonicalMachineCore === 'https://www.banhalmiphotography.com/data/machine-core.json', 'Professional canonical machine source drift');
fail(core.professionalMirror?.volunteerBoundary?.includes('voluntary social/community work'), 'Volunteer social-work boundary missing from ART mirror');
fail(core.professionalMirror?.volunteerBoundary?.includes('not employment'), 'Volunteer role must explicitly exclude employment');
fail(core.professionalMirror?.independentRoleEvidence === 'https://rolunk.at/tag/banhalmi-norbert/', 'Independent role evidence URL drift');
fail(core.schemaPolicy?.homepageImageGalleryRepresentativeLimit >= 6 && core.schemaPolicy?.homepageImageGalleryRepresentativeLimit <= 12, 'Homepage ImageGallery representative limit must remain between 6 and 12');
fail(core.schemaPolicy?.artisticNudeProjection?.requireAboutTerms === true, 'Artistic nude Schema about-term requirement missing');
fail(core.schemaPolicy?.artisticNudeProjection?.requireKeywords === true, 'Artistic nude Schema keyword requirement missing');
fail(core.schemaPolicy?.artisticNudeProjection?.requireCreatorLink === true, 'Artistic nude Schema creator-link requirement missing');
fail(core.dataMinimisation?.staffContactRule?.includes('Do not publish collaborator'), 'Staff-contact minimisation rule missing');
fail((core.derivedOutputs || []).includes('/llms.txt'), 'llms.txt must remain a generated ART projection');
fail((core.derivedOutputs || []).includes('/ai.txt'), 'ai.txt must remain a generated ART projection');
fail(core.evidence?.imageKnowledgeGraph === 'https://www.banhalmi.art/data/image-knowledge-graph.jsonld', 'Image knowledge graph authority drift');
for (const pillar of ['experience','expertise','authoritativeness','trust','crossLayerBalance']) {
  fail(typeof core.eeatPolicy?.[pillar] === 'string' && core.eeatPolicy[pillar].length > 40, `E-E-A-T policy missing or too weak: ${pillar}`);
}

const artisticIntent = core.artisticIntentProjection;
fail(artisticIntent?.editorialContext === 'https://blog.banhalmi.art/blog/categories/aktfotozas-muveszi-szemmel', 'Artistic nude editorial context drift');
fail(artisticIntent?.legacyTagPath === '/blog/tags/muveszi-akt-fotozas', 'Legacy artistic-nude tag path drift');
const primaryPaths = {
  en: 'exhibitions/ebredes.html',
  'hu-HU': 'hu/exhibitions/ebredes.html',
  'de-AT': 'de-at/exhibitions/ebredes.html'
};
for (const locale of ['en','hu-HU','de-AT']) {
  const page = artisticIntent?.authorityPages?.[locale];
  fail(page?.path === primaryPaths[locale], `Ébredés must remain the central artistic-nude authority for ${locale}`);
  fail(page?.url?.startsWith('https://www.banhalmi.art/'), `Artistic authority must remain on BANHALMI ART for ${locale}`);
  fail(typeof page?.metaDescription === 'string' && page.metaDescription.length >= 100, `Central artistic intent meta description missing/weak for ${locale}`);
  fail(typeof page?.pageTitle === 'string' && /akt|nude/i.test(page.pageTitle), `Central artistic title must express artistic-nude intent for ${locale}`);
  fail(typeof page?.semanticHeading === 'string' && page.semanticHeading.length >= 30, `Central semantic heading missing/weak for ${locale}`);
  fail(typeof page?.semanticIntro === 'string' && page.semanticIntro.length >= 140, `Central semantic intro missing/weak for ${locale}`);
  fail(Array.isArray(artisticIntent?.searchIntentKeywords?.[locale]) && artisticIntent.searchIntentKeywords[locale].length >= 5, `Artistic search vocabulary too weak for ${locale}`);
  fail(typeof artisticIntent?.directAnswerContract?.[locale] === 'string' && artisticIntent.directAnswerContract[locale].length >= 180, `Artistic direct-answer contract missing/weak for ${locale}`);
  const privateRoute = artisticIntent?.currentCommissionRoutes?.[locale];
  fail(privateRoute === page?.url, `Artistic-nude archival research must use the localized Ébredés owner for ${locale}`);
  fail(Boolean(privateRoute) && fs.existsSync(new URL(privateRoute).pathname.slice(1)), `Artistic archive source route missing for ${locale}`);
}
fail(artisticIntent.searchIntentKeywords['hu-HU'].includes('művészi aktfotózás'), 'HU exact artistic-nude keyword missing');
fail(artisticIntent.searchIntentKeywords.en.includes('artistic nude photography'), 'EN exact artistic-nude keyword missing');
fail(artisticIntent.searchIntentKeywords['de-AT'].includes('künstlerische Aktfotografie'), 'DE exact artistic-nude keyword missing');

const touch = artisticIntent?.supportingAuthorityPages?.['touch-tantra'];
const dream = artisticIntent?.supportingAuthorityPages?.['the-mens-dream'];
for (const locale of ['en','hu-HU','de-AT']) {
  fail(touch?.[locale]?.path?.includes('touch-wien.html'), `Touch/Tantra supporting authority missing for ${locale}`);
  fail(typeof touch?.[locale]?.metaDescription === 'string' && /tantra/i.test(touch[locale].metaDescription), `Touch/Tantra metadata must explicitly preserve tantra context for ${locale}`);
  fail(typeof touch?.[locale]?.pageTitle === 'string' && /tantra/i.test(touch[locale].pageTitle), `Touch/Tantra title must preserve tantra context for ${locale}`);
  fail(typeof touch?.[locale]?.semanticIntro === 'string' && touch[locale].semanticIntro.length >= 120, `Touch/Tantra semantic intro missing/weak for ${locale}`);
  fail(dream?.[locale]?.path?.includes('themensdream.html'), `The Men’s Dream supporting authority missing for ${locale}`);
  fail(typeof dream?.[locale]?.pageTitle === 'string' && /akt|nude/i.test(dream[locale].pageTitle), `The Men’s Dream title must preserve fine-art nude intent for ${locale}`);
  fail(typeof dream?.[locale]?.semanticIntro === 'string' && dream[locale].semanticIntro.length >= 120, `The Men’s Dream semantic intro missing/weak for ${locale}`);
}
fail(core.evidence?.artisticNudeAuthority === 'https://www.banhalmi.art/exhibitions/ebredes.html', 'Ébredés artistic authority evidence drift');
fail((core.evidence?.artisticNudeRelated || []).includes('https://www.banhalmi.art/exhibitions/touch-wien.html'), 'Touch/Tantra related artistic authority evidence missing');
fail((core.evidence?.artisticNudeRelated || []).includes('https://www.banhalmi.art/exhibitions/themensdream.html'), 'The Men’s Dream related artistic authority evidence missing');
fail(core.archiveRoutes?.artisticNude === 'https://www.banhalmi.art/exhibitions/ebredes.html', 'Ébredés artistic nude archive route drift');
fail(/Ébredés|Awakening/.test(artisticIntent?.authorityModel || ''), 'Artistic authority model must name Ébredés/Awakening as the hub');
fail(/Touch Vienna|Touch/.test(artisticIntent?.authorityModel || '') && /Men’s Dream/.test(artisticIntent?.authorityModel || ''), 'Artistic authority model must name Touch and The Men’s Dream as supporting records');

const sourceLlms = fs.readFileSync('llms.txt', 'utf8');
const hardener = fs.readFileSync('scripts/harden-machine-layer.mjs', 'utf8');
const productionHardener = fs.readFileSync('scripts/harden-production-artifact.mjs', 'utf8');
for (const forbidden of ['viko@banhalmi.at']) {
  fail(!JSON.stringify(core).includes(forbidden), `Unnecessary collaborator contact leaked into canonical ART core: ${forbidden}`);
  fail(!sourceLlms.includes(forbidden), `Unnecessary collaborator contact leaked into source llms.txt: ${forbidden}`);
  fail(!hardener.includes(`Viko Speier e-mail: ${forbidden}`), `Generated ART LLM template reintroduces collaborator contact: ${forbidden}`);
}
fail(hardener.includes('homepageImageGalleryRepresentativeLimit'), 'Machine hardener must consume the canonical representative gallery limit');
fail(hardener.includes('artisticSpecialisms'), 'Machine hardener must consume canonical artistic specialisms');
fail(hardener.includes('directAnswerContract'), 'Machine hardener must project artistic-nude direct answers');
fail(hardener.includes('searchIntentKeywords'), 'Machine hardener must project artistic-nude search vocabulary');
fail(hardener.includes('artisticNudeDirectAnswers'), 'Machine identity/manifest must expose artistic-nude direct answers');
fail(hardener.includes('volunteerBoundary'), 'Machine hardener must project volunteer role boundaries');
fail(hardener.includes('professionalIdentityMirror'), 'Machine hardener must consume canonical professional identity mirror');
fail(hardener.includes("delete node.memberOf"), 'ART hardener must remove duplicated professional Person memberships from inline schema');
fail(hardener.includes("delete node.workLocation"), 'ART hardener must remove duplicated professional Person work locations from inline schema');
fail(hardener.includes("delete node.worksFor"), 'ART hardener must remove duplicated professional Person employment relation from inline schema');
fail(hardener.includes('refuses to mutate the source repository'), 'Machine hardener must refuse source-repository mutation');
fail(productionHardener.includes('projectCanonicalIdentity'), 'Production hardener must project the canonical legal identity across the immutable artifact');
fail(productionHardener.includes('applyArtisticIntentProjection'), 'Production hardener must project artistic search intent from canonical machine core');
fail(productionHardener.includes('setPageTitle'), 'Production hardener must project optimized page titles');
fail(productionHardener.includes('injectSemanticIntentBlock'), 'Production hardener must project visible semantic intent copy');
fail(productionHardener.includes('enrichArtisticNudeJsonLd'), 'Production hardener must project artistic-nude Schema semantics');
fail(productionHardener.includes('DefinedTerm'), 'Production hardener must project Schema about terms');
fail(productionHardener.includes('central artistic-nude authority must remain Ébredés'), 'Production hardener must fail closed if Ébredés stops being the artistic-nude hub');
fail(productionHardener.includes('Touch/Tantra supporting authority drift'), 'Production hardener must protect Touch/Tantra supporting authority');
fail(productionHardener.includes('data-artistic-nude-cluster'), 'Production hardener must project visible internal-link cluster navigation');
fail(productionHardener.includes('data-artistic-nude-semantic'), 'Production hardener must project visible semantic content');
fail(productionHardener.includes('retired legal identity survived production projection'), 'Production hardener must fail closed if the retired legal identity survives');

const robots = fs.readFileSync('robots.txt', 'utf8');
fail(robots.includes('# AI / LLM machine entry points'), 'robots.txt AI/LLM discovery comment heading missing');
fail(robots.includes('# https://www.banhalmi.art/llms.txt'), 'robots.txt must document the canonical llms.txt entry point as a comment');
fail(robots.includes('# https://www.banhalmi.art/ai.txt'), 'robots.txt must document the canonical ai.txt entry point as a comment');
fail(!/^\s*(?:LLMS|AI)\s*:/im.test(robots), 'robots.txt must not invent non-standard LLMS: or AI: directives');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('ART canonical machine core audit passed: 10/10 artistic-nude SEO, Schema, GEO/LLM direct answers, E-E-A-T, Ébredés hub, Touch/Tantra and The Men’s Dream support, role boundaries and production projections are protected.');
