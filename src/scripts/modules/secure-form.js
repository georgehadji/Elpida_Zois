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

// The chosen files, one row each (name, size, remove button), in the list named by data-list.
const sizeText = (bytes) => (bytes < MB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1).replace('.', ',')} MB`);
const listFor = (input) => document.getElementById(input.dataset.list);

function removeFile(input, index) {
  try {
    const kept = new DataTransfer();
    [...input.files].forEach((file, i) => { if (i !== index) kept.items.add(file); });
    input.files = kept.files;
  } catch { input.value = ''; } // no DataTransfer (old browser): clear the choice instead
  input.dispatchEvent(new Event('change'));
  // Focus the remove button that took this row's place, or the field when the list is empty.
  const buttons = listFor(input)?.querySelectorAll('button') ?? [];
  (buttons[Math.min(index, buttons.length - 1)] ?? input).focus();
}

function renderFiles(input) {
  const list = listFor(input);
  if (!list) return;
  list.replaceChildren(...[...input.files].map((file, i) => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = file.name; // textContent: a file name is user input
    const size = document.createElement('span');
    size.textContent = sizeText(file.size);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Αφαίρεση';
    remove.setAttribute('aria-label', `Αφαίρεση: ${file.name}`);
    remove.addEventListener('click', () => removeFile(input, i));
    row.append(name, size, remove);
    return row;
  }));
  list.hidden = input.files.length === 0;
}

export function mount(form) {
  const status = form.querySelector('[role="status"]');
  const button = form.querySelector('[type="submit"]');
  const honeypots = [...form.querySelectorAll('.hp input')];
  const stamp = () => { form.elements.ts.value = String(Date.now()); }; // time trap
  // The submit handler validates (browser bubble + status line). Without this the browser stops a bad
  // submit before the handler runs; set here, not in the markup, so without JS the browser still checks.
  form.noValidate = true;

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
      renderFiles(input);
      if (!input.validity.valid) input.reportValidity(); // say what is wrong at once, not only on submit; screen readers announce it
    });
  }
  // form.reset() empties the inputs after the reset event; redraw the lists once it has.
  form.addEventListener('reset', () => setTimeout(() => fileInputs.forEach((input) => {
    input.setCustomValidity('');
    renderFiles(input);
  })));

  stamp();
  render('idle');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (form.dataset.state === 'sending') return; // no double submits

    // Honeypot filled: a bot. Pretend success and send nothing.
    if (honeypots.some((input) => input.value !== '')) { form.reset(); return render('ok'); }
    if (!form.checkValidity()) {
      form.reportValidity(); // focuses the first wrong field and shows the browser's message there
      render('invalid');
      // Name that field in the status line too, when its label opens with the name (<label><span>Email</span><input>).
      // A label that opens with its input (a consent checkbox) keeps the form's own message.
      const name = form.querySelector(':invalid:not(fieldset)')?.closest('label')?.firstElementChild;
      if (name?.tagName === 'SPAN') status.textContent = `Ελέγξτε το πεδίο «${name.textContent.trim()}».`;
      return;
    }
    if (container && !challenge?.token()) return render('challenge');

    render('sending');
    let next = 'error';
    try {
      // Uploads on a slow mobile line need longer than a few text fields.
      const uploading = fileInputs.some((input) => input.files.length > 0);
      // With files, report progress in quarters: often enough to see it move, rarely enough for screen readers.
      let quarter = -1;
      const onProgress = (done) => {
        const q = Math.min(4, Math.floor(done * 4));
        if (q === quarter) return;
        quarter = q;
        status.textContent = q === 4 ? 'Τα αρχεία στάλθηκαν. Ολοκλήρωση…' : `Αποστολή αρχείων… ${q * 25}%`;
      };
      next = stateFor(await postForm(form.action, new FormData(form), uploading ? { timeout: 120_000, onProgress } : {}));
    } catch { /* network error or timeout: stays 'error' */ }

    if (next === 'ok') form.reset();
    stamp();
    challenge?.reset();
    render(next);
  });
}
