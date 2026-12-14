// Same-origin form POST with a timeout. Returns the HTTP status; throws on network failure.
export async function postForm(url, data, { timeout = 15_000 } = {}) {
  const res = await fetch(url, {
    method: 'POST',
    body: data,
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
    redirect: 'error',
    signal: AbortSignal.timeout(timeout),
  });
  return res.status;
}
