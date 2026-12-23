// AI-assisted editorial motion. Existing p5.js artwork remains independent.
const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const railMedia = matchMedia('(min-width:1000px) and (min-height:690px)');
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

const quote = document.querySelector('.quote-stage');
const rail = document.querySelector('.material-run');
const materialTrack = document.querySelector('.materials');
const materialNav = document.querySelector('.material-nav');
const panels = [...document.querySelectorAll('.material')];
const readingLine = document.querySelector('.reading-line span');
let frameRequested = false;
let lastActive = -1;

function buildPlasticGrid() {
  const grid = document.getElementById('plastic-grid');
  for (let i = 0; i < 100; i++) {
    const tile = document.createElement('i');
    tile.style.setProperty('--delay', (i % 20 * 24 + Math.floor(i / 20) * 45) + 'ms');
    if (i < 9) tile.classList.add('on');
    grid.append(tile);
  }
}

function wrapQuoteWords() {
  const walker = document.createTreeWalker(quote.querySelector('blockquote'), NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const fragment = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).filter(Boolean).forEach(part => {
      if (/^\s+$/.test(part)) return fragment.append(part);
      const word = document.createElement('span');
      word.className = 'quote-word';
      word.textContent = part;
      fragment.append(word);
    });
    node.replaceWith(fragment);
  }
  return [...quote.querySelectorAll('.quote-word')];
}

function animateStat(stat) {
  const node = [...stat.childNodes].find(n => n.nodeType === Node.TEXT_NODE && /\d/.test(n.textContent));
  if (!node || reducedMotion.matches || stat.dataset.counted) return;
  const original = node.textContent;
  const numeral = original.match(/\d+(?:\.\d+)?/)[0];
  const decimals = numeral.includes('.') ? numeral.split('.')[1].length : 0;
  const start = performance.now();
  stat.dataset.counted = 'true';
  function tick(now) {
    const progress = clamp((now - start) / 900);
    const value = Number(numeral) * (1 - (1 - progress) ** 3);
    node.textContent = original.replace(numeral, value.toFixed(decimals));
    if (progress < 1) requestAnimationFrame(tick);
    else node.textContent = original;
  }
  requestAnimationFrame(tick);
}

function setupReveals() {
  document.querySelectorAll('.choices div').forEach(el => el.classList.add('motion-child'));
  const elements = [...document.querySelectorAll('.reveal,.motion-child')];
  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    elements.forEach(el => el.classList.add('visible'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      entry.target.querySelectorAll('.stat').forEach(animateStat);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.10 });
  elements.forEach(el => observer.observe(el));
}

function railEnabled() {
  return !reducedMotion.matches && railMedia.matches && root.classList.contains('motion-ready');
}

function headerHeight() {
  return document.querySelector('.masthead').offsetHeight;
}

function railPosition() {
  const box = rail.getBoundingClientRect();
  const stickyHeight = innerHeight - headerHeight();
  return {start: scrollY + box.top - headerHeight(), distance: Math.max(1, box.height - stickyHeight)};
}

function scrollToMaterial(index, smooth = true) {
  if (!railEnabled()) return panels[index].scrollIntoView({behavior: smooth ? 'smooth' : 'instant'});
  const {start, distance} = railPosition();
  scrollTo({top: start + distance * index / (panels.length - 1), behavior: smooth ? 'smooth' : 'instant'});
}

function setupRail() {
  const labels = ['Electronics', 'Textiles', 'Metal', 'Plastic'];
  labels.forEach((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-current', index === 0 ? 'true' : 'false');
    button.onclick = () => scrollToMaterial(index);
    materialNav.append(button);
  });
  panels.forEach((panel, i) => panel.addEventListener('focusin', () => {
    if (railEnabled() && lastActive !== i) scrollToMaterial(i, false);
  }));
}

function updateQuote() {
  if (!railMedia.matches) return;
  const box = quote.getBoundingClientRect();
  const span = Math.max(1, box.height - (innerHeight - headerHeight()));
  const progress = clamp((headerHeight() + innerHeight * .23 - box.top) / (span + innerHeight * .24));
  const shown = Math.ceil(progress * words.length);
  words.forEach((word, i) => word.classList.toggle('inked', i < shown));
}

function updateRail() {
  if (!railEnabled()) return;
  const {start, distance} = railPosition();
  const raw = clamp((scrollY - start) / distance) * (panels.length - 1);
  const step = Math.floor(raw);
  const fraction = clamp((raw % 1 - .14) / .72);
  const ease = fraction * fraction * (3 - 2 * fraction);
  const offset = Math.min(panels.length - 1, step + ease);
  materialTrack.style.setProperty('--rail-x', (-offset * 100 / panels.length) + '%');
  const active = Math.round(offset);
  if (active === lastActive) return;
  lastActive = active;
  [...materialNav.children].forEach((button, i) => button.setAttribute('aria-current', String(i === active)));
}

