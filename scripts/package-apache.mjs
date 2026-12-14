// Assemble the upload for Apache + PHP hosting: deploy/public_html = dist + server/apache.
// Run after `astro build` (npm run package:apache does both). Upload the zip's contents into public_html.
import { cp, rm } from 'node:fs/promises';

const out = 'deploy/public_html';
await rm('deploy', { recursive: true, force: true });
await cp('dist', out, {
  recursive: true,
  filter: (src) => !/[\\/]_(headers|redirects)$/.test(src), // Cloudflare-only; .htaccess replaces them
});
await cp('server/apache', out, { recursive: true });
console.log(`ready: ${out}`);
