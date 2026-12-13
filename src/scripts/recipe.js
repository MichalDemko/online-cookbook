import { scaleLine } from '../lib/scale.js';

// Same rule as pluralForm in src/lib/i18n.js (kept here so the page does not load the site config).
function pluralIndex(n, lang) {
  if (n === 1) return 0;
  if (!Number.isInteger(n)) return lang === 'sk' ? 3 : 2;
  return lang === 'sk' && n >= 2 && n <= 4 ? 1 : 2;
}

export function initRecipe() {
  const root = document.querySelector('[data-recipe]');
  if (!root) return;
  const lang = root.dataset.lang;

  // Servings scaler
  const lines = [...root.querySelectorAll('[data-ingredient]')];
  const servings = root.querySelector('[data-servings]');
  const servingsWord = root.querySelector('[data-servings-word]');
  const note = root.querySelector('[data-scale-note]');
  for (const btn of root.querySelectorAll('[data-scale]')) {
    btn.addEventListener('click', () => {
      const f = Number(btn.dataset.scale);
      for (const el of lines) el.textContent = scaleLine(el.dataset.ingredient, f, lang);
      for (const b of root.querySelectorAll('[data-scale]')) {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      }
      if (servings) {
        const n = Math.round(Number(servings.dataset.servings) * f * 10) / 10;
        servings.textContent = String(n).replace('.', lang === 'sk' ? ',' : '.');
        if (servingsWord) servingsWord.textContent = JSON.parse(servingsWord.dataset.servingsWord)[pluralIndex(n, lang)];
      }
      if (note) note.hidden = f === 1;
    });
  }

  // Cook mode: keep the screen awake, tap steps to mark them done
  const cookBtn = root.querySelector('[data-cookmode]');
  const hint = root.querySelector('[data-cookmode-hint]');
  let lock = null;
  const steps = [...root.querySelectorAll('.method__body ol > li')];
  const toggleStep = (li) => {
    if (!document.body.classList.contains('is-cooking')) return;
    li.classList.toggle('is-done');
    li.setAttribute('aria-pressed', String(li.classList.contains('is-done')));
    const nextStep = steps.find((s) => !s.classList.contains('is-done'));
    steps.forEach((s) => s.classList.toggle('is-current', s === nextStep));
  };
  steps.forEach((li) => {
    li.addEventListener('click', () => toggleStep(li));
    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleStep(li); }
    });
  });
  // In cook mode each step is a toggle button for keyboard and screen readers too.
  const stepsAsButtons = (on) => steps.forEach((li) => {
    if (on) { li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-pressed', String(li.classList.contains('is-done'))); }
    else { li.removeAttribute('tabindex'); li.removeAttribute('role'); li.removeAttribute('aria-pressed'); }
  });
  cookBtn?.addEventListener('click', async () => {
    const on = !document.body.classList.contains('is-cooking');
    document.body.classList.toggle('is-cooking', on);
    cookBtn.setAttribute('aria-pressed', String(on));
    if (hint) hint.hidden = !on;
    stepsAsButtons(on);
    if (on) {
      steps.forEach((s, i) => s.classList.toggle('is-current', i === 0 && !s.classList.contains('is-done')));
      try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; }
    } else {
      steps.forEach((s) => s.classList.remove('is-current'));
      lock?.release?.(); lock = null;
    }
  });
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && document.body.classList.contains('is-cooking') && !lock) {
      try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    }
  });

  root.querySelector('[data-print]')?.addEventListener('click', () => window.print());

  // Original page viewer
  const dialog = root.querySelector('[data-page-viewer]');
  for (const btn of root.querySelectorAll('[data-page-open]')) {
    btn.addEventListener('click', () => {
      for (const img of dialog.querySelectorAll('[data-page-full]')) img.hidden = img.dataset.pageFull !== btn.dataset.pageOpen;
      dialog.showModal();
      const sc = dialog.querySelector('[data-page-scroll]');
      const img = dialog.querySelector(`[data-page-full="${btn.dataset.pageOpen}"]`);
      // Open on this recipe's spot of the spread, not on the gutter.
      const fx = Number(btn.dataset.focusX ?? 0.5);
      // On a short screen start at the top of the recipe, not its middle.
      const fy = window.innerHeight < 500 ? Number(btn.dataset.focusTop ?? 0) + 0.12 : Number(btn.dataset.focusY ?? 0);
      const center = () => {
        if (!sc) return;
        sc.scrollLeft = Math.max(0, fx * sc.scrollWidth - sc.clientWidth / 2);
        sc.scrollTop = Math.max(0, fy * sc.scrollHeight - sc.clientHeight / 2);
      };
      if (img?.complete) center(); else img?.addEventListener('load', center, { once: true });
    });
  }
  dialog?.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
}
