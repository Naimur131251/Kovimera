"use client";

import { use } from "react";
import { TechTopicView } from "@/components/tech-topic";

/** Phase 5: /tech/html/[slug] — Watch → Exam → Cheat Sheet. */
export default function HtmlTopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return <TechTopicView trackSlug="html" slug={slug} />;
}
