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

/** One MIME part, base64 so any byte and any line ending survives the trip. */
function mimePart(string $headers, string $data): string {
    return $headers . "\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($data)) . "\r\n";
}

handleForm([
    'action' => 'contact',
    'fields' => ['name' => 'line', 'email' => 'email', 'message' => 'text'],
    'honeypots' => ['c_ref', 'c_extra', 'c_note'],
    // Up to 3 documents, 5 MB each, 10 MB together (the email grows by a third in base64).
    // Matches data-max-* on the file input in src/pages/επικοινωνία.astro.
    'files' => ['name' => 'attachments', 'max' => 3, 'maxBytes' => 5 << 20, 'maxTotal' => 10 << 20],
], function (array $in, array $files): void {
    $to = (string) (config()['contact_to'] ?? '');
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) throw new RuntimeException('contact_to missing'); // fail closed

    // name and email were checked for line breaks, so they are safe in headers.
    $subject = mimeHeader('Μήνυμα από τη φόρμα: ' . $in['name']);
    $names = array_column($files, 'name');
    $text = "Όνομα: {$in['name']}\nEmail: {$in['email']}\nΏρα: " . gmdate('Y-m-d H:i') . " UTC\n"
          . ($names ? 'Συνημμένα: ' . implode(', ', $names) . "\n" : '') . "\n"
          . str_replace(["\r\n", "\r"], "\n", $in['message'])
          . "\n\n--\nΣτάλθηκε από τη φόρμα επικοινωνίας του elpidazois.com. Πατήστε «Απάντηση» για να απαντήσετε.\n";

    $boundary = '=_elpida_' . bin2hex(random_bytes(12));
    $body = "--$boundary\r\n" . mimePart('Content-Type: text/plain; charset=UTF-8', $text);
    foreach ($files as $file) {
        // ASCII name for old mail clients, the real (Greek) name per RFC 2231 for the rest.
        $ascii = preg_replace('/[^A-Za-z0-9._-]/', '_', $file['name']);
        $body .= "--$boundary\r\n" . mimePart(
            "Content-Type: {$file['type']}; name=\"$ascii\"\r\n"
            . "Content-Disposition: attachment; filename=\"$ascii\"; filename*=UTF-8''" . rawurlencode($file['name']),
            (string) file_get_contents($file['path'])
        );
    }
    $body .= "--$boundary--\r\n";

    $headers = [
        'From' => mimeHeader('Ελπίδα Ζωής — φόρμα') . ' <' . SENDER . '>',
        'Reply-To' => $in['email'],
        'MIME-Version' => '1.0',
        'Content-Type' => "multipart/mixed; boundary=\"$boundary\"",
    ];
    // Headers as one string: mail() takes an array only from PHP 7.2.
    $headerLines = [];
    foreach ($headers as $name => $value) $headerLines[] = "$name: $value";
    if (mail($to, $subject, $body, implode("\r\n", $headerLines), '-f' . SENDER)) return;

    // Mail refused: keep the message and its files in .elpida-data/messages (deny-all) so nothing is lost.
    // The sender still sees success (it is kept); a write failure throws and they see the error instead.
    $dir = dataDir('messages');
    $id = gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4));
    foreach ($files as $i => $file) {
        // Stored name from the allow-list extension only, never the sender's file name.
        if (!move_uploaded_file($file['path'], "$dir/$id-$i.{$file['ext']}")) throw new RuntimeException('mail() failed and a file could not be saved');
    }
    if (file_put_contents("$dir/$id.json", json_encode($in + ['files' => $names, 'at' => gmdate('c')], JSON_UNESCAPED_UNICODE)) === false) {
        throw new RuntimeException('mail() failed and the message could not be saved');
    }
    logError('contact: mail() failed; message saved in .elpida-data/messages');
});
