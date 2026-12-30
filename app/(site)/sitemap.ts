import type { MetadataRoute } from "next";
import { PAGES } from "@/lib/pages";
import { POSTS } from "@/lib/posts";
import { SITE } from "@/lib/site";
import { SERVICES } from "@/lib/seo/services";
import { CONDITIONS } from "@/lib/seo/conditions";
import { TIER1_CITIES, TIER2_CITIES } from "@/lib/seo/cities";
import { queryCMSSitemapEntries } from "@/lib/cms/queries";
import { normalizeCmsPath } from "@/lib/cms/path";


export const revalidate = 3600;

/** Must match the Disallow list in app/robots.ts. These stay out of the sitemap. */
const ROBOTS_DISALLOW = [
  "/landing-page",
  "/booking",
  "/video-call",
  "/hair-preview",
  "/admin",
  "/wp-admin",
  "/wp-login.php",
];

function blockedFromSitemap(publicPath: string): boolean {
  const normalized = publicPath.replace(/\/+$/, "") || "/";
  return ROBOTS_DISALLOW.some(
    (blocked) => normalized === blocked || normalized.startsWith(`${blocked}/`),
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const items: MetadataRoute.Sitemap = [];
  // A failed CMS read throws at request time so Next keeps the previous sitemap
  // instead of caching one that dropped CMS URLs or exclusion rules.
  const cms = await queryCMSSitemapEntries();
  const cmsByPath = new Map(cms.map((entry) => [entry.path, entry]));
  const seenPaths = new Set<string>();

  const push = (publicPath: string, canonical: string, extra: Partial<MetadataRoute.Sitemap[number]>) => {
    if (blockedFromSitemap(publicPath)) return;
    const cmsPath = normalizeCmsPath(publicPath);
    if (cmsPath && seenPaths.has(cmsPath)) return;
    if (cmsPath) seenPaths.add(cmsPath);
    const cmsEntry = cmsPath ? cmsByPath.get(cmsPath) : undefined;
    if (cmsEntry?.noIndex || cmsEntry?.excludeFromSitemap) return;
    items.push({
      url: canonical,
      lastModified: cmsEntry?.lastModified ? new Date(cmsEntry.lastModified) : extra.lastModified ?? now,
      changeFrequency: extra.changeFrequency,
      priority: extra.priority,
    });
  };

  push("/memberships/", `${SITE.origin}/memberships/`, {
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.8,
  });

  for (const p of PAGES) {
    if (p.path === "/landing-page/" || p.path === "/booking/" || p.path === "/video-call/") continue;
    push(p.path, p.canonical, {
      lastModified: now,
      changeFrequency: p.isCategory ? "monthly" : "yearly",
      priority: p.path === "/" ? 1 : 0.7,
    });
  }
  for (const post of POSTS) {
    push(post.path, post.canonical ?? `${SITE.origin}${post.path}`, {
      lastModified: post.dateModified ? new Date(post.dateModified) : now,
      changeFrequency: "yearly",
      priority: 0.6,
    });
  }
  for (const entry of cms) {
    if (seenPaths.has(entry.path)) continue;
    if (entry.noIndex || entry.excludeFromSitemap) continue;
    // CMS-only top-level posts (single segment) not present in the static inventory.
    if (entry.path === "/" || entry.path.slice(1).includes("/")) continue;
    push(entry.path, `${SITE.origin}${entry.path}/`, {
      lastModified: entry.lastModified ? new Date(entry.lastModified) : now,
      changeFrequency: "yearly",
      priority: 0.6,
    });
  }
  for (const service of SERVICES) {
    const path =
      service.slug === "mens-hair-replacement-systems"
        ? "/mens-hair-replacement-systems/"
        : `/services/${service.slug}/`;
    push(path, `${SITE.origin}${path}`, {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }
  for (const condition of CONDITIONS) {
    const path = `/hair-loss/${condition.slug}/`;
    push(path, `${SITE.origin}${path}`, {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }
  for (const city of TIER1_CITIES) {
    const cityPath = `/locations/${city.slug}/`;
    push(cityPath, `${SITE.origin}${cityPath}`, {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    });
    for (const service of SERVICES) {
      const path = `/locations/${city.slug}/${service.slug}/`;
      push(path, `${SITE.origin}${path}`, {
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
  }
  for (const city of TIER2_CITIES) {
    const path = `/locations/${city.slug}/`;
    push(path, `${SITE.origin}${path}`, {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }
  push("/sitemap/", `${SITE.origin}/sitemap/`, {
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.5,
  });

  return items;
}
