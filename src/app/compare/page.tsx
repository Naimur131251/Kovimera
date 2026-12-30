"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Comparison } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { ComparisonCard, completeExploreMissionTask } from "@/components/compare-card";
import { EmptyState, ErrorState, Loading, PageHeader, SectionLabel, primaryBtn } from "@/components/ui";

export default function ComparePage() {
  const [items, setItems] = useState<Comparison[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .comparisons()
      .then((list) => {
        setItems(list);
        setError("");
      })
      .catch((e: unknown) => {
        setItems([]);
        setError(e instanceof ApiError ? e.message : "Could not load comparisons.");
      });
  }, []);

  useEffect(() => {
    load();
    completeExploreMissionTask();
  }, [load]);

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <PageHeader
          title="Compare"
          subtitle="“Which one should I choose?” — answered with a clear decision table, not hype."
        />
        <div className="mt-5">
          {items === null ? (
            <Loading label="Loading comparisons…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setItems(null); load(); }} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No comparisons yet"
              body="Decision guides are on the way. Meanwhile, your next lesson is waiting."
              action={
                <Link href="/learn" className={primaryBtn}>
                  Continue learning <Icon name="arrowRight" size={16} />
                </Link>
              }
            />
          ) : (
            <>
              <SectionLabel>Decision guides</SectionLabel>
              <div className="mt-2.5 grid gap-3.5 sm:grid-cols-2">
                {items.map((item) => (
                  <ComparisonCard key={item.slug} item={item} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
