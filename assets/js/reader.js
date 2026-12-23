export function mountReader(signal) {
  const layout = document.querySelector('.reader-layout');
  if (!layout) return;
  const size = layout.querySelector('.reader-size');
  function setSize(large) {
    layout.classList.toggle('large-type', large);
    size.setAttribute('aria-pressed', String(large));
  }
  try { setSize(localStorage.getItem('journal-large-type') === 'true'); } catch {}
  size.hidden = false;
  size.addEventListener('click', () => {
    const large = size.getAttribute('aria-pressed') !== 'true';
    setSize(large);
    try { localStorage.setItem('journal-large-type', String(large)); } catch {}
  });
  const contents = layout.querySelector('.reader-contents');
  if (!contents) return;
  contents.addEventListener('keydown', event => {
    if (event.key === 'Escape') { contents.open = false; contents.querySelector('summary').focus(); }
  });
  document.addEventListener('click', event => {
    if (contents.open && !contents.contains(event.target)) contents.open = false;
  }, {signal});
  const links = [...contents.querySelectorAll('a[href^="#"]')];
  const sections = links.map(link => ({
    link,
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
  })).filter(item => item.heading);
  let frame = 0;
  let previous;
  function highlight() {
    frame = 0;
    const line = innerHeight * 0.3;
    let active;
    for (const section of sections) {
      if (section.heading.getBoundingClientRect().top > line) break;
      active = section.link;
    }
    if (previous === active) return;
    if (previous) previous.removeAttribute('aria-current');
    if (active) active.setAttribute('aria-current', 'location');
    previous = active;
    layout.dispatchEvent(new Event('journal:chapter'));
  }
  function queueHighlight() {
    if (!frame) frame = requestAnimationFrame(highlight);
  }
  window.addEventListener('scroll', queueHighlight, {passive: true, signal});
  window.addEventListener('resize', queueHighlight, {signal});
  window.addEventListener('pageshow', queueHighlight, {signal});
  contents.addEventListener('click', event => {
    if (event.target.closest('a')) contents.open = false;
  });
  highlight();
}
