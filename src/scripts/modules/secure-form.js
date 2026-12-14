// Controller for any protected form (data-module="secure-form").
// Markup contract: .hp inputs (honeypots), a hidden "ts" input, an optional [data-turnstile]
// container and a [role="status"] element. The server (server/apache/api) repeats every check here;
// these only spare people a round trip.
// The UI is a small state machine: each state maps to one message and one button state.

import { createChallenge } from '../lib/turnstile.js';
import { postForm } from '../lib/http.js';

const STATES = Object.freeze({
  idle:      { text: '', tone: '' },
  invalid:   { text: 'Ελέγξτε τα πεδία της φόρμας.', tone: 'error' },
  challenge: { text: 'Περιμένετε να ολοκληρωθεί ο έλεγχος ασφαλείας.', tone: 'error' },
  blocked:   { text: 'Ο έλεγχος ασφαλείας δεν φόρτωσε. Ανανεώστε τη σελίδα ή απενεργοποιήστε τον ad-blocker.', tone: 'error' },
  sending:   { text: 'Αποστολή…', tone: '' },
  ok:        { text: 'Ευχαριστούμε! Η αποστολή ολοκληρώθηκε.', tone: 'ok' },
  slow:      { text: 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγα λεπτά.', tone: 'error' },
  large:     { text: 'Τα αρχεία είναι πολύ μεγάλα. Στείλτε λιγότερα ή μικρότερα αρχεία.', tone: 'error' },
  error:     { text: 'Κάτι πήγε στραβά. Δοκιμάστε ξανά.', tone: 'error' },
});

const stateFor = (status) => (status >= 200 && status < 300 ? 'ok' : status === 429 ? 'slow' : status === 413 ? 'large' : 'error');

// A file input states its limits in data-max-files / data-max-bytes / data-max-total and its types in accept.
// Returns the problem in words for setCustomValidity, or '' when the selection is fine.
const MB = 1024 * 1024;
const fileProblem = (input) => {
  const files = [...input.files];
  const { maxFiles, maxBytes, maxTotal } = input.dataset;
  const types = input.accept.split(',').map((t) => t.trim().toLowerCase());
  if (files.length > Number(maxFiles)) return `Επιλέξτε έως ${maxFiles} αρχεία.`;
  const wrong = files.find((f) => !types.some((t) => f.name.toLowerCase().endsWith(t)));
  if (wrong) return `Το αρχείο «${wrong.name}» δεν είναι PDF, Word (.docx) ή εικόνα JPG/PNG.`;
  const big = files.find((f) => f.size > Number(maxBytes));
  if (big) return `Το αρχείο «${big.name}» ξεπερνά τα ${Number(maxBytes) / MB} MB.`;
  if (files.reduce((sum, f) => sum + f.size, 0) > Number(maxTotal)) return `Τα αρχεία μαζί ξεπερνούν τα ${Number(maxTotal) / MB} MB.`;
  return '';
};

export function mount(form) {
  const status = form.querySelector('[role="status"]');
  const button = form.querySelector('[type="submit"]');
  const honeypots = [...form.querySelectorAll('.hp input')];
  const stamp = () => { form.elements.ts.value = String(Date.now()); }; // time trap

  const render = (state) => {
    form.dataset.state = state;
    button.disabled = state === 'sending';
    form.setAttribute('aria-busy', String(state === 'sending'));
    // A form can word a state its own way: data-msg-ok, data-msg-invalid ...
    status.textContent = form.dataset[`msg${state[0].toUpperCase()}${state.slice(1)}`] ?? STATES[state].text; // textContent only, never innerHTML
    status.dataset.state = STATES[state].tone;
  };

  let challenge = null;
  const container = form.querySelector('[data-turnstile]');
  if (container) createChallenge(container).then((c) => { challenge = c; }, () => render('blocked'));

  const fileInputs = [...form.querySelectorAll('input[type="file"][data-max-bytes]')];
  for (const input of fileInputs) {
    input.addEventListener('change', () => {
      input.setCustomValidity(fileProblem(input));
      input.reportValidity(); // say what is wrong at once, not only on submit; screen readers announce it
    });
  }

  stamp();
  render('idle');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.state === 'sending') return; // no double submits

    // Honeypot filled: a bot. Pretend success and send nothing.
    if (honeypots.some((input) => input.value !== '')) { form.reset(); return render('ok'); }
    if (!form.checkValidity()) { form.reportValidity(); return render('invalid'); }
    if (container && !challenge?.token()) return render('challenge');

    render('sending');
    let next = 'error';
    try {
      // Uploads on a slow mobile line need longer than a few text fields.
      const uploading = fileInputs.some((input) => input.files.length > 0);
      next = stateFor(await postForm(form.action, new FormData(form), { timeout: uploading ? 120_000 : 15_000 }));
    } catch { /* network error or timeout: stays 'error' */ }

    if (next === 'ok') form.reset();
    stamp();
    challenge?.reset();
    render(next);
  });
}
