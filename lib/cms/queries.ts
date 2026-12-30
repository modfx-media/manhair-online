import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getPayload, type Where } from "payload";
import config from "@payload-config";
import { normalizeCmsPath, publicPathFromCms } from "./path";
import { isPublishedAtPublic } from "./publish-date";
import { isProductionBuild, withCMS } from "./safe";

export type RoutedDoc = {
  collection: "pages" | "posts";
  doc: Record<string, unknown>;
};

export type CMSPostSummary = {
  id: string | number;
  slug: string;
  path: string;
  href: string;
  title: string;
  heading: string | null;
  excerpt: string | null;
  category: string | null;
  coverImage: string | null;
  publishedAt: string | null;
};

export type CMSSitemapEntry = {
  path: string;
  lastModified?: string;
  noIndex?: boolean;
  excludeFromSitemap?: boolean;
};

/**
 * Public CMS reads are cached in the Next data cache. Hooks in `collections/`
 * purge the `cms` tag on every save, delete, and global change, so the hour is
 * only a backstop. Inner loaders throw on failure, and a thrown error is never
 * cached. At request time the error propagates so callers can refuse to store
 * fallback HTML. During `next build` the public readers return an empty result
 * so an unreachable database still produces the designed pages.
 */
const CMS_REVALIDATE_SECONDS = 3600;
const CMS_TAG = "cms";
const CMS_PAGE_TAGS = [CMS_TAG, "cms-pages", "cms-posts"];
const CMS_POST_TAGS = [CMS_TAG, "cms-posts"];

function cmsConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET);
}

async function readPublicCMS<T>(read: () => Promise<T>, buildFallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (isProductionBuild()) {
      console.error("[cms]", error);
      return buildFallback;
    }
    throw error;
  }
}

async function findRoutedDoc(path: string, draft: boolean): Promise<RoutedDoc | null> {
  const payload = await getPayload({ config });
  const where: Where = draft
    ? { path: { equals: path } }
    : { and: [{ path: { equals: path } }, { _status: { equals: "published" } }] };
  const readOptions = draft
    ? { draft: true, overrideAccess: true }
    : { draft: false, overrideAccess: false };

  const pages = await payload.find({
    collection: "pages",
    ...readOptions,
    pagination: false,
    limit: 1,
    depth: 1,
    where,
  });
  const page = pages.docs[0];
  if (page) {
    return { collection: "pages" as const, doc: page as unknown as Record<string, unknown> };
  }

  const posts = await payload.find({
    collection: "posts",
    ...readOptions,
    pagination: false,
    limit: 1,
    depth: 1,
    where,
  });
  const post = posts.docs[0];
  if (post) {
    return { collection: "posts" as const, doc: post as unknown as Record<string, unknown> };
  }

  return null;
}

const cachedRoutedDoc = unstable_cache(
  (path: string) => findRoutedDoc(path, false),
  ["cms:routed-doc"],
  { tags: CMS_PAGE_TAGS, revalidate: CMS_REVALIDATE_SECONDS },
);

export async function queryRoutedContentByPath(
  rawPath: string,
  options: { draft?: boolean } = {},
): Promise<RoutedDoc | null> {
  const path = normalizeCmsPath(rawPath);
  if (!path) return null;
  if (!cmsConfigured()) return null;

  if (options.draft) {
    return withCMS(() => findRoutedDoc(path, true), null);
  }
  return readPublicCMS(() => cachedRoutedDoc(path), null);
}

async function findCMSSitemapEntries(): Promise<CMSSitemapEntry[]> {
  const payload = await getPayload({ config });
  const entries: CMSSitemapEntry[] = [];

  for (const collection of ["pages", "posts"] as const) {
    const result = await payload.find({
      collection,
      draft: false,
      overrideAccess: false,
      pagination: false,
      limit: 5000,
      depth: 0,
      select: {
        path: true,
        updatedAt: true,
        sourceUpdatedAt: true,
        meta: true,
      },
      where: { _status: { equals: "published" } },
    });
    for (const doc of result.docs) {
      const record = doc as Record<string, unknown>;
      const path = normalizeCmsPath(record.path);
      if (!path) continue;
      const meta = (record.meta ?? {}) as Record<string, unknown>;
      entries.push({
        path,
        lastModified:
          (typeof record.sourceUpdatedAt === "string" && record.sourceUpdatedAt) ||
          (typeof record.updatedAt === "string" ? record.updatedAt : undefined),
        noIndex: Boolean(meta.noIndex),
        excludeFromSitemap: Boolean(meta.excludeFromSitemap),
      });
    }
  }
  return entries;
}

