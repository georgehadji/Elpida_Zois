// One-off: WordPress REST API -> Markdown. Run: node scripts/export-wp.mjs
// The imported content was edited by hand afterwards, so existing files are never overwritten (flag wx).
import { writeFile } from 'node:fs/promises';
import TurndownService from 'turndown';

const BASE = 'https://elpidazois.com/wp-json/wp/v2';
const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-' });
const q = (s) => JSON.stringify(s);

// Series order and one-line summaries (editorial, from the home page).
const SERIES = {
  'η-σύσταση-του-αίματος': [1, 'Από τι αποτελείται το αίμα και τι κάνει κάθε συστατικό.'],
  'το-πλάσμα': [2, 'Το υγρό μέρος του αίματος που μεταφέρει θρεπτικά συστατικά.'],
  'τα-ερυθρά-αιμοσφαίρια': [3, 'Τα κύτταρα που μεταφέρουν το οξυγόνο.'],
  'η-αιμοσφαιρίνη': [4, 'Η πρωτεΐνη που δεσμεύει το οξυγόνο.'],
  'τα-λευκά-αιμοσφαίρια': [5, 'Η άμυνα του οργανισμού απέναντι στις λοιμώξεις.'],
  'τα-αιμοπετάλια': [6, 'Τα κύτταρα που σταματούν την αιμορραγία.'],
  'ομάδες-αίματος': [7, 'Το σύστημα ABO και ο παράγοντας Rhesus.'],
  'συμβατότητα-ομάδων-αίματος': [8, 'Ποιος μπορεί να δώσει αίμα σε ποιον.'],
  'συμβατότητα-πλάσματος': [9, 'Οι κανόνες για τη μετάγγιση πλάσματος.'],
  'για-τον-αιμοδότη': [10, 'Τι να γνωρίζετε πριν και μετά την αιμοδοσία.'],
  'όλα-για-το-αίμα': [11, 'Χρήσιμες πληροφορίες σε μία σελίδα.'],
};

const get = async (t) => (await fetch(`${BASE}/${t}?per_page=100&_fields=slug,title,date,modified,content`)).json();
const text = (h) => h.replace(/&#8211;/g, '–').replace(/&#8217;/g, '’').replace(/&amp;/g, '&');
const md = (html) =>
  td.turndown(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '')).replace(/\n{3,}/g, '\n\n').trim() + '\n';

for (const p of await get('posts')) {
  const slug = decodeURIComponent(p.slug);
  const s = SERIES[slug];
  if (!s) { console.warn('skip', slug); continue; }
  const fm = ['---', `title: ${q(text(p.title.rendered))}`, `number: ${s[0]}`, `summary: ${q(s[1])}`,
    `published: ${p.date.slice(0, 10)}`, `updated: ${p.modified.slice(0, 10)}`, '---', ''].join('\n');
  await writeFile(`src/content/blood/${slug}.md`, fm + '\n' + md(p.content.rendered), { flag: 'wx' });
}
for (const p of await get('pages')) {
  const slug = decodeURIComponent(p.slug);
  if (slug === 'αρχική') continue;
  const fm = ['---', `title: ${q(text(p.title.rendered))}`, `updated: ${p.modified.slice(0, 10)}`, '---', ''].join('\n');
  await writeFile(`src/content/pages/${slug}.md`, fm + '\n' + md(p.content.rendered), { flag: 'wx' });
}
