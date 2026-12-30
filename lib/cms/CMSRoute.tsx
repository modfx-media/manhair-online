import { queryRoutedContentByPath } from "./queries";
import { hasRenderableCMSContent, RenderRoutedContent } from "./RenderRoutedContent";
import { serveUncachedFallback } from "./safe";

export async function CMSRoute({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  let routed;
  try {
    routed = await queryRoutedContentByPath(path);
  } catch (error) {
    console.error("[cms]", error);
    return serveUncachedFallback(children);
  }

  if (!routed || !hasRenderableCMSContent(routed.doc)) {
    return children;
  }

  return <RenderRoutedContent doc={routed.doc} collection={routed.collection} />;
}
