<?php
// Shared pieces of the form endpoints (newsletter.php, contact.php) on Apache + PHP hosting.
// Same checks in the same order as worker/: cheap first, network last, same JSON answers.
// Keep the rules in step with shared/forms/core.js. The root .htaccess refuses direct requests to api/lib/.
// Runs on PHP 7.1+ (no arrow functions): shared hosts often default to an older PHP than the latest.
//
// Data and secrets live in public_html/.elpida-data. The host's open_basedir keeps PHP inside
// public_html, so the folder cannot sit next to it. It is still never served: the root .htaccess
// refuses every dot-path, and dataDir() puts a deny-all .htaccess inside it as a second lock.
//   .elpida-data/config.php  returns ['turnstile_secret' => '...', 'contact_to' => '...',
//                             'brevo_api_key' => '...', 'brevo_list_id' => 2, 'brevo_doi_template_id' => 1]
//                             (create it by hand, never commit it)
//   .elpida-data/subscribers/<sha256>.json, .elpida-data/ratelimit/<sha256>, .elpida-data/messages/,
//   .elpida-data/errors.log (server errors, no form data)
// Redeploys must keep this folder: it holds the subscribers.
declare(strict_types=1);

const ALLOWED_ORIGIN = 'https://elpidazois.com';
const MAX_BYTES = 16 * 1024;
const MIN_FILL_MS = 3000;
const MAX_FILL_MS = 2 * 3600 * 1000;
const RATE_LIMIT = 5;      // requests
const RATE_WINDOW = 60;    // seconds
const SYSTEM_FIELDS = ['ts', 'cf-turnstile-response'];
const EMAIL_RE = '/^[^\s@<>()[\]\\\\,;:"]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i';
// Attachments a form may accept: extension => [MIME type, first bytes the file must start with].
// No .doc/.docm: legacy and macro Word files are how malware travels; .docx cannot hold macros.
const FILE_TYPES = [
    'pdf' => ['application/pdf', '%PDF-'],
    'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', "PK\x03\x04"],
    'jpg' => ['image/jpeg', "\xFF\xD8\xFF"],
    'jpeg' => ['image/jpeg', "\xFF\xD8\xFF"],
    'png' => ['image/png', "\x89PNG\r\n\x1A\n"],
];

function answer(int $status, ?array $body = null, array $headers = []): void { // always exits
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    foreach ($headers as $name => $value) header("$name: $value");
    echo json_encode($body ?? ['ok' => $status < 300]);
    exit;
}

function dataDir(string $sub = ''): string {
    $base = $_SERVER['DOCUMENT_ROOT'] . '/.elpida-data';
    $dir = $base . ($sub === '' ? '' : "/$sub");
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) throw new RuntimeException('no data dir');
    if (!is_file("$base/.htaccess")) file_put_contents("$base/.htaccess", "Require all denied\n");
    return $dir;
}

function config(): array {
    $config = @include dataDir() . '/config.php';
    return is_array($config) ? $config : [];
}

/** Fixed window per client IP; the file name is a hash, so IPs are not stored. */
function rateLimited(string $ip): bool {
    $fh = fopen(dataDir('ratelimit') . '/' . hash('sha256', $ip), 'c+');
    if (!$fh || !flock($fh, LOCK_EX)) throw new RuntimeException('rate limit store');
    [$start, $count] = array_map('intval', explode(':', stream_get_contents($fh) ?: '0:0') + [0, 0]);
    $now = time();
    if ($now - $start >= RATE_WINDOW) [$start, $count] = [$now, 0];
    $count++;
    ftruncate($fh, 0); rewind($fh); fwrite($fh, "$start:$count");
    flock($fh, LOCK_UN); fclose($fh);
    return $count > RATE_LIMIT;
}

