"use client";

import { use, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { config } from "@/lib/config";
import type { Profile, ProfileProject } from "@/lib/types";
import { Icon, VerifiedBadge } from "@/components/icons";
import { AppShell } from "@/components/shell";
import {
  Avatar,
  Chip,
  EmptyState,
  ErrorState,
  FollowButton,
  Loading,
  MentorBadge,
  PostCard,
  ProgressBar,
  SectionLabel,
  primaryBtn,
} from "@/components/ui";
import { MoreLinks } from "@/components/more-links";

export default function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const { user: me } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [endorseText, setEndorseText] = useState("");
  const [endorsing, setEndorsing] = useState(false);
  const [endorseNote, setEndorseNote] = useState("");
  const [selectedProject, setSelectedProject] = useState<ProfileProject | null>(null);
  useEffect(() => {
    if (!selectedProject) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSelectedProject(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedProject]);

  const load = useCallback(() => {
    api
      .profile(username)
      .then(setProfile)
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError
            ? e.status === 404
              ? `We couldn't find a learner called “${username}”. Check the link and try again.`
              : e.message
            : "Could not load this profile. Please try again.",
        ),
      );
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  async function copyProfileLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  const user = profile?.user;
  const isMine = Boolean(me && user && me.username === user.username);
  const profileUrl =
    typeof window !== "undefined" ? window.location.href : `/profile/${username}`;
  const linkedInShare = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(profileUrl)}`;
  const joinedLabel = user?.joinedAt
    ? new Date(user.joinedAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })
    : null;
  const activity = (user?.activity || []).slice(-14);
  const activityCounts = activity.length
    ? activity.map((d) => d.count)
    : profile?.streakDays.slice(-14) || [];
  const maxStreakDay = Math.max(...(activityCounts.length ? activityCounts : [1]), 1);
  const activeTotal = activity.length
    ? activity.filter((d) => d.count > 0).length
    : profile?.activeDays;

  return (
    <AppShell>
      <div className="fade-up">
        {profile === null && !error ? (
          <Loading label="Loading verified portfolio…" />
        ) : error ? (
          <>
            <ErrorState message={error} onRetry={() => { setError(""); setProfile(null); load(); }} />
            <p className="mt-4 text-center">
              <Link href="/explore" className="text-sm font-extrabold text-teal">
                Find learners in Explore →
              </Link>
            </p>
          </>
        ) : profile && user ? (
          <>
            {/* Cover */}
            <div
              className="relative -mx-4 -mt-5 h-32 overflow-hidden sm:-mx-6 lg:-mt-8 lg:rounded-b-[26px]"
              style={{ background: "linear-gradient(130deg,#0b1f3a,#155e8a 55%,#0d9488)" }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 390 128" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                <rect x="238" y="86" width="34" height="34" rx="9" fill="rgba(45,212,191,.35)" />
                <rect x="282" y="56" width="34" height="34" rx="9" fill="rgba(45,212,191,.55)" />
                <rect x="326" y="26" width="34" height="34" rx="9" fill="rgba(45,212,191,.85)" />
                <circle cx="372" cy="18" r="8" fill="#FBBF24" />
                <circle cx="52" cy="30" r="46" fill="rgba(255,255,255,.06)" />
                <circle cx="150" cy="112" r="60" fill="rgba(255,255,255,.05)" />
              </svg>
              <div className="absolute right-3.5 top-3.5 flex gap-2">
                <button
                  onClick={copyProfileLink}
                  aria-label="Copy profile link"
                  className="grid h-10 w-10 place-items-center rounded-full bg-[rgba(5,13,26,0.55)] text-white backdrop-blur active:scale-95"
                >
                  <Icon name={copied ? "check" : "share"} size={19} />
                </button>
                {isMine && (
                  <Link
                    href="/settings"
                    aria-label="Settings"
                    className="grid h-10 w-10 place-items-center rounded-full bg-[rgba(5,13,26,0.55)] text-white backdrop-blur active:scale-95"
                  >
                    <Icon name="settings" size={19} />
                  </Link>
                )}
              </div>
            </div>
            {copied && (
              <p className="mt-3 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-2.5 text-center text-sm font-bold text-teal" role="status">
                Profile link copied — share your proof anywhere.
              </p>
            )}

            {/* Identity */}
            <div className="relative z-10 -mt-11 flex items-end gap-3.5">
              <span className="rounded-full border-4 border-navy shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
                <Avatar name={user.name} username={user.username} avatarUrl={user.avatarUrl} avatarColor={user.avatarColor} size={84} />
              </span>
              <div className="ml-auto pb-1">
                {isMine ? (
                  <Link
                    href="/settings"
                    className="inline-block rounded-xl border border-line-2 bg-[rgba(148,190,233,0.1)] px-4 py-2.5 text-sm font-extrabold active:scale-95"
                  >
                    Edit profile
                  </Link>
                ) : (
                  <span className="flex items-center gap-2">
                    <Link
                      href={`/messages/${user.username}`}
                      aria-label={`Message ${user.name}`}
                      className="grid h-11 w-11 place-items-center rounded-xl border border-teal/40 bg-teal/15 text-teal transition active:scale-95"
                    >
                      <Icon name="message" size={19} />
                    </Link>
                    <FollowButton
                      username={user.username}
                      initialFollowing={user.isFollowing}
                      className="px-5 py-2.5 text-sm"
                    />
                  </span>
                )}
              </div>
            </div>

            <h1 className="mt-3 text-[23px] font-extrabold tracking-tight">
              {user.name}
              {user.verified && <VerifiedBadge size={20} />}
              {user.role === "mentor" && <MentorBadge />}
            </h1>
            <p className="mt-0.5 text-[14.5px] font-bold text-teal">
              {user.headline || user.targetRole || `Level ${user.level} learner`}
              {user.headline && user.targetRole ? ` · ${user.targetRole}` : ""}
              {` · Level ${user.level}`}
            </p>
            {user.bio && <p className="mt-2.5 whitespace-pre-wrap text-sm leading-[1.6] text-[#cfdff3]">{user.bio}</p>}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] font-bold text-faint">
              {user.location && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="pin" size={15} /> {user.location}
                </span>
              )}
              {joinedLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="calendar" size={15} /> Joined {joinedLabel}
                </span>
              )}
              {user.targetRole && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="target" size={15} /> {user.targetRole}
                </span>
              )}
            </div>

            {/* Stats */}
            <div className="mt-4 flex rounded-[18px] border border-line bg-card px-1.5 py-3.5">
              {[
                [user.followers.toLocaleString(), "Followers"],
                [user.following.toLocaleString(), "Following"],
                [user.xp.toLocaleString(), "XP"],
                [`${user.streak} 🔥`, "Day streak"],
              ].map(([value, label]) => (
                <div key={label} className="flex-1 text-center">
                  <b className="block text-[17.5px]">{value}</b>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-faint">{label}</span>
                </div>
              ))}
            </div>

            <a
              href={linkedInShare}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3.5 flex min-h-13 w-full items-center justify-center gap-2.5 rounded-2xl px-5 py-3.5 text-[15px] font-extrabold text-white shadow-[0_12px_26px_rgba(10,102,194,0.35)] transition active:scale-[0.98]"
              style={{ background: "linear-gradient(135deg,#0a66c2,#0958a6)" }}
            >
              <span className="grid h-[21px] w-[21px] place-items-center rounded-[5px] bg-white text-[12.5px] font-black text-[#0a66c2]">
                in
              </span>
              Share verified portfolio to LinkedIn
            </a>

            <div className="mt-3.5 flex items-center gap-3 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-3.5">
              <Icon name="shield" size={26} className="shrink-0 text-teal" />
              <p className="text-[13px] leading-relaxed text-[#d9f6f0]">
                <b className="text-teal">Verified by {config.name}.</b> Each skill below was proven
                with an assessment and a shipped project — checked, scored and dated.
              </p>
            </div>

            {/* Verified skills */}
            <h2 className="mb-3 mt-7 text-[16.5px] font-extrabold">Verified skills</h2>
            {profile.skills.length === 0 ? (
              <EmptyState
                title="No verified skills yet"
                body={
                  isMine
                    ? "Finish your first lesson and pass its quiz — your first verified skill will appear here."
                    : "This learner is still on their first steps. Check back soon."
                }
                action={
                  isMine ? (
                    <Link
                      href="/learn"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                    >
                      Start learning <Icon name="arrowRight" size={16} />
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <div className="rounded-[20px] border border-line bg-card px-4 py-1">
                {profile.skills.map((skill) => (
                  <div key={skill.name} className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
                    <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-teal/45 bg-teal/15 text-teal">
                      <Icon name="check" size={17} className="[stroke-width:3]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <b className="text-[15px]">{skill.name}</b>
                        <span className="ml-auto text-[15px] font-extrabold text-teal">{skill.score}%</span>
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-faint">
                        {skill.detail || "Assessment + project"}
                        {skill.verifiedAt
                          ? ` · Verified ${new Date(skill.verifiedAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}`
                          : ""}
                      </p>
                      <div className="mt-2">
                        <ProgressBar percent={skill.score} />
                      </div>
                      {skill.certificateCode && (
                        <Link
                          href={`/verify/${skill.certificateCode}`}
                          className="mt-2.5 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-teal/45 bg-teal/10 px-3 py-1.5 text-[12.5px] font-extrabold text-teal transition active:scale-95"
                        >
                          <Icon name="shield" size={14} /> Verify certificate
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* What I can do */}
            {profile.canDo.length > 0 && (
              <>
                <h2 className="mb-3 mt-7 text-[16.5px] font-extrabold">What I can do</h2>
                <div className="rounded-[20px] border border-line bg-card px-4 py-1.5">
                  <ul>
                    {profile.canDo.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-3 border-b border-line py-2.5 text-[14.5px] leading-relaxed text-[#e2ecfa] last:border-b-0"
                      >
                        <span className="mt-0.5 grid h-[23px] w-[23px] shrink-0 place-items-center rounded-full bg-teal text-[#03211c]">
                          <Icon name="check" size={13} className="[stroke-width:3.4]" />
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {/* Projects */}
            <h2 className="mb-3 mt-7 text-[16.5px] font-extrabold">Project proof</h2>
            {profile.projects.length === 0 ? (
              <EmptyState
                title="No projects shared yet"
                body={
                  isMine
                    ? "Ship something small and share it — project proof is what makes your portfolio believable."
                    : "Projects this learner ships will appear here as proof."
                }
                action={
                  isMine ? (
                    <Link
                      href="/create"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                    >
                      Share a project <Icon name="arrowRight" size={16} />
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-3.5">
                {profile.projects.map((project) => (
                  <article key={project.id} className="overflow-hidden rounded-[20px] border border-line bg-card">
                    <button
                      type="button"
                      onClick={() => setSelectedProject(project)}
                      aria-label={`View project: ${project.title}`}
                      className="grid h-[110px] w-full place-items-center transition hover:brightness-125"
                      style={{ background: "linear-gradient(140deg,#12315e,#0b3d3a)" }}
                    >
                      <span className="flex items-end gap-1.5">
                        {[26, 42, 58, 74].map((h, i) => (
                          <span
                            key={i}
                            className="w-9 rounded-t-lg border border-teal/50 bg-teal/30"
                            style={{ height: h }}
                          />
                        ))}
                        <span className="mb-14 ml-1 h-4 w-4 rounded-full bg-gold shadow-[0_0_18px_rgba(251,191,36,0.8)]" />
                      </span>
                    </button>
                    <div className="p-4 sm:p-5">
                      <h3 className="text-[16.5px] font-extrabold">
                        <button type="button" onClick={() => setSelectedProject(project)} className="text-left hover:text-teal focus-visible:text-teal">
                          {project.title}
                        </button>
                      </h3>
                      {project.body && (
                        <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-muted">
                          {project.body}
                        </p>
                      )}
                      {(project.tags.length > 0 || project.verified) && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {project.tags.map((t) => (
                            <Chip key={t}>{t}</Chip>
                          ))}
                          {project.verified && <Chip tone="gold">Verified project ✓</Chip>}
                        </div>
                      )}
                      {(project.liveUrl || project.codeUrl) && (
                        <div className="mt-3.5 flex gap-2.5">
                          {project.liveUrl && (
                            <a
                              href={project.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-4 py-2.5 text-sm font-extrabold text-[#03211c] active:scale-[0.98]"
                            >
                              <Icon name="external" size={16} /> Live demo
                            </a>
                          )}
                          {project.codeUrl && (
                            <a
                              href={project.codeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line-2 bg-[rgba(148,190,233,0.1)] px-4 py-2.5 text-sm font-extrabold active:scale-[0.98]"
                            >
                              <Icon name="code" size={16} /> View code
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Consistency */}
            <h2 className="mb-3 mt-7 text-[16.5px] font-extrabold">Consistency</h2>
            <div className="rounded-[20px] border border-line bg-card p-5">
              <div className="flex items-center gap-2.5">
                <Icon name="flame" size={22} className="text-[#fb923c]" />
                <b className="text-[17px]">{user.streak}-day streak</b>
                {activeTotal !== undefined && (
                  <span className="text-[13px] text-muted">· {activeTotal} active days{activity.length ? " in the last 2 weeks" : " total"}</span>
                )}
              </div>
              {activityCounts.length > 0 ? (
                <>
                  <div className="mt-4 flex h-[78px] items-end gap-1.5" aria-hidden="true">
                    {activityCounts.map((xp, i) => (
                      <span
                        key={i}
                        className={`min-h-2 flex-1 rounded-t ${
                          xp > 0
                            ? "bg-gradient-to-b from-[#fb923c] to-[#fb923c]/30"
                            : "bg-[rgba(148,190,233,0.18)]"
                        }`}
                        style={{ height: `${xp > 0 ? Math.max(12, (xp / maxStreakDay) * 100) : 10}%` }}
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] font-bold text-faint">
                    <span>2 weeks ago</span>
                    <span>{activity.length ? "Activity per day" : "XP per day"}</span>
                    <span>Today</span>
                  </div>
                </>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  Daily activity will chart here as learning happens.
                </p>
              )}
            </div>

            {/* Mentor endorsements */}
            <h2 className="mb-3 mt-7 text-[16.5px] font-extrabold">Mentor endorsements</h2>
            {user.endorsements && user.endorsements.length > 0 ? (
              <div className="space-y-3">
                {user.endorsements.map((e, i) => (
                  <article key={`${e.mentorUsername || e.mentorName}-${i}`} className="rounded-[20px] border border-gold/35 bg-card p-4 sm:p-5">
                    <p className="text-[14px] leading-relaxed text-[#e2ecfa]">“{e.text}”</p>
                    <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12.5px] font-bold text-faint">
                      <Icon name="graduation" size={15} className="text-gold" />
                      {e.mentorUsername ? (
                        <Link href={`/profile/${e.mentorUsername}`} className="font-extrabold text-gold hover:underline">
                          {e.mentorName}
                        </Link>
                      ) : (
                        <b className="text-gold">{e.mentorName}</b>
                      )}
                      <span>· Kovimera mentor</span>
                      {e.createdAt && (
                        <span>
                          ·{" "}
                          {new Date(e.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No endorsements yet"
                body={
                  isMine
                    ? "When a mentor sees your project or assessment, their endorsement will appear here — powerful proof for recruiters."
                    : "Mentor endorsements for this learner will appear here."
                }
                action={
                  isMine ? (
                    <Link href="/mentors" className={primaryBtn}>
                      Meet the mentors <Icon name="arrowRight" size={16} />
                    </Link>
                  ) : undefined
                }
              />
            )}

            {/* Endorse form (mentors only, on someone else's profile) */}
            {!isMine && me?.role === "mentor" && (
              <form
                className="mt-4 rounded-[20px] border border-gold/40 bg-card p-5"
                onSubmit={async (ev) => {
                  ev.preventDefault();
                  if (!endorseText.trim() || endorsing) return;
                  setEndorsing(true);
                  setEndorseNote("");
                  try {
                    await api.endorse(user.username, endorseText.trim());
                    setEndorseText("");
                    setEndorseNote("Endorsement sent — thank you for lifting another learner.");
                    load();
                  } catch (err) {
                    setEndorseNote(
                      err instanceof ApiError ? err.message : "Could not send the endorsement.",
                    );
                  } finally {
                    setEndorsing(false);
                  }
                }}
              >
                <SectionLabel>Endorse {user.name.split(" ")[0]}</SectionLabel>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                  Seen their work with your own eyes? Say what they proved — it lands on their
                  verified portfolio.
                </p>
                <label className="sr-only" htmlFor="endorse-text">Endorsement</label>
                <textarea
                  id="endorse-text"
                  value={endorseText}
                  onChange={(ev) => setEndorseText(ev.target.value)}
                  maxLength={400}
                  rows={3}
                  placeholder={`I reviewed ${user.name.split(" ")[0]}'s project and their API skills are genuinely job-ready…`}
                  className="mt-3 w-full resize-y rounded-2xl border border-line-2 bg-navy/60 px-4 py-3 text-[14.5px] leading-relaxed text-ink placeholder:text-faint"
                />
                {endorseNote && (
                  <p className="mt-2 text-[13px] font-bold text-teal" role="status">{endorseNote}</p>
                )}
                <button type="submit" disabled={!endorseText.trim() || endorsing} className={`${primaryBtn} mt-3`}>
                  <Icon name="graduation" size={16} />
                  {endorsing ? "Sending…" : "Send endorsement"}
                </button>
              </form>
            )}

            {isMine && <MoreLinks />}

            {/* Their posts */}
            <h2 className="mb-3 mt-7 text-[16.5px] font-extrabold">
              {isMine ? "Your posts" : `Posts by ${user.name.split(" ")[0]}`}
            </h2>
            {profile.posts.length === 0 ? (
              <EmptyState
                title="No posts yet"
                body={
                  isMine
                    ? "Share a project, a milestone or a question — learning in public keeps you consistent."
                    : "When this learner shares proof, it will appear here."
                }
                action={
                  isMine ? (
                    <Link
                      href="/create"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                    >
                      Create your first post <Icon name="arrowRight" size={16} />
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-3.5">
                {profile.posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUsername={me?.username}
                    onDeleted={(id) =>
                      setProfile((prev) =>
                        prev ? { ...prev, posts: prev.posts.filter((p) => p.id !== id) } : prev,
                      )
                    }
                  />
                ))}
              </div>
            )}
          </>
        ) : null}
      </div>
      {selectedProject &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Project: ${selectedProject.title}`}
            onClick={() => setSelectedProject(null)}
          >
            <div
              className="sheet-up max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[24px] border border-line bg-card p-5 sm:rounded-[24px] sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <h2 className="min-w-0 flex-1 break-words text-[19px] font-extrabold leading-snug">
                  {selectedProject.title}
                </h2>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setSelectedProject(null)}
                  aria-label="Close project details"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line active:scale-95"
                >
                  <Icon name="x" size={18} />
                </button>
              </div>
              {profile && (
                <p className="mt-1 text-[13px] font-semibold text-faint">
                  Project proof by {profile.user.name}
                  {selectedProject.verified ? " · Verified project ✓" : ""}
                </p>
              )}
              {selectedProject.body && (
                <p className="mt-3 whitespace-pre-wrap text-[14.5px] leading-relaxed text-[#e6eefb]">
                  {selectedProject.body}
                </p>
              )}
              {selectedProject.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {selectedProject.tags.map((t) => (
                    <Chip key={t}>{t}</Chip>
                  ))}
                </div>
              )}
              {(selectedProject.liveUrl || selectedProject.codeUrl) ? (
                <div className="mt-5 flex gap-2.5">
                  {selectedProject.liveUrl && (
                    <a href={selectedProject.liveUrl} target="_blank" rel="noopener noreferrer"
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-4 py-2.5 text-sm font-extrabold text-[#03211c] active:scale-[0.98]">
                      <Icon name="external" size={16} /> Live demo
                    </a>
                  )}
                  {selectedProject.codeUrl && (
                    <a href={selectedProject.codeUrl} target="_blank" rel="noopener noreferrer"
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line-2 px-4 py-2.5 text-sm font-extrabold active:scale-[0.98]">
                      <Icon name="code" size={16} /> View code
                    </a>
                  )}
                </div>
              ) : (
                <p className="mt-5 rounded-2xl border border-line bg-navy/50 px-4 py-3 text-[13px] font-semibold text-muted">
                  No live or code link shared for this project yet.
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </AppShell>
  );
}
