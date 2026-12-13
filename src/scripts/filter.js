// Client-side filtering for cookbook pages and the search page.
// Cards carry data-search / data-kind / data-tags; nothing is fetched.
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function initFilter() {
  const root = document.querySelector('[data-filter-root]');
  const list = document.querySelector('[data-filter-list]');
  if (!root || !list) return;
  const input = document.querySelector('[data-filter-text]');
  const countEl = document.querySelector('[data-filter-count]');
  const emptyEl = document.querySelector('[data-filter-empty]');
  const az = document.querySelector('.az');
  const chips = [...document.querySelectorAll('[data-filter-chip]')];
  const cards = [...list.children].map((el) => ({ el, text: fold(el.dataset.search || ''), kind: el.dataset.kind, tags: (el.dataset.tags || '').split(' ') }));
  let chip = '';

  if (input?.hasAttribute('data-filter-url')) {
    const q = new URLSearchParams(location.search).get('q');
    if (q) input.value = q;
  }

  function apply() {
    const words = fold(input?.value || '').split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const c of cards) {
      const [type, val] = chip.split(':');
      const okChip = !chip || (type === 'kind' ? c.kind === val : c.tags.includes(val));
      const ok = okChip && words.every((w) => c.text.includes(w));
      c.el.hidden = !ok;
      if (ok) shown++;
    }
    if (emptyEl) emptyEl.hidden = shown > 0;
    // The letters jump to the full list; while a filter is on they would point at hidden cards.
    if (az) az.hidden = Boolean(words.length || chip);
    if (countEl) {
      const tpl = root.dataset.countTemplate;
      countEl.textContent = words.length || chip ? (tpl ? tpl.replace('{n}', shown).replace('{total}', cards.length) : `${shown} / ${cards.length}`) : '';
    }
    if (input?.hasAttribute('data-filter-url')) {
      const u = new URL(location.href);
      if (input.value) u.searchParams.set('q', input.value); else u.searchParams.delete('q');
      history.replaceState(null, '', u);
    }
  }
  input?.addEventListener('input', apply);
  // On short screens the book cover fills the first view: lift the filter to the top so results show under it.
  input?.addEventListener('focus', () => {
    const top = root.getBoundingClientRect().top;
    if (window.innerHeight < 900 && top > window.innerHeight * 0.3) {
      const header = document.querySelector('.site-header')?.offsetHeight ?? 0;
      window.scrollTo({ top: window.scrollY + top - header, behavior: 'smooth' });
    }
  });
  // A chip is also a link target: /sk/mama/#tag:kolace opens the book with that chip on.
  function setChip(value, push) {
    chip = chips.some((o) => o.dataset.filterChip === value) ? value : '';
    for (const o of chips) o.classList.toggle('is-active', o.dataset.filterChip === chip);
    if (push) history.replaceState(null, '', chip ? `#${chip}` : location.pathname + location.search);
    syncTags();
    apply();
  }
  for (const b of chips) {
    b.addEventListener('click', () => setChip(b.dataset.filterChip === chip ? '' : b.dataset.filterChip, true));
  }
  // Tags live behind one chip; it opens a wrapped list. A tag chosen by link opens it too.
  const tagToggle = document.querySelector('[data-tags-toggle]');
  const tagBox = document.getElementById('tag-chips');
  const openTags = (open) => {
    if (!tagToggle || !tagBox) return;
    tagBox.hidden = !open;
    tagToggle.setAttribute('aria-expanded', String(open));
    tagToggle.classList.toggle('is-open', open);
  };
  tagToggle?.addEventListener('click', () => openTags(tagBox.hidden));
  const syncTags = () => { if (chip.startsWith('tag:')) openTags(true); tagToggle?.classList.toggle('is-active', chip.startsWith('tag:')); };
  const fromHash = () => decodeURIComponent(location.hash.slice(1));
  // Back from a recipe: the browser restores the typed words after this script ran, so filter again.
  window.addEventListener('pageshow', () => apply());
  const isChip = (v) => chips.some((o) => o.dataset.filterChip === v);
  window.addEventListener('hashchange', () => { if (isChip(fromHash())) setChip(fromHash(), false); });
  if (fromHash() && isChip(fromHash())) {
    setChip(fromHash(), false);
    chips.find((o) => o.classList.contains('is-active'))?.scrollIntoView({ inline: 'center', block: 'nearest' });
    return;
  }
  apply();
}
