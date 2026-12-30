"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { errorMessage, phase3, type TalentEntry } from "@/lib/phase3";
import { useAuth } from "@/lib/auth";
import { config } from "@/lib/config";
import { Icon, VerifiedBadge } from "@/components/icons";
import { Avatar, Chip, EmptyState, ErrorState, Loading, Logo, ghostBtn, primaryBtn } from "@/components/ui";

const roleOptions = ["", "Frontend Developer", "Backend Developer", "Full-Stack Developer", "UI Developer"];
const levelOptions = ["", "0", "1", "2", "3", "4", "5"];

export default function TalentPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [skill, setSkill] = useState("");
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("");
  const [talent, setTalent] = useState<TalentEntry[] | null>(null);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError("");
    try {
      const list = await phase3.talent({ q, skill, role, level });
      if (requestId.current !== id) return;
      setTalent(list);
    } catch (e) {
      if (requestId.current !== id) return;
      setTalent([]);
      setError(errorMessage(e, "Could not load talent right now. Please try again."));
    }
  }, [q, skill, role, level]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), q || skill ? 350 : 0);
    return () => window.clearTimeout(timer);
  }, [load, q, skill]);

  const hasFilters = Boolean(q || skill || role || level);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href={user ? "/home" : "/"} aria-label={`${config.name} home`}>
          <Logo size={40} withWordmark />
        </Link>
        <div className="flex-1" />
        {user ? (
          <Link href="/home" className={ghostBtn}>
            Open app <Icon name="arrowRight" size={16} />
          </Link>
        ) : (
          <>
            <Link href="/login" className={ghostBtn}>
              Log in
            </Link>
            <Link href="/register" className={primaryBtn}>
              Join free
            </Link>
          </>
        )}
      </header>

      <div className="fade-up">
        <section className="mt-8 text-center">
          <Chip tone="gold">
            <Icon name="briefcase" size={13} /> FOR RECRUITERS & TEAMS
          </Chip>
          <h1 className="mx-auto mt-3 max-w-2xl text-[32px] font-extrabold leading-tight tracking-tight sm:text-[40px]">
            Hire learners whose skills are <span className="text-teal">proven</span>, not just claimed.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
            Every verified skill below passed a timed assessment and shipped a real project.
            Open a portfolio, check the certificate, then message the learner.
          </p>
        </section>

        <section
          className="mt-7 rounded-[22px] border border-line bg-card p-4 sm:p-5"
          aria-label="Search verified talent"
        >
          <label className="flex items-center gap-2.5 rounded-2xl border border-line-2 bg-navy/60 py-1 pl-4 pr-2 text-faint focus-within:border-teal/60">
            <Icon name="search" size={20} />
            <span className="sr-only">Search by name or keyword</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, headline or keyword…"
              className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
            />
            {q && (
              <button
                onClick={() => setQ("")}
                aria-label="Clear search"
                className="grid h-9 w-9 place-items-center rounded-full text-muted active:scale-95"
              >
                <Icon name="x" size={17} />
              </button>
            )}
          </label>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-extrabold uppercase tracking-wide text-faint">
                Verified skill
              </span>
              <input
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                placeholder="e.g. React, JavaScript"
                className="min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-extrabold uppercase tracking-wide text-faint">
                Target role
              </span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink"
              >
                {roleOptions.map((option) => (
                  <option key={option || "any"} value={option}>
                    {option || "Any role"}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-extrabold uppercase tracking-wide text-faint">
                Minimum level
              </span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink"
              >
                {levelOptions.map((option) => (
                  <option key={option || "any"} value={option}>
                    {option === "" ? "Any level" : `Level ${option}+`}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {talent === null ? (
          <Loading label="Finding verified talent…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={load} />
          </div>
        ) : talent.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              title="No verified talent matches yet"
              body={
                hasFilters
                  ? "Try a broader skill or a lower level — new learners verify skills every day."
                  : "Verified learners will appear here as they pass assessments. Check back soon."
              }
              action={
                hasFilters ? (
                  <button
                    onClick={() => {
                      setQ("");
                      setSkill("");
                      setRole("");
                      setLevel("");
                    }}
                    className={primaryBtn}
                  >
                    Clear all filters
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <p className="mt-6 text-[13.5px] font-bold text-muted" role="status">
              {talent.length} verified learner{talent.length === 1 ? "" : "s"} found
            </p>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {talent.map((entry) => (
                <TalentCard key={entry.user.id || entry.user.username} entry={entry} />
              ))}
            </div>
          </>
        )}

        {!user && (
          <section className="mt-10 rounded-[24px] border border-teal/35 bg-card p-6 text-center">
            <h2 className="text-[20px] font-extrabold tracking-tight">
              Learning too? Get verified and get found.
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-muted">
              Learn step by step, prove each concept with projects and assessments, and rise with a
              portfolio recruiters can trust.
            </p>
            <Link href="/register" className={`${primaryBtn} mt-5`}>
              Start learning free <Icon name="arrowRight" size={17} />
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}

function TalentCard({ entry }: { entry: TalentEntry }) {
  const { user } = entry;
  return (
    <article className="flex flex-col rounded-[22px] border border-line bg-card p-5 transition hover:border-teal/40">
      <div className="flex items-start gap-3.5">
        <Link href={`/profile/${user.username}`} aria-label={`${user.name}'s portfolio`}>
          <Avatar
            name={user.name}
            username={user.username}
            avatarUrl={user.avatarUrl}
            avatarColor={user.avatarColor}
            size={54}
          />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[17px] font-extrabold">
            <Link href={`/profile/${user.username}`} className="hover:text-teal">
              {user.name}
            </Link>
            {user.verified && <VerifiedBadge />}
          </h2>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">
            {user.headline || user.targetRole || `@${user.username}`}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {user.level !== undefined && <Chip>Level {user.level}</Chip>}
            {user.targetRole && user.headline && <Chip tone="grey">{user.targetRole}</Chip>}
            {entry.endorsementCount > 0 && (
              <Chip tone="gold">
                <Icon name="graduation" size={13} /> {entry.endorsementCount} endorsement
                {entry.endorsementCount === 1 ? "" : "s"}
              </Chip>
            )}
          </div>
        </div>
      </div>

      {entry.verifiedSkills.length > 0 && (
        <div className="mt-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-faint">
            Verified skills
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {entry.verifiedSkills.map((skill, i) => {
              const label = `${skill.name}${skill.score !== undefined ? ` · ${skill.score}%` : ""}`;
              return skill.certificateCode ? (
                <Link
                  key={`${skill.name}-${i}`}
                  href={`/verify/${skill.certificateCode}`}
                  title="Verify this certificate"
                  className="inline-flex items-center gap-1 rounded-full border border-teal/40 bg-teal/10 px-2.5 py-1 text-[12px] font-extrabold text-teal transition active:scale-95"
                >
                  <Icon name="shield" size={12} /> {label}
                </Link>
              ) : (
                <span
                  key={`${skill.name}-${i}`}
                  className="inline-flex items-center gap-1 rounded-full bg-teal/15 px-2.5 py-1 text-[12px] font-extrabold text-teal"
                >
                  <Icon name="check" size={12} /> {label}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {entry.projects.length > 0 && (
        <div className="mt-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-faint">
            Project proof
          </p>
          <ul className="mt-2 space-y-1.5">
            {entry.projects.slice(0, 3).map((project, i) => (
              <li key={`${project.title}-${i}`} className="flex items-center gap-2 text-[13.5px] font-bold">
                <Icon name="rocket" size={15} className="shrink-0 text-gold" />
                <span className="min-w-0 flex-1 truncate">{project.title}</span>
                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-[12.5px] font-extrabold text-teal hover:underline"
                  >
                    Live
                  </a>
                )}
                {project.githubUrl && (
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-[12.5px] font-extrabold text-muted hover:text-ink"
                  >
                    Code
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto flex gap-2.5 pt-5">
        <Link href={`/profile/${user.username}`} className={`${primaryBtn} flex-1`}>
          View portfolio
        </Link>
        <Link href={`/messages/${user.username}`} className={`${ghostBtn} flex-1`}>
          <Icon name="message" size={16} /> Message
        </Link>
      </div>
    </article>
  );
}
