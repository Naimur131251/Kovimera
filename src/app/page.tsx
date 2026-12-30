"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { config } from "@/lib/config";
import { useAuth } from "@/lib/auth";
import { Icon } from "@/components/icons";
import { Chip, Logo, ProgressBar } from "@/components/ui";

export default function LandingPage() {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && user) router.replace("/home");
  }, [ready, user, router]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      {/* Header */}
      <header className="flex items-center gap-3 py-5">
        <Logo size={42} withWordmark />
        <div className="flex-1" />
        <Link
          href="/login"
          className="rounded-xl px-4 py-2.5 text-sm font-extrabold text-muted transition hover:text-ink"
        >
          Log in
        </Link>
        <Link
          href="/register"
          className="rounded-xl bg-gradient-to-br from-teal to-teal-dark px-4 py-2.5 text-sm font-extrabold text-[#03211c] transition active:scale-95"
        >
          Start learning
        </Link>
      </header>

      {/* Hero */}
      <section className="fade-up grid items-center gap-10 py-10 lg:grid-cols-2 lg:py-16">
        <div>
          <Chip tone="gold">
            <Icon name="spark" size={14} /> Beginner to pro, step by proven step
          </Chip>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            Learn it. <span className="text-teal">Prove it.</span>{" "}
            <span className="text-gold">Rise with it.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-muted">
            {config.name} turns any technology into a clear concept path. Every step is proven
            with a quiz or a shipped project — so your portfolio shows evidence, not just a
            completion badge.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-6 py-4 text-[15px] font-extrabold text-[#03211c] shadow-[0_16px_34px_rgba(45,212,191,0.32)] transition active:scale-95"
            >
              Start learning free <Icon name="arrowRight" size={18} />
            </Link>
            <Link
              href="/login?demo=1"
              className="inline-flex items-center gap-2 rounded-2xl border border-line-2 bg-card px-6 py-4 text-[15px] font-extrabold transition hover:border-teal/50 active:scale-95"
            >
              <Icon name="play" size={17} filled /> Try the demo
            </Link>
          </div>
          <p className="mt-4 text-[13px] font-semibold text-faint">
            No credit card. Demo account opens in one click.
          </p>
        </div>

        {/* Concept path preview */}
        <div className="rounded-[26px] border border-line bg-card/80 p-5 shadow-[0_30px_70px_rgba(0,0,0,0.4)] sm:p-6" aria-label="Concept path preview">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <div>
              <p className="font-extrabold">Full-Stack Web path</p>
              <p className="text-[12.5px] text-faint">Level 0 → Level 7 · one concept at a time</p>
            </div>
            <span className="ml-auto text-xl font-extrabold text-teal">46%</span>
          </div>
          <div className="mt-4">
            <ProgressBar percent={46} />
          </div>
          <ol className="mt-5 space-y-1">
            {[
              { title: "How the internet works", sub: "Clients, servers & URLs", state: "done", chip: "92%" },
              { title: "JavaScript basics", sub: "Variables, functions, arrays", state: "done", chip: "88%" },
              { title: "What is an API?", sub: "Requests, responses & JSON", state: "current", chip: "Start" },
              { title: "React components", sub: "Build UI from pieces", state: "locked", chip: "" },
            ].map((node) => (
              <li key={node.title} className="relative flex items-center gap-3.5 py-2 pl-1">
                <span
                  className={`z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 ${
                    node.state === "done"
                      ? "border-teal bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
                      : node.state === "current"
                        ? "pulse-ring border-gold bg-gradient-to-br from-[#fcd34d] to-gold-dark text-[#2b1a00]"
                        : "border-line-2 bg-card-2 text-faint"
                  }`}
                >
                  <Icon
                    name={node.state === "done" ? "check" : node.state === "current" ? "play" : "lock"}
                    size={19}
                    filled={node.state === "current"}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[15px] font-extrabold ${node.state === "locked" ? "text-faint" : ""}`}>
                    {node.title}
                  </span>
                  <span className="block truncate text-[12.5px] text-muted">{node.sub}</span>
                </span>
                {node.chip && <Chip tone={node.state === "current" ? "gold" : "teal"}>{node.chip}</Chip>}
              </li>
            ))}
          </ol>
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-[13.5px] font-bold text-[#fdeec9]">
            <Icon name="target" size={18} className="shrink-0 text-gold" />
            Daily mission: finish one lesson, keep your streak, earn +40 XP.
          </div>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-heading" className="py-8">
        <h2 id="how-heading" className="text-center text-2xl font-extrabold sm:text-3xl">
          How {config.name} works
        </h2>
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: "book" as const,
              step: "1 · LEARN",
              title: "One clear concept at a time",
              body: "Short lessons in plain language — what it is, why it matters, how to use it, with a flow diagram and real code.",
              color: "text-teal bg-teal/15 border-teal/40",
            },
            {
              icon: "shield" as const,
              step: "2 · PROVE",
              title: "Pass it, don't just watch it",
              body: "Every concept ends with a quick check or a mini project. Your score and proof are recorded and dated.",
              color: "text-gold bg-gold/15 border-gold/40",
            },
            {
              icon: "rocket" as const,
              step: "3 · RISE",
              title: "A portfolio recruiters trust",
              body: "Verified skills, project proof and consistency streaks — shareable to LinkedIn in one tap.",
              color: "text-[#38bdf8] bg-[#38bdf8]/15 border-[#38bdf8]/40",
            },
          ].map((card) => (
            <article key={card.step} className="rounded-3xl border border-line bg-card p-6">
              <span className={`grid h-12 w-12 place-items-center rounded-2xl border ${card.color}`}>
                <Icon name={card.icon} size={24} />
              </span>
              <p className="mt-4 text-[11px] font-extrabold tracking-[0.18em] text-faint">{card.step}</p>
              <h3 className="mt-1.5 text-lg font-extrabold">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{card.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Verified portfolio preview */}
      <section className="grid items-center gap-8 py-10 lg:grid-cols-2" aria-labelledby="portfolio-heading">
        <div>
          <Chip>
            <Icon name="shield" size={14} /> Verified by {config.name}
          </Chip>
          <h2 id="portfolio-heading" className="mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">
            When a recruiter opens your profile, they see proof — not promises.
          </h2>
          <p className="mt-4 max-w-lg text-[15.5px] leading-relaxed text-muted">
            Each verified skill shows its assessment score, the project behind it and the date it
            was proven. That is how a finished topic becomes a job-ready signal.
          </p>
          <Link
            href="/register"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-6 py-3.5 font-extrabold text-[#03211c] transition active:scale-95"
          >
            Build your verified portfolio <Icon name="arrowRight" size={18} />
          </Link>
        </div>
        <div className="rounded-[26px] border border-line bg-card p-5 sm:p-6" aria-label="Verified portfolio preview">
          <p className="text-[11px] font-extrabold tracking-[0.18em] text-faint">VERIFIED SKILLS</p>
          <div className="mt-3 divide-y divide-line">
            {[
              { name: "JavaScript", score: 92, detail: "Assessment + 3 projects" },
              { name: "REST APIs", score: 90, detail: "Assessment + weather app" },
              { name: "HTML & CSS", score: 95, detail: "Assessment + 4 projects" },
            ].map((skill) => (
              <div key={skill.name} className="flex items-center gap-3 py-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-teal/45 bg-teal/15 text-teal">
                  <Icon name="check" size={17} className="[stroke-width:3]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <b className="text-[15px]">{skill.name}</b>
                    <span className="ml-auto font-extrabold text-teal">{skill.score}%</span>
                  </div>
                  <p className="text-xs font-semibold text-faint">{skill.detail}</p>
                  <div className="mt-2">
                    <ProgressBar percent={skill.score} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-3">
            <Icon name="shield" size={22} className="shrink-0 text-teal" />
            <p className="text-[13px] leading-relaxed text-[#d9f6f0]">
              <b className="text-teal">Checked, scored and dated.</b> Every skill is backed by code
              you shipped.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-line py-8">
        <div className="flex flex-wrap items-center gap-4">
          <Logo size={34} withWordmark />
          <div className="flex-1" />
          <nav className="flex gap-5 text-sm font-bold text-muted" aria-label="Footer">
            <Link href="/login" className="hover:text-teal">Log in</Link>
            <Link href="/register" className="hover:text-teal">Create account</Link>
            <Link href="/login?demo=1" className="hover:text-teal">Try demo</Link>
          </nav>
        </div>
        <p className="mt-5 text-[13px] text-faint">
          © {new Date().getFullYear()} {config.name} · {config.tagline}
        </p>
      </footer>
    </main>
  );
}
