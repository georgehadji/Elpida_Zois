// Contact form schema. Field names must match src/pages/επικοινωνία.astro and server/apache/api/contact.php.
export const contact = Object.freeze({
  action: 'contact', // Turnstile action; the server checks the token was issued for this form
  fields: Object.freeze({ name: 'line', email: 'email', message: 'text' }),
  honeypots: Object.freeze(['c_ref', 'c_extra', 'c_note']),
});
