import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('public/assets/mint-site-nav.v1.js', 'utf8');
assert.ok(!source.includes('innerHTML'), 'navigation renderer must build trusted DOM without innerHTML');
assert.ok(source.includes("'mint-site-nav:ready'"), 'navigation contract must dispatch its ready event');
assert.ok(source.includes("'mint-site-nav:rendered'"), 'navigation contract must dispatch its rendered event');
assert.ok(source.includes("'data-page-anchor'"), 'navigation contract must mark consumer page anchors');
assert.ok(source.includes("'data-microsite-current'"), 'navigation contract must mark the current microsite');
assert.ok(source.includes("'data-nav-depth'"), 'navigation contract must publish style-neutral nesting depth');

const staticPages = [
  'public/index.html',
  'public/agent-reports/index.html',
  'public/corpus-map/index.html',
  'public/cv/index.html',
  'public/data-dash/index.html',
  'public/guide/index.html',
  'public/newsletter/index.html',
  'public/governing-with-agents/index.html',
  'public/ai-culture/index.html'
];
for (const page of staticPages) {
  const html = fs.readFileSync(page, 'utf8');
  assert.equal((html.match(/data-mint-site-nav/g) || []).length, 1, `${page} must expose one shared-navigation mount`);
  assert.equal((html.match(/\/assets\/mint-site-nav\.v1\.js/g) || []).length, 1, `${page} must load the versioned navigation once`);
  assert.equal((html.match(/\/assets\/mint-site-nav\.v1\.js\?v=\d{8}\.\d+/g) || []).length, 1, `${page} must cache-bust the shared navigation`);
  assert.equal((html.match(/\/assets\/mint-banner\.css/g) || []).length, 1, `${page} must load the shared banner stylesheet once`);
  assert.equal((html.match(/\/assets\/mint-banner\.js/g) || []).length, 1, `${page} must load the shared banner once`);
  assert.equal((html.match(/<div class="top-banner" aria-label="MINT Lab masthead"><\/div>/g) || []).length, 1, `${page} must use an empty shared-banner mount`);
}

