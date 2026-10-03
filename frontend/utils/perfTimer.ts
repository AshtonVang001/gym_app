// Development-only timing utility for scan performance profiling.
// Each timer is keyed by scanId so logs from concurrent scans don't mix.

export function createPerfTimer(scanId: string) {
  const start = Date.now();
  let checkpoint = start;

  function mark(stage: string, extra?: Record<string, unknown>) {
    const now = Date.now();
    const stepMs = now - checkpoint;
    const totalMs = now - start;
    checkpoint = now;

    const extraStr = extra
      ? " | " +
        Object.entries(extra)
          .map(([k, v]) => `${k}=${v}`)
          .join(" ")
      : "";

    console.log(
      `[scan:${scanId}] ${stage}: ${stepMs}ms (Σ${totalMs}ms)${extraStr}`,
    );
  }

  function done(extra?: Record<string, unknown>) {
    const totalMs = Date.now() - start;
    const extraStr = extra
      ? " | " +
        Object.entries(extra)
          .map(([k, v]) => `${k}=${v}`)
          .join(" ")
      : "";
    console.log(`[scan:${scanId}] ── TOTAL CLIENT: ${totalMs}ms ──${extraStr}`);
  }

  return { mark, done, scanId, startMs: start };
}

export type PerfTimer = ReturnType<typeof createPerfTimer>;
