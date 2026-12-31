import assert from "node:assert/strict";
import { test } from "node:test";
import { ORANGE_COUNTY_POSTS } from "../../lib/orange-county-posts";
import { POSTS } from "../../lib/posts";

const WRONG_MARKET = /Atlanta|Jacksonville|Florida|Georgia/i;

test("Orange County rewrites cover every relocated blog", () => {
  assert.equal(ORANGE_COUNTY_POSTS.length, 20);
  for (const post of ORANGE_COUNTY_POSTS) {
    assert.doesNotMatch(post.title, WRONG_MARKET, post.slug);
    assert.doesNotMatch(post.heading, WRONG_MARKET, post.slug);
    assert.doesNotMatch(post.excerpt, WRONG_MARKET, post.slug);
    assert.doesNotMatch(post.description, WRONG_MARKET, post.slug);
    assert.doesNotMatch(post.bodyHtml, WRONG_MARKET, post.slug);
    assert.match(
      `${post.title} ${post.heading} ${post.excerpt} ${post.bodyHtml}`,
      /Orange County/,
      post.slug,
    );
  }
});

test("static inventory uses the Orange County rewrite", () => {
  const rewritten = POSTS.filter((post) =>
    ORANGE_COUNTY_POSTS.some((entry) => entry.slug === post.slug),
  );
  assert.equal(rewritten.length, 6);
  for (const post of rewritten) {
    assert.doesNotMatch(post.title, WRONG_MARKET, post.slug);
    assert.doesNotMatch(post.heading ?? "", WRONG_MARKET, post.slug);
    assert.doesNotMatch(post.bodyHtml ?? "", WRONG_MARKET, post.slug);
  }
});
