import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fetchLiveGoogleReviews } from "../../lib/google-reviews";
import { serveUncachedFallback, withCMS } from "../../lib/cms/safe";

test("a failed CMS read returns the fallback during next build", async () => {
  const previous = process.env.NEXT_PHASE;
  process.env.NEXT_PHASE = "phase-production-build";
  try {
    const result = await withCMS(async () => {
      throw new Error("database unreachable");
    }, "designed-fallback");
    assert.equal(result, "designed-fallback");
  } finally {
    if (previous === undefined) delete process.env.NEXT_PHASE;
    else process.env.NEXT_PHASE = previous;
  }
});

test("a request-time fallback calls connection before returning", async () => {
  const previous = process.env.NEXT_PHASE;
  delete process.env.NEXT_PHASE;
  try {
    await assert.rejects(() => serveUncachedFallback("designed-fallback"));
  } finally {
    if (previous === undefined) delete process.env.NEXT_PHASE;
    else process.env.NEXT_PHASE = previous;
  }

  const source = readFileSync(new URL("../../lib/cms/safe.ts", import.meta.url), "utf8");
  const fallbackFn = source.slice(source.indexOf("export async function serveUncachedFallback"));
  const connectionAt = fallbackFn.indexOf("await connection()");
  const returnAt = fallbackFn.indexOf("return fallback");
  assert.ok(connectionAt >= 0, "fallback path must call connection()");
  assert.ok(returnAt > connectionAt, "connection() must run before the fallback is returned");
});

test("public CMS readers rethrow outside the production build", () => {
  const source = readFileSync(new URL("../../lib/cms/queries.ts", import.meta.url), "utf8");
  assert.match(source, /if \(isProductionBuild\(\)\)/);
  assert.match(source, /throw error/);
  assert.doesNotMatch(
    source,
    /return withCMS\(\(\) => cachedRoutedDoc/,
  );
});

test("sitemap uses the strict CMS reader", () => {
  const source = readFileSync(new URL("../../app/(site)/sitemap.ts", import.meta.url), "utf8");
  assert.match(source, /queryCMSSitemapEntries\(\)/);
  assert.doesNotMatch(source, /catch/);
});

test("a failed Places read throws instead of returning the static count", async () => {
  const previousKey = process.env.GOOGLE_PLACES_API_KEY;
  const previousPlace = process.env.GOOGLE_PLACE_ID;
  const previousFetch = globalThis.fetch;
  process.env.GOOGLE_PLACES_API_KEY = "test-key";
  process.env.GOOGLE_PLACE_ID = "test-place";
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: { message: "places unavailable" } }), {
      status: 503,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;

  try {
    await assert.rejects(() => fetchLiveGoogleReviews(), /places unavailable/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY;
    else process.env.GOOGLE_PLACES_API_KEY = previousKey;
    if (previousPlace === undefined) delete process.env.GOOGLE_PLACE_ID;
    else process.env.GOOGLE_PLACE_ID = previousPlace;
  }
});

test("a Places response without a review count throws", async () => {
  const previousKey = process.env.GOOGLE_PLACES_API_KEY;
  const previousPlace = process.env.GOOGLE_PLACE_ID;
  const previousFetch = globalThis.fetch;
  process.env.GOOGLE_PLACES_API_KEY = "test-key";
  process.env.GOOGLE_PLACE_ID = "test-place";
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ rating: 5, reviews: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;

  try {
    await assert.rejects(() => fetchLiveGoogleReviews(), /review count/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY;
    else process.env.GOOGLE_PLACES_API_KEY = previousKey;
    if (previousPlace === undefined) delete process.env.GOOGLE_PLACE_ID;
    else process.env.GOOGLE_PLACE_ID = previousPlace;
  }
});