/** php.ini sizes such as "8M" in bytes. */
function iniBytes(string $key): int {
    $v = trim((string) ini_get($key));
    $n = (int) $v;
    switch (strtoupper(substr($v, -1))) {
        case 'G': return $n << 30;
        case 'M': return $n << 20;
        case 'K': return $n << 10;
        default: return $n;
    }
}

/** The request-level checks every form shares. Answers and exits on the first failure.
 *  $files: the form's attachment limits, or null for a form that takes no files. */
function guardRequest(?array $files = null): string {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') answer(405, ['ok' => false], ['Allow' => 'POST']);

    // CSRF: only pages on ALLOWED_ORIGIN may post.
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== ALLOWED_ORIGIN) answer(403, ['ok' => false]);
    $site = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
    if ($site !== '' && $site !== 'same-origin') answer(403, ['ok' => false]);

    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if (rateLimited($ip)) answer(429, ['ok' => false]);

    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (strpos($type, 'multipart/form-data') !== 0 && strpos($type, 'application/x-www-form-urlencoded') !== 0) {
        answer(415, ['ok' => false]);
    }
    $length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($length > ($files === null ? MAX_BYTES : $files['maxTotal'] + 64 * 1024)) answer(413, ['ok' => false]);
    // Over post_max_size PHP silently drops every field, which would read as a bot. Say 413 instead.
    if ($length > iniBytes('post_max_size')) {
        logError('form: request larger than post_max_size (' . ini_get('post_max_size') . '); raise it in MultiPHP INI Editor');
        answer(413, ['ok' => false]);
    }
    if ($files === null && !empty($_FILES)) answer(400, ['ok' => false]);
    return $ip;
}

/**
 * Mirrors checkSubmission() in shared/forms/core.js.
 * @param array{fields: array<string,string>, honeypots: string[]} $schema
 */
function checkSubmission(array $post, array $schema): string {
    $allowed = array_merge(array_keys($schema['fields']), $schema['honeypots'], SYSTEM_FIELDS);
    foreach ($post as $key => $value) {
        if (!in_array($key, $allowed, true) || !is_string($value)) return 'invalid'; // unknown param or name[]
    }
    foreach ($schema['honeypots'] as $name) {
        if (($post[$name] ?? null) !== '') return 'bot';
    }
    $ts = $post['ts'] ?? '';
    $age = (int) floor(microtime(true) * 1000) - (int) $ts;
    if (!ctype_digit($ts) || $age < MIN_FILL_MS || $age > MAX_FILL_MS) return 'bot';

    $rules = [
        'email' => function (string $v) { return strlen($v) <= 254 && !preg_match('/[\r\n\0]/', $v) && preg_match(EMAIL_RE, $v) === 1; },
        'checked' => function (string $v) { return $v === 'on'; },
        // Character counts via preg_match_all('/./su'): mbstring is not installed on every host. False = bad UTF-8.
        'line' => function (string $v) { $n = preg_match_all('/./su', $v); return $n > 0 && $n <= 100 && !preg_match('/[\r\n\0]/', $v); },
        'text' => function (string $v) { $n = preg_match_all('/./su', $v); return $n > 0 && $n <= 2000 && strpos($v, "\0") === false; },
    ];
    foreach ($schema['fields'] as $name => $rule) {
        if (!isset($post[$name]) || !$rules[$rule](trim($post[$name]))) return 'invalid';
    }
    return ($post['cf-turnstile-response'] ?? '') === '' ? 'invalid' : 'ok';
}

/** Fails closed: a missing secret is an error, not a pass. */
function verifyTurnstile(string $token, string $ip, string $action): bool {
    $secret = (string) (config()['turnstile_secret'] ?? '');
    if ($secret === '') throw new RuntimeException('turnstile secret missing');
    $ch = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query(['secret' => $secret, 'response' => $token, 'remoteip' => $ip]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
    ]);
    $raw = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if (!is_string($raw) || $status !== 200) return false;
    $out = json_decode($raw, true);
    // The token must be fresh, issued for this form and for our own site.
    return ($out['success'] ?? false) === true
        && ($out['action'] ?? '') === $action
        && ($out['hostname'] ?? '') === parse_url(ALLOWED_ORIGIN, PHP_URL_HOST);
}

