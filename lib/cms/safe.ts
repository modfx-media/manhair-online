import { connection } from "next/server";

export function isProductionBuild(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

/**
 * Return a designed fallback without writing it into the ISR cache.
 * `next build` still prerenders the fallback so an unreachable database
 * does not fail the build. Those prerendered pages refresh on the route's
 * normal revalidate window and on the CMS revalidation hooks. A request-time
 * fallback calls `connection()` first, so the response is not stored and an
 * ISR regeneration that hits this path fails instead of replacing the last
 * good page.
 */
export async function serveUncachedFallback<T>(fallback: T): Promise<T> {
  if (!isProductionBuild()) {
    await connection();
  }
  return fallback;
}

export async function withCMS<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    console.error("[cms]", error);
    return serveUncachedFallback(fallback);
  }
}
