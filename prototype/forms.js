// Progressive enhancement for forms marked [data-enhance].
// The server (worker/newsletter.js) repeats every check below; these only spare people a round trip.
// Messages go through textContent only, never innerHTML.

const MSG = {
  invalid: 'Ελέγξτε το email και τη συγκατάθεση.',
  challenge: 'Περιμένετε να ολοκληρωθεί ο έλεγχος ασφαλείας.',
  sending: 'Αποστολή…',
  ok: 'Ευχαριστούμε! Ελέγξτε το email σας για να επιβεβαιώσετε την εγγραφή.',
  slow: 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγα λεπτά.',
  error: 'Κάτι πήγε στραβά. Δοκιμάστε ξανά.',
};

for (const form of document.querySelectorAll('form[data-enhance]')) {
  const status = form.querySelector('.form-status[role="status"]');
  const button = form.querySelector('button[type="submit"]');
  const say = (text, state = '') => { status.textContent = text; status.dataset.state = state; };

  // Time trap: the server rejects anything sent within seconds of page load.
  form.elements.ts.value = String(Date.now());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return; // no double submits

    const data = new FormData(form);

    // Honeypot filled: a bot. Pretend success and send nothing.
    if (['nl_ref', 'nl_extra', 'nl_note'].some((name) => String(data.get(name) ?? '') !== '')) {
      form.reset();
      say(MSG.ok, 'ok');
      return;
    }
    if (!form.checkValidity()) { form.reportValidity(); say(MSG.invalid, 'error'); return; }
    if (!data.get('cf-turnstile-response')) { say(MSG.challenge, 'error'); return; }

    button.disabled = true;
    say(MSG.sending);
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) { form.reset(); say(MSG.ok, 'ok'); }
      else say(res.status === 429 ? MSG.slow : MSG.error, 'error');
    } catch {
      say(MSG.error, 'error');
    } finally {
      button.disabled = false;
      form.elements.ts.value = String(Date.now());
      window.turnstile?.reset(form.querySelector('.cf-turnstile')); // tokens are single-use
    }
  });
}
