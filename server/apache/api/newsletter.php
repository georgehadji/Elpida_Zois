<?php
// POST /api/newsletter on Apache + PHP hosting. Port of worker/routes/newsletter.js:
// same checks in the same order (cheap first, network last) and the same JSON answers.
// Keep the rules in step with shared/forms/core.js and shared/forms/newsletter.js.
//
// Data and secrets live in public_html/.elpida-data. The host's open_basedir keeps PHP inside
// public_html, so the folder cannot sit next to it. It is still never served: the root .htaccess
// refuses every dot-path, and dataDir() puts a deny-all .htaccess inside it as a second lock.
//   .elpida-data/config.php  returns ['turnstile_secret' => '...']   (create it by hand, never commit it)
//   .elpida-data/subscribers/<sha256>.json, .elpida-data/ratelimit/<sha256>
// Redeploys must keep this folder: it holds the subscribers.
declare(strict_types=1);

const ALLOWED_ORIGIN = 'https://elpidazois.com';
const TURNSTILE_ACTION = 'newsletter';
const MAX_BYTES = 8 * 1024;
const MIN_FILL_MS = 3000;
const MAX_FILL_MS = 2 * 3600 * 1000;
const RATE_LIMIT = 5;      // requests
const RATE_WINDOW = 60;    // seconds
const FIELDS = ['email' => 'email', 'consent' => 'checked'];
const HONEYPOTS = ['nl_ref', 'nl_extra', 'nl_note'];
const SYSTEM_FIELDS = ['ts', 'cf-turnstile-response'];
const EMAIL_RE = '/^[^\s@<>()[\]\\\\,;:"]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i';

// Runs on PHP 7.1+ (no arrow functions): shared hosts often default to an older PHP than the latest.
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

/** Mirrors checkSubmission() in shared/forms/core.js. */
function checkSubmission(array $post): string {
    $allowed = array_merge(array_keys(FIELDS), HONEYPOTS, SYSTEM_FIELDS);
    foreach ($post as $key => $value) {
        if (!in_array($key, $allowed, true) || !is_string($value)) return 'invalid'; // unknown param or name[]
    }
    foreach (HONEYPOTS as $name) {
        if (($post[$name] ?? null) !== '') return 'bot';
    }
    $ts = $post['ts'] ?? '';
    $age = (int) floor(microtime(true) * 1000) - (int) $ts;
    if (!ctype_digit($ts) || $age < MIN_FILL_MS || $age > MAX_FILL_MS) return 'bot';

    $rules = [
        'email' => function (string $v) { return strlen($v) <= 254 && !preg_match('/[\r\n\0]/', $v) && preg_match(EMAIL_RE, $v) === 1; },
        'checked' => function (string $v) { return $v === 'on'; },
    ];
    foreach (FIELDS as $name => $rule) {
        if (!isset($post[$name]) || !$rules[$rule](trim($post[$name]))) return 'invalid';
    }
    return ($post['cf-turnstile-response'] ?? '') === '' ? 'invalid' : 'ok';
}

function verifyTurnstile(string $token, string $ip, string $secret): bool {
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
        && ($out['action'] ?? '') === TURNSTILE_ACTION
        && ($out['hostname'] ?? '') === parse_url(ALLOWED_ORIGIN, PHP_URL_HOST);
}

try {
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

    // Bots get the same 200 as people: they learn nothing.
    $verdict = checkSubmission($_POST);
    if ($verdict === 'bot') answer(200);
    if ($verdict === 'invalid') answer(400, ['ok' => false]);

    $config = @include dataDir() . '/config.php';
    $secret = is_array($config) ? (string) ($config['turnstile_secret'] ?? '') : '';
    if ($secret === '') throw new RuntimeException('turnstile secret missing'); // fail closed
    if (!verifyTurnstile($_POST['cf-turnstile-response'], $ip, $secret)) answer(200);

    // Stored once as pending; the file name is a hash, so a directory listing shows no addresses.
    // shortcut: no confirmation email yet; add double opt-in (signed link, 48 h) before sending anything.
    $email = strtolower(trim($_POST['email']));
    $fh = @fopen(dataDir('subscribers') . '/' . hash('sha256', $email) . '.json', 'x');
    if ($fh) {
        fwrite($fh, json_encode(['email' => $email, 'consentAt' => gmdate('c'), 'status' => 'pending']));
        fclose($fh);
    }
    answer(200); // same answer for new and known addresses: no address enumeration
} catch (Throwable $e) {
    error_log('newsletter: ' . $e->getMessage()); // message only: no form data in logs
    answer(500, ['ok' => false]);
}