/** Message only, never form data. Also written to .elpida-data/errors.log, which File Manager can open:
 *  the host's PHP error log is not visible there. */
function logError(string $message): void {
    $line = gmdate('c') . ' ' . $message;
    error_log($line);
    @file_put_contents($_SERVER['DOCUMENT_ROOT'] . '/.elpida-data/errors.log', $line . "\n", FILE_APPEND | LOCK_EX);
}

/** Safe as a file name and in a mail header: no path, no control or quote characters. */
function cleanFileName(string $name): string {
    // Not basename(): under the C locale it drops leading Greek letters («Αίτηση.pdf» → «.pdf»).
    $parts = explode('/', str_replace('\\', '/', $name));
    $name = trim((string) end($parts), " .");
    $name = preg_replace('/[\x00-\x1F\x7F"\/\\\\:*?<>|]+/u', '_', $name); // null on bad UTF-8
    return ($name === null || $name === '' || strlen($name) > 150) ? 'έγγραφο' : $name;
}

/**
 * The uploads of a form, checked: allowed type by extension AND by the file's first bytes, size limits.
 * @param array{name: string, max: int, maxBytes: int, maxTotal: int} $spec
 * @return array<int, array{name: string, ext: string, type: string, path: string}>|int  files, or an HTTP status
 */
function checkFiles(array $spec) {
    $f = $_FILES[$spec['name']] ?? null;
    if (count($_FILES) !== ($f === null ? 0 : 1)) return 400;  // a file field the form does not have
    if ($f === null) return [];
    if (!is_array($f['name'])) return 400;                      // the field is name[]
    $out = [];
    $total = 0;
    foreach ($f['error'] as $i => $error) {
        if ($error === UPLOAD_ERR_NO_FILE) continue;            // empty input
        if ($error === UPLOAD_ERR_INI_SIZE) {
            logError('form: file larger than upload_max_filesize (' . ini_get('upload_max_filesize') . '); raise it in MultiPHP INI Editor');
            return 413;
        }
        if ($error !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'][$i])) return 400;
        if (count($out) >= $spec['max']) return 400;
        $size = (int) $f['size'][$i];
        $total += $size;
        if ($size <= 0 || $size > $spec['maxBytes'] || $total > $spec['maxTotal']) return 413;
        $name = cleanFileName((string) $f['name'][$i]);
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        $type = FILE_TYPES[$ext] ?? null;
        if ($type === null) return 400;
        $head = (string) file_get_contents($f['tmp_name'][$i], false, null, 0, 8);
        if (strpos($head, $type[1]) !== 0) return 400;          // a renamed file: content does not match
        $out[] = ['name' => $name, 'ext' => $ext, 'type' => $type[0], 'path' => $f['tmp_name'][$i]];
    }
    return $out;
}

/** Runs one form endpoint: request guards, field checks, file checks, bot check, then $handle($fields, $files). */
function handleForm(array $schema, callable $handle): void {
    try {
        $ip = guardRequest($schema['files'] ?? null);
        // Bots get the same 200 as people: they learn nothing.
        $verdict = checkSubmission($_POST, $schema);
        if ($verdict === 'bot') answer(200);
        if ($verdict === 'invalid') answer(400, ['ok' => false]);
        $files = isset($schema['files']) ? checkFiles($schema['files']) : [];
        if (is_int($files)) answer($files, ['ok' => false]);
        if (!verifyTurnstile($_POST['cf-turnstile-response'], $ip, $schema['action'])) answer(200);
        $handle(array_map('trim', array_intersect_key($_POST, $schema['fields'])), $files);
        answer(200);
    } catch (Throwable $e) {
        logError($schema['action'] . ': ' . $e->getMessage());
        answer(500, ['ok' => false]);
    }
}
