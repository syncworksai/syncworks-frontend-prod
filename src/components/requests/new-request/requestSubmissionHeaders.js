// The caller owns an account/mount-scoped ref. Keep private content in memory
// only. Preserve the current uncertain-response block, even with a key.
export function requestSubmissionHeaders(attempt, payload, createKey = () => globalThis.crypto?.randomUUID?.()) {
  const fingerprint = JSON.stringify(payload);
  if (!attempt.current || attempt.current.fingerprint !== fingerprint) {
    attempt.current = { fingerprint, key: createKey() || null };
  }
  const key = attempt.current.key;
  return key ? { headers: { "Idempotency-Key": key } } : undefined;
}
