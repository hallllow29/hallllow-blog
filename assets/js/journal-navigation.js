import { mountLandscape } from './landscape.js';
import { mountRegister, mountResearch } from './section-filters.js';
import { mountReader } from './reader.js';

const theme = document.getElementById('theme-toggle');
function describeTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  theme.title = 'Switch to ' + next + ' mode';
  theme.setAttribute('aria-label', theme.title);
}
describeTheme();
theme.addEventListener('click', () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('pref-theme', root.dataset.theme); } catch {}
  describeTheme();
});

const topLink = document.getElementById('top-link');
function updateTopLink() { topLink?.classList.toggle('hidden', window.scrollY < innerHeight); }
window.addEventListener('scroll', updateTopLink, {passive: true});

function mountContent(signal) {
  mountLandscape(signal);
  mountReader(signal);
  mountRegister();
  mountResearch();
  const post = document.querySelector('.reader-sheet');
  if (post) {
    const bar = document.createElement('div');
    bar.className = 'hw-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.querySelector('.reader-index').append(bar);
    function progress() {
      const length = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      bar.style.transform = 'scaleX(' + Math.min(1, scrollY / length) + ')';
    }
    window.addEventListener('scroll', progress, {signal, passive: true});
    window.addEventListener('resize', progress, {signal});
    progress();
    if (post.closest('[data-copy-code="true"]')) {
      for (const code of post.querySelectorAll('pre > code')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'copy-code';
        button.textContent = 'Copy';
        button.addEventListener('click', async () => {
          try {
            if (navigator.clipboard) await navigator.clipboard.writeText(code.textContent);
            else {
              const range = document.createRange();
              range.selectNodeContents(code);
              const selection = getSelection();
              selection.removeAllRanges();
              selection.addRange(range);
              if (!document.execCommand('copy')) throw new Error();
              selection.removeAllRanges();
            }
            button.textContent = 'Copied';
          } catch { button.textContent = 'Select to copy'; }
          setTimeout(() => { button.textContent = 'Copy'; }, 1800);
        });
        (code.closest('.highlight') || code.parentElement).append(button);
      }
    }
  }
  updateTopLink();
  mountFlourishes(signal);
}

// Small moving details: ledger count-up, candlelight on the leaf, plate parallax.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function mountFlourishes(signal) {
  if (calm.matches) return;
  for (const figure of document.querySelectorAll('.ledger-item dd')) {
    if (!/^\d+$/.test(figure.textContent.trim())) continue;
    const total = parseInt(figure.textContent, 10);
    if (total < 2) continue;
    const began = performance.now();
    figure.textContent = '0';
    (function tick(now) {
      if (signal.aborted) return;
      const t = Math.min(1, (now - began) / 1100);
      figure.textContent = Math.round(total * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    })(began);
  }
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const leaf = document.querySelector('.book-paper');
  let queued = 0, x = 0, y = 0;
  window.addEventListener('pointermove', event => {
    x = event.clientX; y = event.clientY;
    if (queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      if (leaf) {
        const box = leaf.getBoundingClientRect();
        leaf.style.setProperty('--mx', (x - box.left) + 'px');
        leaf.style.setProperty('--my', (y - box.top) + 'px');
      }
    });
  }, {signal, passive: true});
}

const lightbox = document.createElement('dialog');
lightbox.className = 'journal-lightbox';
lightbox.setAttribute('aria-label', 'Expanded image');
const close = document.createElement('button');
close.type = 'button';
close.textContent = 'Close';
const enlarged = document.createElement('img');
lightbox.append(close, enlarged);
document.body.append(lightbox);
lightbox.addEventListener('click', () => lightbox.close());
document.addEventListener('click', event => {
  const image = event.target.closest('.post-content img');
  if (!image || image.closest('a')) return;
  enlarged.src = image.currentSrc || image.src;
  enlarged.alt = image.alt;
  lightbox.showModal();
});

