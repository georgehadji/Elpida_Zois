<?php
// POST /api/newsletter on Apache + PHP hosting. Port of worker/routes/newsletter.js.
// Shared checks live in lib/forms.php; the schema matches shared/forms/newsletter.js.
//
// With Brevo set up in .elpida-data/config.php ('brevo_api_key', 'brevo_list_id', 'brevo_doi_template_id'),
// each address goes to Brevo's double opt-in: Brevo emails a confirmation link and adds the contact
// to the list only after the click. Without that config, or if Brevo refuses, the address is kept in
// .elpida-data/subscribers so no signup is lost.
declare(strict_types=1);
require __DIR__ . '/lib/forms.php';

const CONFIRMED_URL = ALLOWED_ORIGIN . '/εγγραφή-επιβεβαιώθηκε/';

/** Returns null on success, else a short reason for the log (never the address). */
function brevoDoubleOptIn(string $email, array $config): ?string {
    $ch = curl_init('https://api.brevo.com/v3/contacts/doubleOptinConfirmation');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['api-key: ' . $config['brevo_api_key'], 'Content-Type: application/json', 'Accept: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'email' => $email,
            'includeListIds' => [(int) $config['brevo_list_id']],
            'templateId' => (int) $config['brevo_doi_template_id'],
            'redirectionUrl' => CONFIRMED_URL,
        ]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
    ]);
    $raw = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if ($status >= 200 && $status < 300) return null;
    $body = is_string($raw) ? (json_decode($raw, true) ?: []) : [];
    $code = is_string($raw) ? (string) ($body['code'] ?? '') : 'no response';
    if ($code === 'duplicate_parameter') return null; // already a contact: same answer as a new one
    // Brevo's message says why (account not activated, IP not authorised...); addresses are masked out of it.
    $message = substr(preg_replace('/\S+@\S+/', '[email]', (string) ($body['message'] ?? '')), 0, 200);
    return "brevo $status $code $message";
}

handleForm([
    'action' => 'newsletter', // Turnstile action: the token must have been issued for this form
    'fields' => ['email' => 'email', 'consent' => 'checked'],
    'honeypots' => ['nl_ref', 'nl_extra', 'nl_note'],
], function (array $in): void {
    $email = strtolower($in['email']);
    $config = config();
    $hasBrevo = ($config['brevo_api_key'] ?? '') !== '' && ($config['brevo_list_id'] ?? '') !== '' && ($config['brevo_doi_template_id'] ?? '') !== '';
    if ($hasBrevo) {
        $failed = brevoDoubleOptIn($email, $config);
        if ($failed === null) return;
        logError('newsletter: ' . $failed . '; address kept in .elpida-data/subscribers');
    }

    // Kept once as pending; the file name is a hash, so a directory listing shows no addresses.
    $fh = @fopen(dataDir('subscribers') . '/' . hash('sha256', $email) . '.json', 'x');
    if ($fh) {
        fwrite($fh, json_encode(['email' => $email, 'consentAt' => gmdate('c'), 'status' => 'pending']));
        fclose($fh);
    }
    // same answer for new and known addresses: no address enumeration
});
