// Assemble the upload for Apache + PHP hosting: deploy/public_html = dist + server/apache,
// then pack it as deploy/elpidazois-public_html.tar.gz. Run after `astro build`
// (npm run package:apache does both). Upload the archive to public_html and Extract it there.
import { execFileSync } from 'node:child_process';
import { cp, rm } from 'node:fs/promises';

const out = 'deploy/public_html';
const archive = 'elpidazois-public_html.tar.gz';
await rm('deploy', { recursive: true, force: true });
await cp('dist', out, {
  recursive: true,
  filter: (src) => !/[\\/]_(headers|redirects)$/.test(src), // Cloudflare-only; .htaccess replaces them
});
await cp('server/apache', out, { recursive: true });

// tar.gz, not zip: cPanel's zip extractor mangles the Greek file names. Python's tarfile writes UTF-8
// PAX names and lets every entry be 755/644 with no owner; files carrying Windows modes (777/666)
// make the host answer an empty 500 for the PHP endpoints.
const pack = `
import sys, tarfile
def fix(i):
    i.uname = i.gname = ''; i.uid = i.gid = 0
    i.mode = 0o755 if i.isdir() else 0o644
    return i
with tarfile.open(sys.argv[1], 'w:gz', format=tarfile.PAX_FORMAT, encoding='utf-8') as t:
    t.add('public_html', arcname='.', filter=fix)
`;
execFileSync('python', ['-I', '-X', 'utf8', '-c', pack, archive], { cwd: 'deploy', stdio: 'inherit' });
console.log(`ready: deploy/${archive}`);
