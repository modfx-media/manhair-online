/**
 * Public CMS posts that are not in the static `POSTS` inventory.
 *
 * Production reads these from Payload. This list is used only when the
 * database is not configured (local dev and CI), so the blog listing, the
 * article hero, and the OG image can still be checked. When `DATABASE_URL`
 * is set, the CMS row wins and these entries are ignored.
 *
 * Orange County rewrites supply the public title, excerpt, and body for
 * posts that were originally published with Atlanta or Jacksonville copy.
 */

import { POSTS } from "@/lib/posts";
import { ORANGE_COUNTY_POSTS } from "@/lib/orange-county-posts";

export type SupplementalPost = {
  slug: string;
  title: string;
  heading: string;
  excerpt: string;
  description: string;
  bodyHtml: string;
  category: string | null;
  publishedAt: string;
  /** Local or remote cover. Omitted posts use the shared cover map. */
  coverImage?: string | null;
};

const STATIC_SLUGS = new Set(POSTS.map((post) => post.slug));

export const SUPPLEMENTAL_POSTS: SupplementalPost[] = ORANGE_COUNTY_POSTS.filter(
  (post) => !STATIC_SLUGS.has(post.slug),
).map((post) => ({
  slug: post.slug,
  title: post.title,
  heading: post.heading,
  excerpt: post.excerpt,
  description: post.description,
  bodyHtml: post.bodyHtml,
  category: post.category,
  publishedAt: post.datePublished,
}));

const BY_SLUG = new Map(SUPPLEMENTAL_POSTS.map((post) => [post.slug, post]));

export function cmsDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET);
}

export function getSupplementalPost(slug: string): SupplementalPost | undefined {
  if (cmsDatabaseConfigured()) return undefined;
  return BY_SLUG.get(slug);
}
