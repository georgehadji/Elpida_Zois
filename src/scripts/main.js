// Entry point. Each element with data-module="<name>" gets that module, loaded on demand
// when the element comes near the viewport (registry + dynamic import + lazy mount).
// A module exports mount(element). Pages work without JS; modules only enhance.
//
// To add a module: write js/modules/<name>.js and add one line to the registry.
// The registry is explicit on purpose: a data attribute can never make the page load an arbitrary path.

const registry = Object.freeze({
  copy: () => import('./modules/copy.js'),
  'secure-form': () => import('./modules/secure-form.js'),
  'site-nav': () => import('./modules/site-nav.js'),
});

function mount(el) {
  const load = registry[el.dataset.module];
  if (!load) return console.warn(`Unknown module "${el.dataset.module}"`);
  load()
    .then((module) => module.mount(el))
    .catch((err) => console.error(`Module "${el.dataset.module}" failed`, err));
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    observer.unobserve(entry.target);
    mount(entry.target);
  }
}, { rootMargin: '600px 0px' });

for (const el of document.querySelectorAll('[data-module]')) observer.observe(el);