const presentationPages = [
  'public/nc/index.html',
  'public/FDC.html',
  'public/agi-reckoning-sais/index.html'
];
for (const page of presentationPages) {
  const html = fs.readFileSync(page, 'utf8');
  assert.equal((html.match(/\/assets\/mint-site-nav\.v1\.js/g) || []).length, 1, `${page} must load the versioned navigation once`);
  assert.equal((html.match(/\/assets\/mint-site-nav\.v1\.js\?v=\d{8}\.\d+/g) || []).length, 1, `${page} must cache-bust the shared navigation`);
  assert.equal((html.match(/\/assets\/mint-banner\.css/g) || []).length, 1, `${page} must load the shared banner stylesheet once`);
  assert.equal((html.match(/\/assets\/mint-banner\.js/g) || []).length, 1, `${page} must load the shared banner once`);
  assert.equal((html.match(/\/assets\/presentation-shell\.css/g) || []).length, 1, `${page} must load the shared presentation shell stylesheet once`);
  assert.equal((html.match(/\/assets\/presentation-shell\.js/g) || []).length, 1, `${page} must load the shared presentation shell once`);
  assert.equal((html.match(/id="siteChrome"/g) || []).length, 1, `${page} must expose the site-chrome mount`);
  assert.equal((html.match(/id="presentationModeToggle"/g) || []).length, 1, `${page} must expose the expand and restore control`);
  assert.equal((html.match(/id="presentationFrame"/g) || []).length, 1, `${page} must frame its isolated deck`);
}
const fallbackPages = [
  'public/404.html',
  'public/agent-reports/index.html',
  'public/corpus-map/index.html',
  'public/cv/index.html',
  'public/data-dash/index.html',
  'public/guide/index.html',
  'public/index.html',
  'public/newsletter/index.html'
];
for (const page of fallbackPages) {
  const html = fs.readFileSync(page, 'utf8');
  assert.equal((html.match(/\/assets\/mint-site-nav\.v1\.js\?v=\d{8}\.\d+/g) || []).length, 1, `${page} must cache-bust the shared navigation`);
  const sidebar = html.match(/<div class="nav-pages" id="siteNav"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  assert.ok(sidebar, page + ' must contain the fallback navigation');
  assert.equal(sidebar.split('href="https://book.mintresearch.org/"').length - 1, 1, page + ' must link the book once in fallback navigation');
  assert.ok(!html.includes('href="/navigating/"'), `${page} fallback must not list the retired Navigating deck`);
  assert.equal((sidebar.match(/href="\/agi-reckoning-sais\/"/g) || []).length, 1, `${page} fallback must list the SAIS talk once`);
  for (const label of ['Talks', 'Papers', 'Resources']) {
    assert.equal((html.match(new RegExp(`<summary class="nav-link nav-page nav-group"><span class="nav-mark">[▸▾]<\\/span> ${label}<\\/summary>`, 'g')) || []).length, 1, `${page} fallback must expose one ${label} disclosure`);
  }
  const resourceFallback = html.match(/<details class="nav-fallback-group"[^>]*>\s*<summary[^>]*><span[^>]*>[^<]*<\/span> Resources<\/summary>[\s\S]*?<\/details>/)?.[0];
  assert.ok(resourceFallback?.includes('https://bibliography.mintresearch.org/'), `${page} fallback must put Bibliography under Resources`);
  assert.ok(!resourceFallback.includes('https://fellowship.mintresearch.org/'), `${page} fallback must not link to the retired Fellowship site`);
  assert.doesNotMatch(html, /AGI Governance Fellowship<\/summary>/, `${page} must not retain a Fellowship group`);
  for (const route of ['/should-we-build-agi/', '/agi-institutions/', '/societal-adaptation/']) {
    assert.doesNotMatch(html, new RegExp(`<a class="nav-link nav-section" href="${route}"`), `${page} fallback navigation must omit ${route}`);
  }
  assert.ok(!html.includes('Can Machines Reason Morally?'), `${page} fallback must not retain the retired talk`);
}
const aiCultureFallbackPages = [
  'public/agent-reports/index.html',
  'public/ai-culture/index.html',
  'public/corpus-map/index.html',
  'public/cv/index.html',
  'public/data-dash/index.html',
  'public/governing-with-agents/index.html',
  'public/guide/index.html',
  'public/index.html',
  'public/newsletter/index.html'
];
for (const page of aiCultureFallbackPages) {
  const html = fs.readFileSync(page, 'utf8');
  assert.equal((html.match(/AI \(etc\) in Culture/g) || []).length, 1, `${page} fallback must use the current AI culture menu label once`);
}
const presentationShell = fs.readFileSync('public/assets/presentation-shell.js', 'utf8');
assert.ok(presentationShell.includes('data-mint-site-nav'), 'presentation shell must expose the shared-navigation mount');
assert.ok(presentationShell.includes('<div class="top-banner" aria-label="MINT Lab masthead"></div>'), 'presentation shell must use an empty shared-banner mount');
assert.ok(!presentationShell.includes('var pages = ['), 'presentation shell must not duplicate navigation data');
assert.ok(!presentationShell.includes('mintyImages'), 'presentation shell must not duplicate banner image data');

class FakeClassList {
  constructor(element) { this.element = element; }
  add(...names) {
    const classes = new Set(this.element.className.split(/\s+/).filter(Boolean));
    names.forEach((name) => classes.add(name));
    this.element.className = [...classes].join(' ');
  }
  remove(...names) {
    this.element.className = this.element.className.split(/\s+/).filter((name) => name && !names.includes(name)).join(' ');
  }
}

class FakeNode {
  constructor(nodeType) {
    this.nodeType = nodeType;
    this.children = [];
    this.parentNode = null;
  }
  appendChild(child) {
    if (child.nodeType === 11) {
      [...child.children].forEach((nested) => this.appendChild(nested));
      child.children = [];
      return child;
    }
    if (child.parentNode) child.parentNode.removeChild(child);
    this.children.push(child);
    child.parentNode = this;
    return child;
  }
  removeChild(child) {
    this.children.splice(this.children.indexOf(child), 1);
    child.parentNode = null;
    return child;
  }
  get firstChild() { return this.children[0] || null; }
}

class FakeElement extends FakeNode {
  constructor(tagName) {
    super(1);
    this.tagName = tagName.toUpperCase();
    this.className = '';
    this.attributes = new Map();
    this.classList = new FakeClassList(this);
    this.events = [];
    this.hidden = false;
    this.href = '';
    this.id = '';
    this.listeners = new Map();
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'id') this.id = String(value);
  }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  dispatchEvent(event) {
    this.events.push(event);
    event.target = this;
    return true;
  }
  addEventListener(name, handler) {
    const handlers = this.listeners.get(name) || [];
    handlers.push(handler);
    this.listeners.set(name, handlers);
  }
  click() {
    const event = { target: this, button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    (this.listeners.get('click') || []).forEach((handler) => handler(event));
    return event;
  }
}

class FakeText extends FakeNode {
  constructor(text) { super(3); this.textContent = text; }
}

class FakeFragment extends FakeNode {
  constructor() { super(11); }
}

class FakeCustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.bubbles = Boolean(options.bubbles);
    this.detail = options.detail;
  }
}

