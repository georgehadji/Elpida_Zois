// Newsletter form schema. Field names must match prototype/index.html.
export const newsletter = Object.freeze({
  action: 'newsletter', // Turnstile action; the server checks the token was issued for this form
  fields: Object.freeze({ email: 'email', consent: 'checked' }),
  honeypots: Object.freeze(['nl_ref', 'nl_extra', 'nl_note']),
});
