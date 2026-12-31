/**
 * Card and listing title for a blog post.
 * CMS heading is optional and may be stored as "" instead of null.
 * Empty headings must fall back to the post title, matching the article page.
 */
export function postDisplayTitle(
  heading: string | null | undefined,
  title: string,
): string {
  const fromHeading = heading?.trim();
  if (fromHeading) return fromHeading;
  const fromTitle = title.trim();
  return fromTitle || title;
}