const document = {
  currentScript: { src: 'https://mintresearch.org/assets/mint-site-nav.v1.js' },
  readyState: 'loading',
  createElement: (tagName) => new FakeElement(tagName),
  createTextNode: (text) => new FakeText(text),
  createDocumentFragment: () => new FakeFragment(),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {}
};
const windowEvents = [];
const window = {
  location: { href: 'https://blindrefusal.mintresearch.org/' },
  dispatchEvent: (event) => { windowEvents.push(event); return true; }
};

vm.runInNewContext(source, { window, document, URL, CustomEvent: FakeCustomEvent });
const api = window.MintSiteNav;
assert.ok(api, 'navigation contract must expose window.MintSiteNav');
assert.match(api.version, /^1\./, 'v1 asset must expose a v1 semantic version');
assert.ok(Object.isFrozen(api.items), 'canonical navigation must be immutable');
assert.ok(windowEvents.some((event) => event.type === 'mint-site-nav:ready'), 'ready event was not dispatched');

const flatten = (items) => items.flatMap((item) => [
  item,
  ...flatten(item.children || []),
  ...flatten(item.sections || [])
]);
const canonical = flatten(api.items);
const ids = canonical.map((item) => item.id).filter(Boolean);
assert.equal(new Set(ids).size, ids.length, 'canonical navigation ids must be unique');
assert.ok(!canonical.some((item) => item.id === 'agent-reports'), 'Agent Reports must not occupy primary navigation');
const groups = api.items.filter((item) => item.type === 'group');
assert.deepEqual(Array.from(groups, (item) => item.id), ['talks', 'papers', 'resources'], 'primary navigation must expose the three content groups in order');
assert.deepEqual(Array.from(groups, (item) => item.label), ['Talks', 'Papers', 'Resources'], 'content group labels must remain stable');
assert.deepEqual(Array.from(groups.find((item) => item.id === 'talks').children, (item) => item.id), ['normative-competence', 'agi-policy-student', 'agi-reckoning-sais'], 'Talks must contain only the three maintained presentations');
assert.deepEqual(Array.from(groups.find((item) => item.id === 'papers').children, (item) => item.id), ['blind-refusal', 'incoherent-values'], 'Papers must contain the two paper microsites');
assert.deepEqual(Array.from(groups.find((item) => item.id === 'resources').children, (item) => item.id), ['governing-with-agents', 'ai-culture', 'agi-governance-bibliography'], 'Resources must contain the collections and bibliography links');
assert.ok(!groups.some((item) => item.id === 'fellowship'), 'Fellowship must not remain a separate top-level group');
assert.ok(!canonical.some((item) => item.id === 'agif-overview' || String(item.href || '').includes('fellowship.mintresearch.org')), 'the Fellowship decks moved off the website (18 November 2026); no navigation entry may link to them');
assert.ok(!canonical.some((item) => ['agif-day-1', 'agif-day-2', 'agif-day-3'].includes(item.id)), 'no Fellowship teaching-day leaf may appear in primary navigation');
assert.ok(!canonical.some((item) => item.id === 'microsites'), 'the crowded Microsites group must be retired');
assert.ok(!canonical.some((item) => item.id === 'moral-reasoning' || item.href === '/lab-overview/'), 'the retired moral-reasoning talk must not remain in navigation');
assert.ok(canonical.some((item) => item.id === 'governing-with-agents' && item.href === '/governing-with-agents/'), 'Governing with Agents must be listed under Resources');
assert.ok(canonical.some((item) => item.id === 'ai-culture' && item.href === '/ai-culture/' && item.label === 'AI (etc) in Culture'), 'AI (etc) in Culture must be listed under Resources');
assert.ok(!canonical.some((item) => item.href === '/navigating/'), 'the retired pre-SAIS Navigating deck must not be listed');
assert.ok(canonical.some((item) => item.id === 'agi-reckoning-sais' && item.href === '/agi-reckoning-sais/'), 'the SAIS talk must be listed under Talks');
assert.ok(canonical.some((item) => item.id === 'about-papers' && item.label === 'Papers'), 'homepage section must use Papers');
assert.ok(!canonical.some((item) => item.href === '/reports/ai-in-war/'), 'primary navigation must not enumerate report leaves');
assert.ok(!canonical.some((item) => /2026-\d\d-\d\d-weekly/.test(item.href || '')), 'primary navigation must not enumerate newsletter issues');

