// Theme switch. Light is the default; the reader's choice is kept in localStorage.
// Loaded as a blocking classic script in <head> so the saved theme applies before first paint.
(() => {
  const KEY = 'theme';
  const COLORS = { light: '#FBFBF8', dark: '#2A2421' }; // match the page background in each theme
  const root = document.documentElement;

  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const apply = (theme) => {
    const dark = theme === 'dark';
    if (dark) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? COLORS.dark : COLORS.light);
    document.querySelector('.theme-toggle')?.setAttribute('aria-pressed', String(dark));
  };

  apply(read());

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.theme-toggle');
    if (!button) return;
    apply(read());
    button.hidden = false;
    button.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch { /* storage blocked: the choice lasts until the next page */ }
      if (!document.startViewTransition) return apply(next);
      // Reduced motion: the default short cross-fade, so the screen never jumps from light to dark.
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return document.startViewTransition(() => apply(next));
      // Reveal the new theme from the button (keyframes in base.css).
      const r = button.getBoundingClientRect();
      root.style.setProperty('--switch-x', `${r.left + r.width / 2}px`);
      root.style.setProperty('--switch-y', `${r.top + r.height / 2}px`);
      root.classList.add('theme-switch');
      document.startViewTransition(() => apply(next)).finished.finally(() => root.classList.remove('theme-switch'));
    });
  });
})();