// Keep the header (and its playing audio element) in the document on journal visits.
let pageEvents = new AbortController();
let pending;
let rendered = location.pathname + location.search;
let entryKey = history.state?.journalEntry || 1;
let nextKey = entryKey;
const scrollPositions = new Map();
history.replaceState({...history.state, journalEntry: entryKey}, '');
history.scrollRestoration = 'manual';
mountContent(pageEvents.signal);

function placeReader(url, position) {
  if (position !== undefined) { window.scrollTo(0, position); return; }
  let target;
  try { target = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch {}
  if (target) target.scrollIntoView();
  else window.scrollTo(0, 0);
}

const metaSelector = 'meta[name="description"],meta[property^="og:"],meta[name^="twitter:"],link[rel="canonical"],link[rel="alternate"],script[type="application/ld+json"]';
async function visit(destination, restoring = false) {
  const url = new URL(destination, location.href);
  if (url.origin !== location.origin) { location.assign(url.href); return; }
  pending?.abort();
  const request = new AbortController();
  pending = request;
  const path = url.pathname + url.search;
  const targetKey = restoring ? history.state?.journalEntry : undefined;
  if (path === rendered && restoring) {
    entryKey = targetKey;
    placeReader(url, scrollPositions.get(targetKey));
    return;
  }
  try {
    const response = await fetch(url.href, {signal: request.signal, headers: {Accept: 'text/html'}});
    if (response.status !== 404 && !response.ok) throw new Error('Page unavailable');
    if (!response.headers.get('Content-Type')?.includes('text/html')) throw new Error('Not a page');
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const main = page.getElementById('journal-main');
    const nav = page.querySelector('.journal-nav');
    if (!main || !nav) throw new Error('Use full navigation');
    if (request.signal.aborted) return;

    const turnPage = () => {
      if (request.signal.aborted) return;
      scrollPositions.set(entryKey, scrollY);
      pageEvents.abort();
      pageEvents = new AbortController();
      if (lightbox.open) lightbox.close();
      if (!restoring) {
        entryKey = ++nextKey;
        history.pushState({journalEntry: entryKey}, '', url);
      } else { entryKey = targetKey; }
      rendered = path;
      document.title = page.title;
      document.body.className = page.body.className;
      document.head.querySelectorAll(metaSelector).forEach(node => node.remove());
      page.head.querySelectorAll(metaSelector).forEach(node => document.head.append(node));
      main.querySelectorAll('script').forEach(script => script.remove());
      const current = document.importNode(main, true);
      document.getElementById('journal-main').replaceWith(current);
      document.querySelector('.journal-nav').replaceWith(nav);
      mountContent(pageEvents.signal);
      current.focus({preventScroll: true});
      placeReader(url, restoring ? scrollPositions.get(entryKey) : undefined);

      // PaperMod builds the Fuse bundle only for the search page.
      const searchScript = page.head.querySelector('script[src*="/js/search."]');
      if (searchScript && !document.querySelector('script[src="' + searchScript.getAttribute('src') + '"]')) {
        const script = document.createElement('script');
        script.src = searchScript.src;
        script.integrity = searchScript.integrity;
        script.crossOrigin = 'anonymous';
        script.onerror = () => { if (location.pathname === url.pathname) location.reload(); };
        document.head.append(script);
      }
      document.dispatchEvent(new Event('journal:page'));
    };
    if (document.startViewTransition && !calm.matches) document.startViewTransition(turnPage);
    else turnPage();
  } catch (error) {
    if (request.signal.aborted) return;
    if (restoring) location.replace(url.href);
    else location.assign(url.href);
  }
}
window.visitJournal = visit;

document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin) return;
  if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
  if (!url.pathname.endsWith('/') && !url.pathname.endsWith('.html')) return;
  event.preventDefault();
  visit(url);
});
window.addEventListener('popstate', () => visit(location.href, true));
