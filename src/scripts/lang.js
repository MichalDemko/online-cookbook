// Remember the reader's language choice for the root redirect,
// and keep what the reader was doing (search words, chosen chip) when they switch.
document.querySelectorAll('a.lang-switch__item[data-lang]').forEach((a) =>
  a.addEventListener('click', () => {
    try { localStorage.setItem('cookbook-lang', a.dataset.lang); } catch {}
    a.href = a.href.split(/[?#]/)[0] + location.search + location.hash;
  }),
);