const walk = (node) => [node, ...node.children.flatMap(walk)];
const byAttribute = (root, name, value) => walk(root).filter((node) =>
  node.nodeType === 1 && node.getAttribute(name) !== null &&
  (value === undefined || node.getAttribute(name) === value)
);

const blindRefusalMount = new FakeElement('div');
api.render({
  target: blindRefusalMount,
  currentUrl: 'https://blindrefusal.mintresearch.org/#paper',
  currentId: 'blind-refusal',
  local: {
    parentId: 'blind-refusal',
    sections: [
      { id: 'paper', href: '#paper', label: 'Paper' },
      {
        id: 'appendix',
        href: '#appendix',
        label: 'Appendix',
        children: [{ id: 'appendix-a', href: '#appendix-a', label: 'Appendix A' }]
      }
    ]
  }
});
assert.equal(blindRefusalMount.getAttribute('data-mint-site-nav-rendered'), '1');
assert.ok(blindRefusalMount.events.some((event) => event.type === 'mint-site-nav:rendered'), 'rendered event was not dispatched');
assert.equal(byAttribute(blindRefusalMount, 'data-microsite-current').length, 1, 'current microsite hook must be unique');
assert.equal(byAttribute(blindRefusalMount, 'data-page-anchor').length, 3, 'all local anchors need the stable hook');
assert.equal(byAttribute(blindRefusalMount, 'data-nav-depth', '3').length, 1, 'nested paper sections need a style-neutral depth hook');
assert.equal(byAttribute(blindRefusalMount, 'aria-current', 'page').length, 1, 'current page needs accessible state');
const aboutLink = byAttribute(blindRefusalMount, 'data-nav-id', 'about')[0];
assert.equal(aboutLink.href, 'https://mintresearch.org/', 'main-site links must resolve against the contract origin');
const blindRefusalOrder = walk(blindRefusalMount);
const currentMicrosite = byAttribute(blindRefusalMount, 'data-nav-id', 'blind-refusal')[0];
const firstLocalAnchor = byAttribute(blindRefusalMount, 'data-page-anchor')[0];
const siblingPaper = byAttribute(blindRefusalMount, 'data-nav-id', 'incoherent-values')[0];
assert.ok(currentMicrosite, 'Blind Refusal must retain its current paper row');
assert.ok(firstLocalAnchor, 'the active paper must retain its local page outline');
assert.ok(siblingPaper, 'Blind Refusal must retain its sibling paper');
assert.ok(
  blindRefusalOrder.indexOf(currentMicrosite) < blindRefusalOrder.indexOf(firstLocalAnchor) &&
    blindRefusalOrder.indexOf(firstLocalAnchor) < blindRefusalOrder.indexOf(siblingPaper),
  'the active paper outline must sit between its paper row and sibling paper'
);

const regularMount = new FakeElement('div');
api.render({
  target: regularMount,
  currentUrl: 'https://mintresearch.org/'
});
const bookLink = byAttribute(regularMount, 'data-nav-id', 'algorithmic-city-book');
assert.equal(bookLink.length, 1, 'The Algorithmic City must appear once on the main menu');
assert.equal(bookLink[0].href, 'https://book.mintresearch.org/');
assert.ok(bookLink[0].className.includes('nav-page'), 'book link must be visible outside collapsed sections');
for (const groupId of ['talks', 'papers', 'resources']) {
  const groupButton = byAttribute(regularMount, 'data-nav-id', groupId)[0];
  assert.ok(groupButton, `${groupId} must render an accessible disclosure button`);
  assert.equal(groupButton.getAttribute('aria-expanded'), 'false', `${groupId} must be collapsed away from its children`);
  const groupPanel = walk(regularMount).find((node) => node.id === groupButton.getAttribute('aria-controls'));
  assert.equal(groupPanel.hidden, true, `${groupId} children must be hidden while collapsed`);
  groupButton.click();
  assert.equal(groupButton.getAttribute('aria-expanded'), 'true', `${groupId} control must expand on click`);
  assert.equal(groupPanel.hidden, false, `${groupId} children must be visible after expansion`);
}

const groupState = (mount, id) => byAttribute(mount, 'data-nav-id', id)[0].getAttribute('aria-expanded');
assert.equal(groupState(regularMount, 'resources'), 'true', 'the last opened group must stay open');
assert.equal(groupState(regularMount, 'talks'), 'false', 'opening a group must close the other open groups');
assert.equal(groupState(regularMount, 'papers'), 'false', 'opening a group must close the other open groups');
byAttribute(regularMount, 'data-nav-id', 'resources')[0].click();
assert.equal(groupState(regularMount, 'resources'), 'false', 'clicking an open group must close it');

