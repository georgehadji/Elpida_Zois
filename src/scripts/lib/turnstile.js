// Adapter around Cloudflare Turnstile with a lazy singleton loader:
// the third-party script loads once, and only when a form needs it.
// Widget settings come from the container's data-sitekey, data-action, data-theme and data-language.

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading;

function load() {
  loading ??= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: SRC, async: true });
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile missing')));
    script.onerror = () => {
      loading = undefined; // allow a retry
      reject(new Error('Turnstile failed to load'));
    };
    document.head.append(script);
  });
  return loading;
}

/** Renders a widget into container. Returns { token(), reset() }. */
export async function createChallenge(container) {
  const api = await load();
  const { sitekey, action, theme = 'auto', language = 'auto' } = container.dataset;
  const id = api.render(container, { sitekey, action, theme, language, size: 'flexible' });
  return {
    token: () => api.getResponse(id) ?? '',
    reset: () => api.reset(id), // tokens are single-use
  };
}