const cachedCMSSitemapEntries = unstable_cache(
  findCMSSitemapEntries,
  ["cms:sitemap-entries"],
  { tags: CMS_PAGE_TAGS, revalidate: CMS_REVALIDATE_SECONDS },
);

export async function queryCMSSitemapEntries(): Promise<CMSSitemapEntry[]> {
  if (!cmsConfigured()) return [];
  return readPublicCMS(() => cachedCMSSitemapEntries(), []);
}

function toPostSummary(doc: Record<string, unknown>): CMSPostSummary | null {
  const path = normalizeCmsPath(doc.path);
  const slug =
    (typeof doc.slug === "string" && doc.slug.trim()) ||
    (path && path !== "/" ? path.slice(1) : "");
  if (!path || !slug) return null;
  if (!isPublishedAtPublic(doc.publishedAt)) return null;

  const title = typeof doc.title === "string" ? doc.title : slug;
  return {
    id: doc.id as string | number,
    slug,
    path,
    href: publicPathFromCms(path),
    title,
    heading: typeof doc.heading === "string" ? doc.heading : null,
    excerpt: typeof doc.excerpt === "string" ? doc.excerpt : null,
    category: typeof doc.category === "string" ? doc.category : null,
    coverImage: typeof doc.coverImage === "string" ? doc.coverImage : null,
    publishedAt: typeof doc.publishedAt === "string" ? doc.publishedAt : null,
  };
}

async function findPublishedPosts(limit: number): Promise<CMSPostSummary[]> {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: "posts",
    draft: false,
    overrideAccess: false,
    pagination: false,
    limit,
    depth: 0,
    sort: "-publishedAt",
    where: {
      _status: { equals: "published" },
    },
  });
  return result.docs
    .map((doc) => toPostSummary(doc as unknown as Record<string, unknown>))
    .filter((doc): doc is CMSPostSummary => Boolean(doc));
}

const cachedPublishedPosts = unstable_cache(
  findPublishedPosts,
  ["cms:published-posts"],
  { tags: CMS_POST_TAGS, revalidate: CMS_REVALIDATE_SECONDS },
);

/** Public, non-future posts for blog index / generateStaticParams. */
export const queryPublishedPosts = cache(async (
  limit = 100,
): Promise<CMSPostSummary[]> => {
  if (!cmsConfigured()) return [];
  return readPublicCMS(() => cachedPublishedPosts(limit), []);
});

export async function queryPublishedPostSlugs(): Promise<string[]> {
  const posts = await queryPublishedPosts(5000);
  return posts.map((post) => post.slug);
}

async function findPublishedPostBySlug(normalized: string): Promise<CMSPostSummary | null> {
  const payload = await getPayload({ config });
  const path = normalizeCmsPath(`/${normalized}`);
  const result = await payload.find({
    collection: "posts",
    draft: false,
    overrideAccess: false,
    pagination: false,
    limit: 1,
    depth: 0,
    where: {
      and: [
        { _status: { equals: "published" } },
        {
          or: [
            { slug: { equals: normalized } },
            ...(path ? [{ path: { equals: path } }] : []),
          ],
        },
      ],
    },
  });
  const doc = result.docs[0] as unknown as Record<string, unknown> | undefined;
  return doc ? toPostSummary(doc) : null;
}

const cachedPublishedPostBySlug = unstable_cache(
  findPublishedPostBySlug,
  ["cms:published-post-by-slug"],
  { tags: CMS_POST_TAGS, revalidate: CMS_REVALIDATE_SECONDS },
);

export async function queryPublishedPostBySlug(
  slug: string,
): Promise<CMSPostSummary | null> {
  const normalized = slug.trim().replace(/^\/+|\/+$/g, "");
  if (!normalized) return null;
  if (!cmsConfigured()) return null;

  return readPublicCMS(() => cachedPublishedPostBySlug(normalized), null);
}
