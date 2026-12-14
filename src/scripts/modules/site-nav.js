// Mobile menu: a full-screen popover. Tabbing past its last item would move focus to the page
// hidden behind it, so the menu closes as soon as focus leaves it (WCAG 2.4.11, focus not obscured).
// Without JavaScript the menu still opens and closes (Popover API); only this refinement is lost.

export function mount(bar) {
  const nav = bar.querySelector('#site-nav');
  if (!nav) return;
  nav.addEventListener('focusout', (event) => {
    const next = event.relatedTarget;
    if (!next || nav.contains(next) || next.closest('[popovertarget="site-nav"]')) return; // the toggle handles itself
    if (nav.matches(':popover-open')) nav.hidePopover();
  });
}
