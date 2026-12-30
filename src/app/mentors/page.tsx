"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Mentor, MentorRequest } from "@/lib/types";
import { Icon, VerifiedBadge } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import {
  AvailabilityEditor,
  BookSessionButton,
  MyBookings,
} from "@/components/mentor-booking";
import {
  Avatar,
  Chip,
  EmptyState,
  ErrorState,
  FollowButton,
  Loading,
  MentorBadge,
  PageHeader,
  SectionLabel,
  ghostBtn,
  primaryBtn,
} from "@/components/ui";

export default function MentorsPage() {
  const { user: me } = useAuth();
  const [mentors, setMentors] = useState<Mentor[] | null>(null);
  const [myRequest, setMyRequest] = useState<MentorRequest | null>(null);
  const [error, setError] = useState("");
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [bookingsRefresh, setBookingsRefresh] = useState(0);

  const load = useCallback(() => {
    api
      .mentors()
      .then((data) => {
        setMentors(data.mentors);
        setMyRequest(data.myRequest);
        setError("");
      })
      .catch((e: unknown) => {
        setMentors([]);
        setError(e instanceof ApiError ? e.message : "Could not load mentors.");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const iAmMentor = me?.role === "mentor" || (mentors || []).some((m) => m.user.username === me?.username);
  const canEditAvailability = iAmMentor || me?.role === "admin";

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    if (message.trim().length < 10) {
      setApplyError("Tell us a little about what you can help with (at least 10 characters).");
      return;
    }
    setBusy(true);
    setApplyError("");
    try {
      const request = await api.applyMentor(message.trim());
      setMyRequest(request);
      setApplying(false);
    } catch (err) {
      setApplyError(err instanceof ApiError ? err.message : "Could not send your application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <PageHeader
          title="Mentors"
          subtitle="Proven learners who guide others — and endorse skills they have seen with their own eyes."
        />

        {/* Apply / status */}
        <section className="mt-4 rounded-[20px] border border-gold/40 bg-card p-5" aria-label="Become a mentor">
          <div className="flex items-start gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-gold/15 text-gold">
              <Icon name="graduation" size={23} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15.5px] font-extrabold">
                {iAmMentor ? "You are a Kovimera mentor" : "Become a mentor"}
              </h2>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                {iAmMentor
                  ? "Visit a learner's profile to endorse a skill you have seen them prove. Your endorsement appears on their verified portfolio."
                  : "Mentors answer questions, review projects and endorse proven skills. Teaching is the fastest way to master a topic."}
              </p>
            </div>
          </div>

          {iAmMentor ? (
            <Link href="/explore" className={`${primaryBtn} mt-4`}>
              Find learners to endorse <Icon name="arrowRight" size={16} />
            </Link>
          ) : myRequest ? (
            <p className="mt-4 flex items-center gap-2 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-3 text-sm font-bold text-teal" role="status">
              <Icon name="check" size={17} />
              Application {myRequest.status === "pending" ? "received — under review" : myRequest.status}.
              {myRequest.status === "pending" && " We will notify you here."}
            </p>
          ) : applying ? (
            <form onSubmit={apply} className="pop-in mt-4">
              <label className="block text-sm font-bold" htmlFor="mentor-message">
                What can you help others with?
              </label>
              <textarea
                id="mentor-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
                rows={4}
                autoFocus
                placeholder="I have shipped 3 React projects and can review code, explain APIs and help with project ideas…"
                className="mt-1.5 w-full resize-y rounded-2xl border border-line-2 bg-navy/60 px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-faint"
              />
              <p className="mt-1 text-right text-xs text-faint">{message.length}/500</p>
              {applyError && (
                <p className="mt-2 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
                  {applyError}
                </p>
              )}
              <div className="mt-3 flex gap-2.5">
                <button type="button" onClick={() => setApplying(false)} className={ghostBtn}>
                  Cancel
                </button>
                <button type="submit" disabled={busy} className={`${primaryBtn} flex-1`}>
                  {busy ? "Sending…" : "Send application"}
                </button>
              </div>
            </form>
          ) : (
            <button onClick={() => setApplying(true)} className={`${primaryBtn} mt-4`}>
              Apply to be a mentor
            </button>
          )}
        </section>

        <MyBookings refreshKey={bookingsRefresh} />
        {canEditAvailability && me?.username && <AvailabilityEditor username={me.username} />}

        <div className="mt-6">
          {mentors === null ? (
            <Loading label="Loading mentors…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setMentors(null); load(); }} />
          ) : mentors.length === 0 ? (
            <EmptyState
              title="No mentors yet — be the first"
              body="As learners prove skills and start helping others, mentors will appear here."
              action={
                !iAmMentor && !myRequest ? (
                  <button onClick={() => setApplying(true)} className={primaryBtn}>
                    Apply to be a mentor
                  </button>
                ) : (
                  <Link href="/groups" className={primaryBtn}>
                    Meet learners in Groups <Icon name="arrowRight" size={16} />
                  </Link>
                )
              }
            />
          ) : (
            <>
              <SectionLabel>Mentor directory</SectionLabel>
              <div className="mt-2.5 space-y-3.5">
                {mentors.map((mentor) => (
                  <article key={mentor.user.username || mentor.user.id} className="rounded-[20px] border border-line bg-card p-5">
                    <div className="flex items-start gap-3.5">
                      <Link href={`/profile/${mentor.user.username}`} aria-label={`${mentor.user.name}'s profile`}>
                        <Avatar name={mentor.user.name} username={mentor.user.username} avatarUrl={mentor.user.avatarUrl} avatarColor={mentor.user.avatarColor} size={52} />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[16px] font-extrabold">
                          <Link href={`/profile/${mentor.user.username}`} className="hover:text-teal">
                            {mentor.user.name}
                          </Link>
                          {mentor.user.verified && <VerifiedBadge />}
                          <MentorBadge />
                        </p>
                        <p className="truncate text-[12.5px] font-semibold text-faint">
                          Level {mentor.user.level} · {mentor.user.xp.toLocaleString()} XP
                          {mentor.menteeCount !== undefined ? ` · ${mentor.menteeCount} mentees` : ""}
                        </p>
                        {mentor.expertise && (
                          <div className="mt-2">
                            <Chip tone="gold">{mentor.expertise}</Chip>
                          </div>
                        )}
                      </div>
                      {mentor.user.username !== me?.username && (
                        <FollowButton username={mentor.user.username} initialFollowing={mentor.user.isFollowing} />
                      )}
                    </div>
                    {mentor.bio && (
                      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{mentor.bio}</p>
                    )}
                    {mentor.user.username !== me?.username && (
                      <div className="mt-3.5">
                        <div className="flex flex-wrap gap-2.5">
                          <BookSessionButton
                            mentor={mentor}
                            onBooked={() => setBookingsRefresh((n) => n + 1)}
                          />
                          <Link
                            href={`/messages/${mentor.user.username}`}
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal/40 bg-teal/10 px-4 py-2.5 text-sm font-extrabold text-teal transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95"
                          >
                            <Icon name="message" size={16} /> Ask a question
                          </Link>
                        </div>
                        <p className="mt-2 text-[12px] font-semibold leading-relaxed text-faint">
                          <b className="text-muted">Book a session</b> for a scheduled time with{" "}
                          {mentor.user.name.split(" ")[0]}. <b className="text-muted">Ask a question</b>{" "}
                          sends a message they can answer anytime.
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </>
          )}
        </div>

        <p className="mt-6 rounded-2xl border border-line bg-card/60 px-4 py-3.5 text-[12.5px] leading-relaxed text-muted">
          <b className="text-ink">About endorsements:</b> when a mentor has seen your project or
          assessment, they can endorse you from your profile. Endorsements show on your verified
          portfolio — proof a recruiter can trust.
        </p>
      </div>
    </AppShell>
  );
}
