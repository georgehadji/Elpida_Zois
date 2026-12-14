// Repository for newsletter subscribers. Routes call this, never KV directly,
// so the storage (KV today, D1 or a mailing-list API later) can change in one place.

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function subscriberRepository(kv) {
  return {
    /** Stores the address as pending once. Keys are hashes, so KV listings don't expose addresses. */
    async addPending(rawEmail, now = new Date()) {
      const email = rawEmail.trim().toLowerCase();
      const key = `sub:${await sha256(email)}`;
      if (await kv.get(key)) return;
      await kv.put(key, JSON.stringify({ email, consentAt: now.toISOString(), status: 'pending' }));
    },
  };
}
