<?php
// POST /api/contact: the contact form on «Επικοινωνία». Emails each message to the address in
// .elpida-data/config.php ('contact_to'), so no address sits in the repository or the page.
// Schema matches shared/forms/contact.js; shared checks live in lib/forms.php.
declare(strict_types=1);
require __DIR__ . '/lib/forms.php';

const SENDER = 'no-reply@elpidazois.com'; // on our own domain, so receiving servers accept it

/** RFC 2047 for non-ASCII header text (Greek names and subjects). */
function mimeHeader(string $text): string {
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
}

handleForm([
    'action' => 'contact',
    'fields' => ['name' => 'line', 'email' => 'email', 'message' => 'text'],
    'honeypots' => ['c_ref', 'c_extra', 'c_note'],
], function (array $in): void {
    $to = (string) (config()['contact_to'] ?? '');
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) throw new RuntimeException('contact_to missing'); // fail closed

    // name and email were checked for line breaks, so they are safe in headers.
    $subject = mimeHeader('Μήνυμα από τη φόρμα: ' . $in['name']);
    $body = "Όνομα: {$in['name']}\nEmail: {$in['email']}\nΏρα: " . gmdate('Y-m-d H:i') . " UTC\n\n"
          . str_replace(["\r\n", "\r"], "\n", $in['message'])
          . "\n\n--\nΣτάλθηκε από τη φόρμα επικοινωνίας του elpidazois.com. Πατήστε «Απάντηση» για να απαντήσετε.\n";
    $headers = [
        'From' => mimeHeader('Ελπίδα Ζωής — φόρμα') . ' <' . SENDER . '>',
        'Reply-To' => $in['email'],
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => '8bit',
    ];
    if (mail($to, $subject, $body, $headers, '-f' . SENDER)) return;

    // Mail refused: keep the message in .elpida-data/messages so it is not lost. The sender still
    // sees success (the message is kept); a write failure throws and they see the error instead.
    $file = dataDir('messages') . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.json';
    if (file_put_contents($file, json_encode($in + ['at' => gmdate('c')], JSON_UNESCAPED_UNICODE)) === false) {
        throw new RuntimeException('mail() failed and the message could not be saved');
    }
    error_log('contact: mail() failed; message saved in .elpida-data/messages');
});
