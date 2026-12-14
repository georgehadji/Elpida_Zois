<?php
// POST /api/newsletter on Apache + PHP hosting. Port of worker/routes/newsletter.js.
// Shared checks live in lib/forms.php; the schema matches shared/forms/newsletter.js.
declare(strict_types=1);
require __DIR__ . '/lib/forms.php';

handleForm([
    'action' => 'newsletter', // Turnstile action: the token must have been issued for this form
    'fields' => ['email' => 'email', 'consent' => 'checked'],
    'honeypots' => ['nl_ref', 'nl_extra', 'nl_note'],
], function (array $in): void {
    // Stored once as pending; the file name is a hash, so a directory listing shows no addresses.
    // shortcut: no confirmation email yet; add double opt-in (signed link, 48 h) before sending anything.
    $email = strtolower($in['email']);
    $fh = @fopen(dataDir('subscribers') . '/' . hash('sha256', $email) . '.json', 'x');
    if ($fh) {
        fwrite($fh, json_encode(['email' => $email, 'consentAt' => gmdate('c'), 'status' => 'pending']));
        fclose($fh);
    }
    // same answer for new and known addresses: no address enumeration
});
