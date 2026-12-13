/**
 * Server-only timing for Railway logs (LIC-232).
 * Grep: `[v4-timing]`
 */

export async function timed<T>(
  label: string,
  work: () => Promise<T>,
): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    const ms = Math.round(performance.now() - start);
    console.info(`[v4-timing] ${label}: ${ms}ms`);
  }
}
