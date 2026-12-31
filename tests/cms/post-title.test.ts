import assert from "node:assert/strict";
import { test } from "node:test";
import { postDisplayTitle } from "../../lib/cms/post-title";

test("blog cards use the heading when it is present", () => {
  assert.equal(
    postDisplayTitle(
      "Hair Restoration for Men in Orange County vs. Hair Systems",
      "Hair Restoration Options for Orange County Men",
    ),
    "Hair Restoration for Men in Orange County vs. Hair Systems",
  );
});

test("blog cards fall back to the title when heading is empty", () => {
  assert.equal(
    postDisplayTitle("", "Hair Restoration for Men in Orange County vs. Hair Systems"),
    "Hair Restoration for Men in Orange County vs. Hair Systems",
  );
  assert.equal(
    postDisplayTitle(
      "   ",
      "How Orange County Men Keep Hair Systems Secure During Holiday Travel",
    ),
    "How Orange County Men Keep Hair Systems Secure During Holiday Travel",
  );
  assert.equal(
    postDisplayTitle(
      null,
      "Understanding Human Hair Systems for Orange County’s Active Men",
    ),
    "Understanding Human Hair Systems for Orange County’s Active Men",
  );
});
