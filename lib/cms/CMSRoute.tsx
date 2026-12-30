import { queryRoutedContentByPath } from "./queries";
import { hasRenderableCMSContent, RenderRoutedContent } from "./RenderRoutedContent";

export async function CMSRoute({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  const routed = await queryRoutedContentByPath(path);
  if (!routed || !hasRenderableCMSContent(routed.doc)) {
    return children;
  }

  return <RenderRoutedContent doc={routed.doc} collection={routed.collection} />;
}
