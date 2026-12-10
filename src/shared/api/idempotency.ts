/** A fresh key per logical command; reuse the same key when retrying that command. */
export function newIdempotencyKey() {
  return crypto.randomUUID();
}

export function idempotencyHeaders(key: string = newIdempotencyKey()) {
  return { "Idempotency-Key": key };
}