const guideMount = new FakeElement('div');
api.render({ target: guideMount, currentUrl: 'https://mintresearch.org/guide/' });
const guideLink = byAttribute(guideMount, 'data-nav-id', 'guide')[0];
const guidePanel = walk(guideMount).find((node) => node.id === guideLink.getAttribute('aria-controls'));
assert.equal(guideLink.getAttribute('aria-expanded'), 'true', 'the current page starts expanded');
assert.equal(guideLink.click().defaultPrevented, true, 'clicking the current page link must toggle rather than reload');
assert.equal(guideLink.getAttribute('aria-expanded'), 'false', 'clicking the current page link must collapse it');
assert.equal(guidePanel.hidden, true, 'collapsed current-page sections must be hidden');
guideLink.click();
assert.equal(guideLink.getAttribute('aria-expanded'), 'true', 'clicking the current page link again must reopen it');
byAttribute(guideMount, 'data-nav-id', 'resources')[0].click();
assert.equal(guideLink.getAttribute('aria-expanded'), 'false', 'opening a group must close the current page sections');
assert.equal(byAttribute(guideMount, 'data-nav-id', 'cv')[0].click().defaultPrevented, false, 'links to other pages must navigate');

for (const activeCase of [
  { groupId: 'talks', itemId: 'normative-competence', currentUrl: 'https://mintresearch.org/nc/' },
  { groupId: 'papers', itemId: 'blind-refusal', currentUrl: 'https://blindrefusal.mintresearch.org/' },
  { groupId: 'resources', itemId: 'governing-with-agents', currentUrl: 'https://mintresearch.org/governing-with-agents/' },
  { groupId: 'resources', itemId: 'agi-governance-bibliography', currentUrl: 'https://bibliography.mintresearch.org/' }
]) {
  const activeMount = new FakeElement('div');
  api.render({ target: activeMount, currentUrl: activeCase.currentUrl });
  assert.equal(byAttribute(activeMount, 'data-nav-id', activeCase.groupId)[0].getAttribute('aria-expanded'), 'true', `${activeCase.groupId} must expand automatically on an active child`);
  assert.equal(byAttribute(activeMount, 'data-nav-id', activeCase.itemId)[0].getAttribute('aria-current'), 'page', `${activeCase.itemId} must carry accessible current state`);
}

const templateMount = new FakeElement('div');
api.render({
  target: templateMount,
  currentUrl: 'https://example-paper.test/',
  local: {
    parentId: 'papers',
    currentId: 'example-paper',
    label: 'Example Paper',
    href: '#top',
    sections: [{ id: 'abstract', href: '#abstract', label: 'Abstract' }]
  }
});
const injected = byAttribute(templateMount, 'data-nav-id', 'example-paper');
assert.equal(injected.length, 1, 'an unregistered template paper must be injected once');
assert.equal(injected[0].href, '#top', 'an injected paper link must stay on the consumer page');
assert.equal(injected[0].getAttribute('data-microsite-current'), '', 'injected paper must be marked current');
const templateLocalAnchor = byAttribute(templateMount, 'data-page-anchor')[0];
const templateSibling = byAttribute(templateMount, 'data-nav-id', 'blind-refusal')[0];
assert.ok(templateLocalAnchor, 'an injected paper must retain its local outline');
assert.ok(templateSibling, 'an injected paper must retain canonical sibling papers');
const templateOrder = walk(templateMount);
assert.ok(
  templateOrder.indexOf(injected[0]) < templateOrder.indexOf(templateLocalAnchor) &&
    templateOrder.indexOf(templateLocalAnchor) < templateOrder.indexOf(templateSibling),
  'an injected paper outline must sit between its paper row and canonical sibling papers'
);

const dedupeMount = new FakeElement('div');
api.render({
  target: dedupeMount,
  currentUrl: 'https://blindrefusal.mintresearch.org/',
  local: {
    parentId: 'papers',
    currentId: 'blind-refusal',
    label: 'Blind Refusal',
    href: '#top',
    sections: [{ id: 'paper', href: '#paper', label: 'Paper' }]
  }
});
assert.equal(byAttribute(dedupeMount, 'data-nav-id', 'blind-refusal').length, 1, 'a now-canonical paper must not be duplicated');

console.log('MINT site navigation contract passed: three content groups, safe cross-origin links, accessible disclosure and current states, local anchors, injected papers, and deduplication.');