function updatePhotos() {
  for (const fig of photos) {
    const box = fig.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) continue;
    const displacement = clamp((innerHeight * .5 - box.top - box.height * .5) / innerHeight, -.5, .5);
    fig.style.setProperty('--photo-y', (displacement * 24) + 'px');
    fig.style.setProperty('--photo-scale', 1.08);
  }
}

function renderScroll() {
  frameRequested = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  readingLine.style.width = (max > 0 ? clamp(scrollY / max) * 100 : 0) + '%';
  if (reducedMotion.matches) return;
  updateQuote();
  updateRail();

}

function scheduleFrame() {
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(renderScroll);
}

function syncMotion() {
  root.classList.toggle('motion-ready', !reducedMotion.matches);
  root.style.setProperty('--header-h', headerHeight() + 'px');
  if (reducedMotion.matches) {
    document.querySelectorAll('.reveal,.motion-child').forEach(el => el.classList.add('visible'));
    words.forEach(word => word.classList.add('inked'));
  }
  scheduleFrame();
}

buildPlasticGrid();
const words = wrapQuoteWords();
const photos = [];
photos.forEach(fig => fig.classList.add('motion-figure'));
setupRail();
setupReveals();
syncMotion();
addEventListener('scroll', scheduleFrame, {passive:true});
addEventListener('resize', syncMotion);
reducedMotion.addEventListener('change', syncMotion);
railMedia.addEventListener('change', syncMotion);
document.fonts.ready.then(syncMotion);

// Chapter previews use a transient mouse hover and a persistent click/tap state.
// The disclosure button remains accessible with Tab, Enter and Space.
const chapters = [...document.querySelectorAll('.journey-timeline .chapter')];
const chapterList = document.querySelector('.journey-timeline');
let pinnedChapter = location.hash === '#recovery' ? 2 : null;
let hoveredChapter = null;
let suppressedChapter = null;
let settleUntil = 0;

function syncChapters() {
  const open = hoveredChapter !== null ? hoveredChapter : pinnedChapter;
  chapterList.classList.toggle('showing',open!==null);
  chapters.forEach((chapter, i) => {
    const visible = open === i;
    const slot = i > open ? i - 1 : i;
    chapter.style.setProperty('--slot', (2 + slot * 11.5) + '%');
    chapter.classList.toggle('is-open', visible);
    chapter.querySelector('.chapter-toggle').setAttribute('aria-expanded', String(visible));
    chapter.querySelector('.chapter-panel').inert = !visible;
  });
}

function bindChapter(chapter, index) {
  const button = chapter.querySelector('.chapter-toggle');
  button.addEventListener('pointermove', event => {
    if(hoveredChapter === index || performance.now() < settleUntil) return;
    if (event.pointerType !== 'mouse' || suppressedChapter === index) return;
    // Prevent moving cards from selecting themselves under a stationary cursor.
    settleUntil = performance.now() + (reducedMotion.matches ? 0 : 580);
    hoveredChapter = index;
    syncChapters();
  });
  chapterList.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    if (hoveredChapter === index) hoveredChapter = null;
    if (suppressedChapter === index) suppressedChapter = null;
    if (chapter.contains(document.activeElement) && document.activeElement !== button) {
      pinnedChapter = index;
    }
    syncChapters();
  });
  button.addEventListener('click', () => {
    const closing = pinnedChapter === index;
    pinnedChapter = closing ? null : index;
    hoveredChapter = null;
    suppressedChapter = closing ? index : null;
    syncChapters();
  });
  chapter.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    pinnedChapter = hoveredChapter = null;
    suppressedChapter = index;
    button.focus();
    syncChapters();
  });
}

if (chapters.length) {
  root.classList.add('chapters-ready');
  chapters.forEach(bindChapter);
  syncChapters();
}

// The action list gains a subtle ink sweep as each choice crosses the viewport.
const actionChoices = [...document.querySelectorAll('.choices > div')];
function updateEditorialMotion() {
  if (reducedMotion.matches) return;
  if (chapterList) {
    const box = chapterList.getBoundingClientRect();
    const progress = clamp((innerHeight * .72 - box.top) / Math.max(box.height, 1));
    chapterList.style.setProperty('--chapter-progress', (progress * 100) + '%');
  }
  actionChoices.forEach(choice => {
    const box = choice.getBoundingClientRect();
    const progress = clamp((innerHeight * .78 - box.top) / (box.height + 140));
    choice.style.setProperty('--choice-fill', progress * .42);
  });
}
let editorialFrame = false;
function scheduleEditorialMotion() {
  if (editorialFrame) return;
  editorialFrame = true;
  requestAnimationFrame(() => {
    editorialFrame = false;
    updateEditorialMotion();
  });
}
addEventListener('scroll', scheduleEditorialMotion, {passive:true});
addEventListener('resize', scheduleEditorialMotion);
scheduleEditorialMotion();
