// Same-origin form POST with a timeout. Returns the HTTP status; throws on network failure.
// onProgress(fraction 0..1) switches to XMLHttpRequest: fetch() cannot report upload progress.
export async function postForm(url, data, { timeout = 15_000, onProgress } = {}) {
  if (onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.timeout = timeout;
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      xhr.onload = () => resolve(xhr.status);
      xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error('network'));
      xhr.send(data);
    });
  }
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
