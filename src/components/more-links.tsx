"use client";

import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { SectionLabel } from "./ui";

const links: { href: string; label: string; hint: string; icon: IconName }[] = [
  { href: "/groups", label: "Groups", hint: "Learn together, level by level", icon: "users" },
  { href: "/messages", label: "Messages", hint: "Chat with your study buddies", icon: "message" },
  { href: "/revision", label: "Revision", hint: "Quick quizzes before you forget", icon: "refresh" },
  { href: "/notebook", label: "Mistake Notebook", hint: "Turn wrong answers into strengths", icon: "notebook" },
  { href: "/compare", label: "Compare", hint: "Which tool should you choose?", icon: "scale" },
  { href: "/mentors", label: "Mentors", hint: "Guidance from proven learners", icon: "graduation" },
  { href: "/reels", label: "Learning Reels", hint: "One concept in under a minute", icon: "video" },
  { href: "/live", label: "Live Sessions", hint: "Learn together in real time", icon: "radio" },
  { href: "/mentor", label: "AI Mentor", hint: "Hints first, answers last", icon: "bot" },
  { href: "/interview", label: "Interview Practice", hint: "Mock questions with model answers", icon: "briefcase" },
  { href: "/assessments", label: "Verified Assessments", hint: "Prove a skill, earn a certificate", icon: "award" },
  { href: "/talent", label: "Talent", hint: "Verified learners recruiters can trust", icon: "search" },
];

/** "More on Kovimera" grouped card — the mobile home for Phase 2 sections. */
export function MoreLinks() {
  return (
    <section aria-label="More on Kovimera" className="mt-7">
      <SectionLabel>More on Kovimera</SectionLabel>
      <div className="mt-2.5 overflow-hidden rounded-[20px] border border-line bg-card">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-3 transition last:border-b-0 hover:bg-card-2/60 active:scale-[0.99]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-teal/15 text-teal">
              <Icon name={link.icon} size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-extrabold">{link.label}</span>
              <span className="block truncate text-[12.5px] text-faint">{link.hint}</span>
            </span>
            <Icon name="chevron" size={18} className="shrink-0 text-faint" />
          </Link>
        ))}
      </div>
    </section>
  );
}
