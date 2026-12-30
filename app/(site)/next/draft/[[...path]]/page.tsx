import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { LivePreviewListener } from "@/lib/cms/LivePreviewListener";
import { normalizeCmsPath, publicPathFromCms } from "@/lib/cms/path";
import { queryRoutedContentByPath } from "@/lib/cms/queries";
import { hasRenderableCMSContent, RenderRoutedContent } from "@/lib/cms/RenderRoutedContent";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function publicUrlWithDraftOff(publicPath: string, query: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === "cms_draft") continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) params.append(key, item);
    }
  }
  params.set("cms_draft", "off");
  return `${publicPath}?${params.toString()}`;
}

export default async function DraftPreviewPage({ params, searchParams }: Props) {
  const { path = [] } = await params;
  const cmsPath = normalizeCmsPath(`/${path.join("/")}`) ?? "/";
  const offUrl = publicUrlWithDraftOff(publicPathFromCms(cmsPath), await searchParams);

  const draft = await draftMode();
  if (!draft.isEnabled) redirect(offUrl);

  const routed = await queryRoutedContentByPath(cmsPath, { draft: true });
  if (!routed || !hasRenderableCMSContent(routed.doc)) redirect(offUrl);

  return (
    <>
      <LivePreviewListener />
      <RenderRoutedContent doc={routed.doc} collection={routed.collection} />
    </>
  );
}
