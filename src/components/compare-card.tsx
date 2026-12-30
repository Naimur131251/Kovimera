"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import type { Comparison } from "@/lib/types";
import { Icon } from "./icons";
import { Chip } from "./ui";

/** Visiting Compare completes today's "explore" mission task, if it is open. */
export function completeExploreMissionTask() {
  api
    .mission()
    .then((mission) => {
      const task = mission.tasks.find(
        (t) =>
          !t.done &&
          (t.href.includes("/compare") ||
            /explore|compare/i.test(t.id) ||
            /explore|compare/i.test(t.label)),
      );
      if (task) return api.completeMissionTask(task.id);
      return undefined;
    })
    .catch(() => undefined);
}

export function ComparisonCard({ item }: { item: Comparison }) {
  return (
    <Link
      href={`/compare/${item.slug}`}
      className="block overflow-hidden rounded-[20px] border border-line bg-card transition hover:border-teal/45 active:scale-[0.99]"
    >
      <span className="grid grid-cols-2 text-center">
        <span className="bg-teal/15 px-3 py-4">
          <span className="block break-words text-[16px] leading-snug font-extrabold text-teal">{item.a}</span>
        </span>
        <span className="relative bg-gold/15 px-3 py-4">
          <span className="absolute -left-3.5 top-1/2 z-10 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full border-2 border-card bg-navy text-[10px] font-extrabold text-ink">
            VS
          </span>
          <span className="block break-words text-[16px] leading-snug font-extrabold text-gold">{item.b}</span>
        </span>
      </span>
      <span className="block p-4">
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1 text-[15px] font-extrabold leading-snug">{item.title}</span>
          {item.tag && <Chip tone="grey">{item.tag}</Chip>}
        </span>
        {item.summary && (
          <span className="mt-1 line-clamp-2 block text-[13px] leading-relaxed text-muted">
            {item.summary}
          </span>
        )}
        <span className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-extrabold text-teal">
          See the decision table <Icon name="arrowRight" size={15} />
        </span>
      </span>
    </Link>
  );
}

