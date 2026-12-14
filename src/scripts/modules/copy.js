// Copy button for a value people must type elsewhere (the IBAN). Markup contract: [data-copy-text]
// holds the value, a hidden <button> beside it is shown here, so without JS it never appears.
// Spaces are dropped on copy: banking apps accept the IBAN without them.

export function mount(el) {
  const text = el.querySelector('[data-copy-text]');
  const button = el.querySelector('button');
  if (!text || !button || !navigator.clipboard) return;
  const label = button.textContent;
  let timer;

  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text.textContent.replace(/\s+/g, ''));
      button.textContent = 'Αντιγράφηκε';
    } catch {
      button.textContent = 'Δεν αντιγράφηκε'; // clipboard refused: the value stays selectable by hand
    }
    clearTimeout(timer);
    timer = setTimeout(() => { button.textContent = label; }, 2500);
  });
}
