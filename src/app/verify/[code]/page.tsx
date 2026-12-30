"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { errorMessage, phase3, type Certificate } from "@/lib/phase3";
import { config } from "@/lib/config";
import { Icon, VerifiedBadge } from "@/components/icons";
import { Avatar, Chip, ErrorState, Loading, Logo, ghostBtn, primaryBtn } from "@/components/ui";

export default function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [valid, setValid] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    phase3
      .verifyCertificate(code)
      .then((res) => {
        setError("");
        setCertificate(res.certificate);
        setValid(res.valid);
      })
      .catch((e: unknown) =>
        setError(
          errorMessage(
            e,
            "We could not find a certificate with this code. Check the code and try again.",
          ),
        ),
      );
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  const learner = certificate?.learner;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <header className="no-print flex items-center gap-3">
        <Link href="/" aria-label={`${config.name} home`}>
          <Logo size={40} withWordmark />
        </Link>
        <div className="flex-1" />
        <Link href="/talent" className="hidden text-sm font-extrabold text-teal hover:underline sm:block">
          Find verified talent
        </Link>
        <Link href="/login" className={ghostBtn}>
          Log in
        </Link>
      </header>

      <div className="fade-up mt-8">
        {certificate === null && !error ? (
          <Loading label="Verifying certificate…" />
        ) : error ? (
          <>
            <ErrorState message={error} onRetry={() => { setError(""); load(); }} />
            <p className="mt-4 text-center text-sm text-muted">
              Certificate code checked: <span className="font-mono font-bold text-ink">{code}</span>
            </p>
          </>
        ) : certificate && learner ? (
          <>
            <article
              className="relative overflow-hidden rounded-[28px] border border-gold/45 bg-card p-6 shadow-[0_30px_80px_rgba(0,0,0,0.45)] sm:p-10"
              aria-label="Verified certificate"
              style={{
                background:
                  "linear-gradient(160deg,#0e2242 0%,#0b1f3a 55%,#0a2e2a 130%)",
              }}
            >
              <div
                className="pointer-events-none absolute inset-3 rounded-[22px] border border-gold/25"
                aria-hidden="true"
              />
              <div className="relative text-center">
                <div className="flex justify-center">
                  <Logo size={54} />
                </div>
                <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.32em] text-gold">
                  Certificate of verified skill
                </p>

                <div className="mt-5 flex justify-center">
                  {valid ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-teal/50 bg-teal/15 px-4 py-2 text-sm font-extrabold text-teal">
                      <Icon name="shield" size={17} /> Valid — verified by {config.name}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 rounded-full border border-rose/50 bg-rose/15 px-4 py-2 text-sm font-extrabold text-rose">
                      <Icon name="x" size={16} /> This certificate is not valid
                    </span>
                  )}
                </div>

                <p className="mt-7 text-[13.5px] font-semibold text-muted">This certifies that</p>
                <div className="mt-3 flex items-center justify-center gap-3">
                  <Avatar
                    name={learner.name}
                    username={learner.username}
                    avatarUrl={learner.avatarUrl}
                    avatarColor={learner.avatarColor}
                    size={52}
                  />
                  <h1 className="text-left text-[30px] font-extrabold leading-tight tracking-tight sm:text-[36px]">
                    {learner.name}
                    {learner.verified && <VerifiedBadge size={22} />}
                  </h1>
                </div>
                {(learner.headline || learner.targetRole) && (
                  <p className="mt-2 text-[14px] font-semibold text-muted">
                    {learner.headline || learner.targetRole}
                  </p>
                )}

                <p className="mx-auto mt-6 max-w-lg text-[15px] leading-relaxed text-[#e6eefb]">
                  has proven{" "}
                  <b className="text-teal">{certificate.skillName}</b>
                  {certificate.level !== undefined ? (
                    <>
                      {" "}
                      at <b className="text-gold">Level {certificate.level}</b>
                    </>
                  ) : null}{" "}
                  through a timed assessment and a shipped project, scoring
                </p>
                <p className="mt-4 text-[56px] font-extrabold leading-none text-teal">
                  {certificate.score}
                  <span className="text-[28px]">%</span>
                </p>

                <dl className="mx-auto mt-8 grid max-w-lg gap-3 text-left sm:grid-cols-2">
                  <div className="rounded-2xl border border-line bg-navy/50 px-4 py-3">
                    <dt className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-faint">
                      Issued
                    </dt>
                    <dd className="mt-1 text-[14.5px] font-extrabold">
                      {certificate.issuedAt
                        ? new Date(certificate.issuedAt).toLocaleDateString(undefined, {
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })
                        : "—"}
                    </dd>
                  </div>
                  <div className="rounded-2xl border border-line bg-navy/50 px-4 py-3">
                    <dt className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-faint">
                      Certificate code
                    </dt>
                    <dd className="mt-1 break-all font-mono text-[14px] font-extrabold">
                      {certificate.code || code}
                    </dd>
                  </div>
                </dl>

                {(certificate.projectTitle ||
                  certificate.projectLiveUrl ||
                  certificate.projectGithubUrl) && (
                  <div className="mx-auto mt-5 max-w-lg rounded-2xl border border-line bg-navy/50 px-4 py-4 text-left">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-faint">
                      Project proof
                    </p>
                    {certificate.projectTitle && (
                      <p className="mt-1.5 flex items-center gap-2 text-[15px] font-extrabold">
                        <Icon name="rocket" size={17} className="shrink-0 text-gold" />
                        {certificate.projectTitle}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {certificate.projectLiveUrl && (
                        <a
                          href={certificate.projectLiveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal/40 bg-teal/10 px-3.5 py-2 text-[13px] font-extrabold text-teal transition active:scale-95"
                        >
                          <Icon name="external" size={15} /> Live project
                        </a>
                      )}
                      {certificate.projectGithubUrl && (
                        <a
                          href={certificate.projectGithubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line-2 bg-card px-3.5 py-2 text-[13px] font-extrabold text-muted transition hover:text-ink active:scale-95"
                        >
                          <Icon name="code" size={15} /> Source code
                        </a>
                      )}
                    </div>
                  </div>
                )}

                <p className="mt-8 text-[12px] font-extrabold uppercase tracking-[0.3em] text-faint">
                  {config.tagline}
                </p>
              </div>
            </article>

            <div className="no-print mt-6 flex flex-wrap justify-center gap-2.5">
              {learner.username && (
                <Link href={`/profile/${learner.username}`} className={primaryBtn}>
                  <Icon name="user" size={17} /> View {learner.name.split(" ")[0]}&apos;s portfolio
                </Link>
              )}
              <button onClick={copyLink} className={ghostBtn}>
                <Icon name="copy" size={16} /> {copied ? "Link copied!" : "Copy verify link"}
              </button>
              <button onClick={() => window.print()} className={ghostBtn}>
                <Icon name="book" size={16} /> Print certificate
              </button>
            </div>

            <section className="no-print mt-8 rounded-[22px] border border-line bg-card p-5 text-center">
              <h2 className="text-[16.5px] font-extrabold">Hiring? Skip the guesswork.</h2>
              <p className="mx-auto mt-1.5 max-w-md text-[13.5px] leading-relaxed text-muted">
                Every {config.name} verified skill is backed by a timed assessment and a real project —
                exactly like this one.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Chip>
                  <Icon name="shield" size={13} /> Assessment + project
                </Chip>
                <Chip tone="gold">
                  <Icon name="award" size={13} /> Publicly verifiable
                </Chip>
              </div>
              <Link href="/talent" className={`${primaryBtn} mt-5`}>
                <Icon name="search" size={17} /> Search verified talent
              </Link>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
