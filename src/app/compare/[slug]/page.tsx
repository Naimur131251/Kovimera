"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { ComparisonDetail } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { completeExploreMissionTask } from "@/components/compare-card";
import { Chip, ErrorState, Loading, PageHeader, SectionLabel, primaryBtn } from "@/components/ui";

export default function ComparisonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [item, setItem] = useState<ComparisonDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .comparison(slug)
      .then((data) => {
        setItem(data);
        setError("");
      })
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError
            ? e.status === 404
              ? "We couldn't find that comparison."
              : e.message
            : "Could not load this comparison.",
        ),
      );
  }, [slug]);

  useEffect(() => {
    load();
    completeExploreMissionTask();
  }, [load]);

  return (
    <AppShell wide>
      <div className="fade-up">
        {item === null && !error ? (
          <Loading label="Loading comparison…" />
        ) : error ? (
          <>
            <PageHeader title="Compare" backHref="/compare" />
            <div className="mt-5">
              <ErrorState message={error} onRetry={() => { setError(""); load(); }} />
            </div>
          </>
        ) : item ? (
          <>
            <PageHeader title={item.title} backHref="/compare" />
            {item.tag && (
              <div className="mt-2.5">
                <Chip tone="grey">{item.tag}</Chip>
              </div>
            )}
            {(item.intro || item.summary) && (
              <p className="mt-3 text-[14.5px] leading-[1.65] text-[#d7e4f5]">
                {item.intro || item.summary}
              </p>
            )}

            {/* A vs B header */}
            <div className="mt-5 grid grid-cols-2 overflow-hidden rounded-[20px] border border-line text-center">
              <div className="bg-teal/15 px-3 py-4">
                <p className="break-words text-[18px] leading-snug font-extrabold text-teal">{item.a}</p>
              </div>
              <div className="relative bg-gold/15 px-3 py-4">
                <span className="absolute -left-3.5 top-1/2 z-10 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full border-2 border-card bg-navy text-[10px] font-extrabold">
                  VS
                </span>
                <p className="break-words text-[18px] leading-snug font-extrabold text-gold">{item.b}</p>
              </div>
            </div>

            {/* Decision table */}
            {item.rows.length > 0 && (
              <section className="mt-5" aria-label="Decision table">
                <SectionLabel>Side by side</SectionLabel>
                <div className="mt-2.5 overflow-hidden rounded-[20px] border border-line bg-card">
                  <div className="hidden grid-cols-[1fr_1.4fr_1.4fr] gap-3 border-b border-line bg-card-2/60 px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-faint sm:grid">
                    <span>Aspect</span>
                    <span className="text-teal">{item.a}</span>
                    <span className="text-gold">{item.b}</span>
                  </div>
                  {item.rows.map((row, i) => (
                    <div
                      key={`${row.aspect}-${i}`}
                      className="border-b border-line px-4 py-3.5 last:border-b-0 sm:grid sm:grid-cols-[1fr_1.4fr_1.4fr] sm:gap-3"
                    >
                      <p className="text-[13px] font-extrabold uppercase tracking-wide text-faint sm:pt-0.5">
                        {row.aspect}
                      </p>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-[#e2ecfa] sm:mt-0">
                        <b className="text-teal sm:hidden">{item.a}: </b>
                        {row.a}
                      </p>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#e2ecfa] sm:mt-0">
                        <b className="text-gold sm:hidden">{item.b}: </b>
                        {row.b}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Choose A / B */}
            {(item.chooseA.length > 0 || item.chooseB.length > 0) && (
              <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                <ChooseCard title={`Choose ${item.a} if…`} items={item.chooseA} tone="teal" />
                <ChooseCard title={`Choose ${item.b} if…`} items={item.chooseB} tone="gold" />
              </div>
            )}

            {item.verdict && (
              <section
                className="mt-5 rounded-[20px] border border-teal/45 p-5"
                style={{ background: "linear-gradient(140deg,#12315e,#0b3d3a)" }}
                aria-label="Verdict"
              >
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-teal">
                  <Icon name="scale" size={16} /> The verdict
                </p>
                <p className="mt-2 text-[15px] font-semibold leading-[1.65] text-[#e6f4f1]">
                  {item.verdict}
                </p>
              </section>
            )}

            <Link href="/compare" className={`${primaryBtn} mt-6 min-h-12 w-full text-[15px] sm:w-auto`}>
              More comparisons <Icon name="arrowRight" size={16} />
            </Link>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

function ChooseCard({ title, items, tone }: { title: string; items: string[]; tone: "teal" | "gold" }) {
  if (items.length === 0) return null;
  return (
    <section
      className={`rounded-[20px] border bg-card p-5 ${tone === "teal" ? "border-teal/40" : "border-gold/40"}`}
      aria-label={title}
    >
      <h2 className={`text-[15.5px] font-extrabold ${tone === "teal" ? "text-teal" : "text-gold"}`}>
        {title}
      </h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((line, i) => (
          <li key={i} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-[#e2ecfa]">
            <span
              className={`mt-0.5 grid h-[21px] w-[21px] shrink-0 place-items-center rounded-full ${
                tone === "teal" ? "bg-teal text-[#03211c]" : "bg-gold text-[#2b1a00]"
              }`}
            >
              <Icon name="check" size={12} className="[stroke-width:3.4]" />
            </span>
            {line}
          </li>
        ))}
      </ul>
    </section>
  );
}
