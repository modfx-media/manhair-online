import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
  Payload,
} from "payload";
import { revalidatePath, revalidateTag } from "next/cache";
import { normalizeCmsPath, publicPathFromCms } from "@/lib/cms/path";

type CMSDocLike = { path?: unknown; slug?: unknown } | null | undefined;

export const SITEMAP_PATHS = ["/sitemap/", "/sitemap.xml"] as const;
export const BLOG_PATHS = ["/blog/", ...SITEMAP_PATHS] as const;

function publicPathsForDoc(doc: CMSDocLike): string[] {
  const fromPath = normalizeCmsPath(doc?.path);
  if (fromPath) return [publicPathFromCms(fromPath)];
  if (typeof doc?.slug === "string" && doc.slug.trim()) {
    const slugPath = normalizeCmsPath(`/${doc.slug.trim()}`);
    if (slugPath) return [publicPathFromCms(slugPath)];
  }
  return [];
}

function attempt(payload: Payload | undefined, label: string, run: () => void) {
  try {
    run();
  } catch (error) {
    payload?.logger.error(`[cms revalidate] ${label} failed: ${String(error)}`);
  }
}

function purge(
  payload: Payload | undefined,
  collectionTag: string | null,
  paths: string[],
) {
  attempt(payload, "tag cms", () => revalidateTag("cms", "max"));
  if (collectionTag) {
    attempt(payload, `tag ${collectionTag}`, () => revalidateTag(collectionTag, "max"));
  }
  for (const path of new Set(paths)) {
    attempt(payload, `path ${path}`, () => revalidatePath(path));
  }
}

/**
 * Current and previous public paths are both purged, so a renamed or
 * unpublished doc stops serving its old URL. Extra paths are listing pages
 * that show the doc.
 */
export function cmsAfterChange(
  collectionTag: string,
  extraPaths: readonly string[] = [],
): CollectionAfterChangeHook {
  return ({ doc, previousDoc, req: { context, payload } }) => {
    if (context?.disableRevalidate) return doc;
    purge(payload, collectionTag, [
      ...publicPathsForDoc(doc as CMSDocLike),
      ...publicPathsForDoc(previousDoc as CMSDocLike),
      ...extraPaths,
    ]);
    return doc;
  };
}

export function cmsAfterDelete(
  collectionTag: string,
  extraPaths: readonly string[] = [],
): CollectionAfterDeleteHook {
  return ({ doc, req: { context, payload } }) => {
    if (context?.disableRevalidate) return doc;
    purge(payload, collectionTag, [...publicPathsForDoc(doc as CMSDocLike), ...extraPaths]);
    return doc;
  };
}

export const revalidateGlobal: GlobalAfterChangeHook = ({ doc, req: { context, payload } }) => {
  if (context?.disableRevalidate) return doc;
  attempt(payload, "tag cms", () => revalidateTag("cms", "max"));
  attempt(payload, "layout /", () => revalidatePath("/", "layout"));
  return doc;
};
