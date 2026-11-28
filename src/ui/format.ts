export function formatTimeMs(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const mins = Math.floor(safe / 60_000);
  const secs = Math.floor((safe % 60_000) / 1000);
  const centis = Math.floor((safe % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function formatDeltaMs(ms: number): string {
  const sign = ms <= 0 ? '-' : '+';
  const absSec = Math.abs(ms) / 1000;
  return `${sign}${absSec.toFixed(2)}s`;
}
