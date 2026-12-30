"use client";

import { use } from "react";
import { TechTopicView } from "@/components/tech-topic";

/**
 * Same topic flow for tracks staff create later in the Content Panel
 * (e.g. /tech/css/[slug]). The static /tech/html/[slug] route wins for HTML.
 */
export default function TechTopicPage({
  params,
}: {
  params: Promise<{ track: string; slug: string }>;
}) {
  const { track, slug } = use(params);
  return <TechTopicView trackSlug={track} slug={slug} />;
}
