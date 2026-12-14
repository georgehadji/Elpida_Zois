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

/** The request-level checks every form shares. Answers and exits on the first failure. */
function guardRequest(): string {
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
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BYTES) answer(413, ['ok' => false]);
    if (!empty($_FILES)) answer(400, ['ok' => false]);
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

/** Runs one form endpoint: request guards, field checks, bot check, then $handle. */
function handleForm(array $schema, callable $handle): void {
    try {
        $ip = guardRequest();
        // Bots get the same 200 as people: they learn nothing.
        $verdict = checkSubmission($_POST, $schema);
        if ($verdict === 'bot') answer(200);
        if ($verdict === 'invalid') answer(400, ['ok' => false]);
        if (!verifyTurnstile($_POST['cf-turnstile-response'], $ip, $schema['action'])) answer(200);
        $handle(array_map('trim', array_intersect_key($_POST, $schema['fields'])));
        answer(200);
    } catch (Throwable $e) {
        logError($schema['action'] . ': ' . $e->getMessage());
        answer(500, ['ok' => false]);
    }
}
