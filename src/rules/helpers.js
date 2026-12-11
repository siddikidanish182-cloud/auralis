/** Shape returned by every rule check. score: 0..1, or null when not measurable. */
export const result = (score, message, evidence = []) => ({
  score: score === null ? null : Math.max(0, Math.min(1, score)),
  message,
  evidence: evidence.filter(Boolean).map((e) => String(e).slice(0, 180)).slice(0, 6),
});

export const pct = (n) => `${Math.round(n * 100)}%`;

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
