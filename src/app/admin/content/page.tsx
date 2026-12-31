"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  adminContent,
  isStaff,
  type AdminProject,
  type AdminTopicPayload,
  type AdminTrack,
  type Doubt,
  type ProjectSubmission,
} from "@/lib/tech";
import { Icon } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { Chip, ErrorState, Loading, SectionLabel, ghostBtn, inputClass, primaryBtn } from "@/components/ui";
import { AdminEnrollmentReset } from "@/components/admin-enrollment-reset";

/**
 * Phase 5 — Admin/Moderator content panel.
 * Staff add tracks, topics, videos, exams and cheat sheets themselves.
 * Cheat sheets are structured content; the watermarked PDF is generated
 * per learner by the server (no file upload). Learners only ever see
 * published topics. Delete + role management are admin-only.
 */

interface TopicForm extends Omit<AdminTopicPayload, "practice"> {
  practiceEnabled: boolean;
  practice: { prompt: string; starterCode: string };
}

function emptyForm(trackSlug: string, order: number, moduleTitle = ""): TopicForm {
  return {
    trackSlug,
    moduleTitle,
    title: "",
    summary: "",
    order,
    minutes: 10,
    lesson: { what: "", why: "", how: "", codeExample: "" },
    practiceEnabled: false,
    practice: { prompt: "", starterCode: "" },
    practiceTasks: [],
    videoUrl: "",
    videos: { enMan: "", enWoman: "", bnMan: "", bnWoman: "" },
    captions: { en: "", bn: "" },
    scripts: { en: "", bn: "" },
    videoDurationSec: undefined,
    exam: {
      passMark: 70,
      durationSec: 600,
      questions: [{ q: "", options: ["", ""], answer: 0, explain: "" }],
    },
    cheatSheet: { sections: [{ heading: "", items: [] }], code: "" },
    status: "draft",
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminContentPage() {
  const { user } = useAuth();
  const staff = isStaff(user?.role);
  const isAdmin = user?.role === "admin";

  const [tracks, setTracks] = useState<AdminTrack[] | null>(null);
  const [error, setError] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);

  const [showEditor, setShowEditor] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [form, setForm] = useState<TopicForm>(() => emptyForm("html", 1));
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busySlug, setBusySlug] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");

  const [newTrack, setNewTrack] = useState({ slug: "", name: "", description: "" });
  const [editTrack, setEditTrack] = useState({ name: "", description: "" });
  const [trackBusy, setTrackBusy] = useState(false);

  const [roleForm, setRoleForm] = useState({ username: "", role: "moderator" });
  const [roleBusy, setRoleBusy] = useState(false);

  const [projects, setProjects] = useState<AdminProject[] | null>(null);
  const [projectForm, setProjectForm] = useState({
    id: "",
    trackSlug: "html",
    moduleTitle: "",
    kind: "mini" as "mini" | "final",
    title: "",
    brief: "",
    requirements: "",
  });
  const [projectBusy, setProjectBusy] = useState(false);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState("");
  const [submissions, setSubmissions] = useState<ProjectSubmission[] | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState<Record<string, string>>({});
  const [reviewBusy, setReviewBusy] = useState("");
  const [importText, setImportText] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importResults, setImportResults] = useState<
    { slug: string; ok: boolean; error?: string }[] | null
  >(null);
  const [doubts, setDoubts] = useState<Doubt[] | null>(null);
  const [doubtAnswers, setDoubtAnswers] = useState<Record<string, string>>({});
  const [doubtBusy, setDoubtBusy] = useState("");

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3400);
  }, []);

  const load = useCallback(() => {
    adminContent
      .tracks()
      .then((list) => {
        setTracks(list);
        setSelectedSlug((prev) =>
          prev && list.some((t) => t.slug === prev) ? prev : list[0]?.slug || "",
        );
        const first = list[0];
        if (first) setEditTrack({ name: first.name, description: first.description || "" });
      })
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError ? e.message : "Could not load content. Please try again.",
        ),
      );
  }, []);

  async function runImport() {
    if (importBusy) return;
    let topics: unknown[];
    try {
      const parsed = JSON.parse(importText) as { topics?: unknown[] } | unknown[];
      topics = Array.isArray(parsed) ? parsed : parsed.topics || [];
      if (!topics.length) throw new Error("empty");
    } catch {
      showToast("That is not valid import JSON — expected { \"topics\": [ ... ] }.");
      return;
    }
    setImportBusy(true);
    setImportResults(null);
    try {
      const results = await adminContent.importTopics(topics);
      setImportResults(results);
      const okCount = results.filter((r) => r.ok).length;
      showToast(`Import finished: ${okCount} of ${results.length} topics updated.`);
      load();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "Import failed. Please try again.");
    } finally {
      setImportBusy(false);
    }
  }

  const loadPanelExtras = useCallback(() => {
    adminContent.projects().then(setProjects).catch(() => setProjects([]));
    adminContent.projectSubmissions().then(setSubmissions).catch(() => setSubmissions([]));
    adminContent.doubts().then(setDoubts).catch(() => setDoubts([]));
  }, []);

  useEffect(() => {
    if (staff) {
      load();
      loadPanelExtras();
    }
  }, [staff, load, loadPanelExtras]);

  const selected = tracks?.find((t) => t.slug === selectedSlug) || null;

  function selectTrack(track: AdminTrack) {
    setSelectedSlug(track.slug);
    setEditTrack({ name: track.name, description: track.description || "" });
    setConfirmDelete("");
  }

  function openNewTopic() {
    const topics = selected?.modules.flatMap((m) => m.topics) || [];
    const nextOrder = topics.reduce((max, t) => Math.max(max, t.order), 0) + 1;
    setForm(emptyForm(selectedSlug || "html", nextOrder, selected?.modules[0]?.title || ""));
    setEditingSlug(null);
    setFormError("");
    setShowEditor(true);
  }

  async function openEditTopic(slug: string) {
    setBusySlug(slug);
    setFormError("");
    try {
      const full = await adminContent.topic(slug);
      setForm({
        ...full,
        practiceEnabled: full.practice !== null,
        practice: full.practice || { prompt: "", starterCode: "" },
        exam: {
          ...full.exam,
          questions:
            full.exam.questions.length > 0
              ? full.exam.questions
              : [{ q: "", options: ["", ""], answer: 0, explain: "" }],
        },
        cheatSheet: {
          ...full.cheatSheet,
          sections:
            full.cheatSheet.sections.length > 0
              ? full.cheatSheet.sections
              : [{ heading: "", items: [] }],
        },
      });
      setEditingSlug(slug);
      setShowEditor(true);
    } catch (e) {
      showToast(
        e instanceof ApiError ? e.message : "Could not load that topic for editing.",
      );
    } finally {
      setBusySlug("");
    }
  }

  function buildPayload(status: "draft" | "published"): AdminTopicPayload {
    return {
      trackSlug: form.trackSlug,
      moduleTitle: form.moduleTitle.trim(),
      title: form.title.trim(),
      summary: form.summary.trim(),
      order: form.order,
      minutes: form.minutes,
      lesson: {
        what: form.lesson.what.trim(),
        why: form.lesson.why.trim(),
        how: form.lesson.how.trim(),
        codeExample: form.lesson.codeExample,
      },
      practice: form.practiceEnabled
        ? { prompt: form.practice.prompt.trim(), starterCode: form.practice.starterCode }
        : null,
      practiceTasks: form.practiceTasks.map((task) => ({
        ...(task.id ? { id: task.id } : {}),
        type: task.type,
        title: task.title.trim(),
        prompt: task.prompt.trim(),
        starterCode: task.starterCode,
        checkContains: task.checkContains.map((c) => c.trim()).filter(Boolean),
        hint: task.hint.trim(),
      })),
      videoUrl: form.videoUrl.trim(),
      videos: {
        enMan: form.videos.enMan.trim(),
        enWoman: form.videos.enWoman.trim(),
        bnMan: form.videos.bnMan.trim(),
        bnWoman: form.videos.bnWoman.trim(),
      },
      captions: { en: form.captions.en, bn: form.captions.bn },
      scripts: { en: form.scripts.en, bn: form.scripts.bn },
      videoDurationSec: form.videoDurationSec || undefined,
      exam: {
        passMark: form.exam.passMark,
        durationSec: form.exam.durationSec,
        questions: form.exam.questions.map((q) => ({
          q: q.q.trim(),
          options: q.options.map((o) => o.trim()),
          answer: q.answer,
          explain: q.explain.trim(),
          ...(q.tag?.trim() ? { tag: q.tag.trim() } : {}),
          ...(q.videoTimestampSec ? { videoTimestampSec: q.videoTimestampSec } : {}),
        })),
      },
      cheatSheet: {
        sections: form.cheatSheet.sections.map((s) => ({
          heading: s.heading.trim(),
          items: s.items.map((i) => i.trim()).filter(Boolean),
        })),
        code: form.cheatSheet.code,
      },
      status,
    };
  }

  function validate(payload: AdminTopicPayload, status: "draft" | "published"): string {
    if (!payload.title) return "Give the topic a title first.";
    if (!payload.trackSlug) return "Choose a track first.";
    const badTask = payload.practiceTasks.find((t) => !t.title || !t.prompt);
    if (badTask) return "Every practice task needs a title and a prompt — or remove the empty task.";
    if (payload.practice && !payload.practice.prompt)
      return "Practice is on but the prompt is empty — add a prompt or turn practice off.";
    const badQuestion = payload.exam.questions.find(
      (q) => q.q && (q.options.length < 2 || q.options.some((o) => !o)),
    );
    if (badQuestion)
      return "Every exam question needs at least 2 filled options. Check the options and try again.";
    if (status === "published") {
      const missing: string[] = [];
      if (!payload.lesson.what) missing.push("lesson “What” text");
      const ready = payload.exam.questions.filter(
        (q) => q.q && q.options.length >= 2 && q.options.every(Boolean),
      );
      if (ready.length < 3) missing.push(`at least 3 complete exam questions (you have ${ready.length})`);
      const readySections = payload.cheatSheet.sections.filter(
        (s) => s.heading && s.items.length > 0,
      );
      if (readySections.length < 1) missing.push("at least 1 cheat-sheet section with items");
      if (missing.length > 0)
        return `Not ready to publish yet — add: ${missing.join("; ")}. You can save it as a draft meanwhile.`;
    }
    return "";
  }

  async function saveTopic(status: "draft" | "published") {
    if (saving) return;
    const payload = buildPayload(status);
    const problem = validate(payload, status);
    if (problem) {
      setFormError(problem);
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (editingSlug) {
        await adminContent.updateTopic(editingSlug, payload);
      } else {
        await adminContent.createTopic(payload);
      }
      setShowEditor(false);
      setEditingSlug(null);
      setSelectedSlug(payload.trackSlug);
      showToast(
        status === "published"
          ? `“${payload.title}” is published — learners can see it now.`
          : `“${payload.title}” saved as draft.`,
      );
      load();
    } catch (e) {
      // Publish validation lives on the server too — show its message as-is.
      setFormError(
        e instanceof ApiError ? e.message : "Could not save the topic. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(slug: string, title: string, next: "draft" | "published") {
    setBusySlug(slug);
    try {
      await adminContent.updateTopic(slug, { status: next });
      showToast(
        next === "published"
          ? `“${title}” is published.`
          : `“${title}” moved back to draft — learners cannot see it.`,
      );
      load();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "Could not change the topic status.");
    } finally {
      setBusySlug("");
    }
  }

  async function deleteTopic(slug: string, title: string) {
    setBusySlug(slug);
    try {
      await adminContent.deleteTopic(slug);
      setConfirmDelete("");
      showToast(`“${title}” deleted.`);
      load();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "Could not delete that topic.");
    } finally {
      setBusySlug("");
    }
  }

  async function createTrack(e: React.FormEvent) {
    e.preventDefault();
    const slug = slugify(newTrack.slug || newTrack.name);
    if (!slug || !newTrack.name.trim()) {
      showToast("Give the new track a name (the slug fills in automatically).");
      return;
    }
    setTrackBusy(true);
    try {
      await adminContent.createTrack({
        slug,
        name: newTrack.name.trim(),
        description: newTrack.description.trim(),
      });
      setNewTrack({ slug: "", name: "", description: "" });
      setSelectedSlug(slug);
      showToast(`Track “${newTrack.name.trim()}” created. Add its first topic below.`);
      load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not create the track.");
    } finally {
      setTrackBusy(false);
    }
  }

  async function saveTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setTrackBusy(true);
    try {
      await adminContent.updateTrack(selected.slug, {
        name: editTrack.name.trim(),
        description: editTrack.description.trim(),
      });
      showToast("Track updated.");
      load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not update the track.");
    } finally {
      setTrackBusy(false);
    }
  }

  async function saveRole(e: React.FormEvent) {
    e.preventDefault();
    const username = roleForm.username.trim().replace(/^@/, "");
    if (!username) {
      showToast("Enter the learner's username first.");
      return;
    }
    setRoleBusy(true);
    try {
      const updated = await adminContent.setUserRole(username, roleForm.role);
      showToast(`@${updated.username} is now ${updated.role}.`);
      setRoleForm({ username: "", role: "moderator" });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not change that role.");
    } finally {
      setRoleBusy(false);
    }
  }

  async function saveProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projectForm.title.trim() || !projectForm.brief.trim()) {
      showToast("Give the project a title and a brief first.");
      return;
    }
    setProjectBusy(true);
    const payload = {
      trackSlug: projectForm.trackSlug || selectedSlug || "html",
      moduleTitle: projectForm.moduleTitle.trim(),
      kind: projectForm.kind,
      title: projectForm.title.trim(),
      brief: projectForm.brief.trim(),
      requirements: projectForm.requirements
        .split("\n")
        .map((r) => r.trim())
        .filter(Boolean),
    };
    try {
      if (projectForm.id) await adminContent.updateProject(projectForm.id, payload);
      else await adminContent.createProject(payload);
      setProjectForm({
        id: "",
        trackSlug: payload.trackSlug,
        moduleTitle: "",
        kind: "mini",
        title: "",
        brief: "",
        requirements: "",
      });
      showToast(projectForm.id ? "Project updated." : "Project added for learners.");
      loadPanelExtras();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not save the project.");
    } finally {
      setProjectBusy(false);
    }
  }

  async function deleteProject(id: string, title: string) {
    setProjectBusy(true);
    try {
      await adminContent.deleteProject(id);
      setConfirmDeleteProject("");
      showToast(`Project “${title}” deleted.`);
      loadPanelExtras();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not delete that project.");
    } finally {
      setProjectBusy(false);
    }
  }

  async function reviewSubmission(id: string, state: "approved" | "changes-requested") {
    setReviewBusy(id);
    try {
      await adminContent.reviewSubmission(id, {
        state,
        feedback: (reviewFeedback[id] || "").trim(),
      });
      showToast(state === "approved" ? "Submission approved." : "Changes requested — feedback sent.");
      loadPanelExtras();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not review that submission.");
    } finally {
      setReviewBusy("");
    }
  }

  async function answerDoubt(id: string) {
    const answer = (doubtAnswers[id] || "").trim();
    if (!answer) {
      showToast("Write an answer first.");
      return;
    }
    setDoubtBusy(id);
    try {
      await adminContent.answerDoubt(id, answer);
      showToast("Answer sent to the learner.");
      loadPanelExtras();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not send that answer.");
    } finally {
      setDoubtBusy("");
    }
  }

  if (user && !staff) {
    return (
      <AppShell>
        <div className="fade-up">
          <div className="rounded-[22px] border border-dashed border-line-2 bg-card/60 p-8 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold/15 text-gold">
              <Icon name="lock" size={26} />
            </span>
            <h1 className="mt-3 text-[20px] font-extrabold">Staff only</h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
              The Content Panel is for Kovimera admins and moderators. Your account
              {user.role ? ` (${user.role})` : ""} does not have staff access — if you should
              have it, ask an admin to update your role.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link href="/tech" className={primaryBtn}>
                Open Tech Tracks
              </Link>
              <Link href="/learn" className={ghostBtn}>
                Back to your path
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell wide>
      <div className="fade-up">
        <header className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[25px] font-extrabold tracking-tight">Content Panel</h1>
            <p className="mt-1 text-[13.5px] text-muted">
              Add tracks, topics, videos, exams and cheat sheets. Drafts stay hidden from
              learners until you publish.
            </p>
          </div>
          <Chip tone="gold">{isAdmin ? "Admin" : "Moderator"}</Chip>
        </header>

        {tracks === null && !error ? (
          <Loading label="Loading content…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState
              message={error}
              onRetry={() => {
                setError("");
                setTracks(null);
                load();
              }}
            />
          </div>
        ) : (
          <>
            {/* Track picker */}
            <SectionLabel className="mt-6">Tracks</SectionLabel>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(tracks || []).map((track) => (
                <button
                  key={track.slug}
                  type="button"
                  onClick={() => selectTrack(track)}
                  aria-pressed={selectedSlug === track.slug}
                  className={`min-h-11 rounded-2xl border px-4 py-2.5 text-[13.5px] font-extrabold transition active:scale-95 ${
                    selectedSlug === track.slug
                      ? "border-teal bg-teal text-[#03211c]"
                      : "border-line bg-card text-muted hover:text-ink"
                  }`}
                >
                  {track.name} · {track.publishedCount} published
                  {track.draftCount > 0 ? ` · ${track.draftCount} draft` : ""}
                </button>
              ))}
              {(tracks || []).length === 0 && (
                <p className="text-sm text-muted">No tracks yet — create the first one below.</p>
              )}
            </div>

            {/* Create / edit track */}
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <form
                onSubmit={createTrack}
                className="rounded-[20px] border border-line bg-card p-4"
              >
                <p className="text-sm font-extrabold">New track</p>
                <label htmlFor="new-track-name" className="mb-1.5 mt-3 block text-[13px] font-bold">
                  Name
                </label>
                <input
                  id="new-track-name"
                  value={newTrack.name}
                  onChange={(e) => setNewTrack({ ...newTrack, name: e.target.value })}
                  placeholder="e.g. CSS"
                  className={inputClass}
                />
                <label htmlFor="new-track-slug" className="mb-1.5 mt-3 block text-[13px] font-bold">
                  Slug (URL part)
                </label>
                <input
                  id="new-track-slug"
                  value={newTrack.slug}
                  onChange={(e) => setNewTrack({ ...newTrack, slug: e.target.value })}
                  placeholder={slugify(newTrack.name) || "css"}
                  className={inputClass}
                />
                <label
                  htmlFor="new-track-desc"
                  className="mb-1.5 mt-3 block text-[13px] font-bold"
                >
                  Description
                </label>
                <input
                  id="new-track-desc"
                  value={newTrack.description}
                  onChange={(e) => setNewTrack({ ...newTrack, description: e.target.value })}
                  placeholder="Style the web, topic by topic"
                  className={inputClass}
                />
                <button type="submit" disabled={trackBusy} className={`${primaryBtn} mt-4 w-full`}>
                  {trackBusy ? "Working…" : "Create track"}
                </button>
              </form>

              {selected && (
                <form
                  onSubmit={saveTrack}
                  className="rounded-[20px] border border-line bg-card p-4"
                >
                  <p className="text-sm font-extrabold">
                    Edit “{selected.name}” <span className="text-faint">/{selected.slug}</span>
                  </p>
                  <label htmlFor="edit-track-name" className="mb-1.5 mt-3 block text-[13px] font-bold">
                    Name
                  </label>
                  <input
                    id="edit-track-name"
                    value={editTrack.name}
                    onChange={(e) => setEditTrack({ ...editTrack, name: e.target.value })}
                    className={inputClass}
                  />
                  <label htmlFor="edit-track-desc" className="mb-1.5 mt-3 block text-[13px] font-bold">
                    Description
                  </label>
                  <input
                    id="edit-track-desc"
                    value={editTrack.description}
                    onChange={(e) => setEditTrack({ ...editTrack, description: e.target.value })}
                    className={inputClass}
                  />
                  <p className="mt-3 text-[12.5px] font-semibold text-faint">
                    {selected.totalTopics} topics · {selected.publishedCount} published ·{" "}
                    {selected.draftCount} draft
                  </p>
                  <button type="submit" disabled={trackBusy} className={`${ghostBtn} mt-3 w-full`}>
                    {trackBusy ? "Working…" : "Save track"}
                  </button>
                </form>
              )}
            </div>

            {/* Topic list for selected track */}
            {selected && (
              <>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <SectionLabel>
                    Topics · {selected.name} ({selected.totalTopics})
                  </SectionLabel>
                  <button
                    type="button"
                    onClick={openNewTopic}
                    className={`${primaryBtn} ml-auto`}
                  >
                    <Icon name="plus" size={16} /> New topic
                  </button>
                </div>

                {selected.totalTopics === 0 ? (
                  <p className="mt-3 rounded-[20px] border border-dashed border-line-2 bg-card/60 p-6 text-center text-sm text-muted">
                    No topics in this track yet. Learners see a “coming soon” state until you
                    publish the first topic.
                  </p>
                ) : (
                  selected.modules.map((mod) => (
                    <div key={mod.title}>
                      <SectionLabel className="mt-5">{mod.title}</SectionLabel>
                      <div className="mt-2 overflow-hidden rounded-[20px] border border-line bg-card">
                        {mod.topics.map((topic) => (
                          <div
                            key={topic.slug}
                            className="border-b border-line px-4 py-3.5 last:border-b-0"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[rgba(148,190,233,0.12)] text-[12.5px] font-extrabold text-muted">
                                {topic.order}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14.5px] font-extrabold">
                                  {topic.title}
                                </span>
                                <span className="block truncate text-[12px] text-faint">
                                  /{topic.slug}
                                  {topic.minutes ? ` · ${topic.minutes} min` : ""} ·{" "}
                                  {topic.questionCount} exam questions
                                </span>
                              </span>
                              <Chip tone={topic.status === "published" ? "teal" : "gold"}>
                                {topic.status === "published" ? "Published" : "Draft"}
                              </Chip>
                              {topic.hasVideo ? (
                                <Chip tone="grey">
                                  <Icon name="video" size={12} /> Video
                                </Chip>
                              ) : (
                                <Chip tone="grey">No video</Chip>
                              )}
                            </div>
                            <div className="mt-2.5 flex flex-wrap gap-2 pl-10">
                              <button
                                type="button"
                                disabled={busySlug === topic.slug}
                                onClick={() => openEditTopic(topic.slug)}
                                className="min-h-10 rounded-xl border border-teal/45 bg-teal/10 px-3.5 py-2 text-[13px] font-extrabold text-teal transition active:scale-95 disabled:opacity-60"
                              >
                                {busySlug === topic.slug ? "Loading…" : "Edit"}
                              </button>
                              <button
                                type="button"
                                disabled={busySlug === topic.slug}
                                onClick={() =>
                                  togglePublish(
                                    topic.slug,
                                    topic.title,
                                    topic.status === "published" ? "draft" : "published",
                                  )
                                }
                                className="min-h-10 rounded-xl border border-line-2 px-3.5 py-2 text-[13px] font-extrabold text-muted transition hover:text-ink active:scale-95 disabled:opacity-60"
                              >
                                {topic.status === "published" ? "Unpublish" : "Publish"}
                              </button>
                              <Link
                                href={`/tech/${selected.slug}/${topic.slug}`}
                                className="inline-flex min-h-10 items-center rounded-xl border border-line-2 px-3.5 py-2 text-[13px] font-extrabold text-muted transition hover:text-ink active:scale-95"
                              >
                                Preview as learner
                              </Link>
                              {isAdmin &&
                                (confirmDelete === topic.slug ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busySlug === topic.slug}
                                      onClick={() => deleteTopic(topic.slug, topic.title)}
                                      className="min-h-10 rounded-xl bg-rose px-3.5 py-2 text-[13px] font-extrabold text-white transition active:scale-95 disabled:opacity-60"
                                    >
                                      Yes, delete forever
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDelete("")}
                                      className="min-h-10 rounded-xl border border-line-2 px-3.5 py-2 text-[13px] font-extrabold text-muted active:scale-95"
                                    >
                                      Keep it
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDelete(topic.slug)}
                                    className="min-h-10 rounded-xl border border-rose/45 bg-rose/10 px-3.5 py-2 text-[13px] font-extrabold text-rose transition active:scale-95"
                                  >
                                    Delete
                                  </button>
                                ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
                {!isAdmin && (
                  <p className="mt-3 text-[12.5px] font-semibold text-faint">
                    Moderators can create, edit and publish topics. Deleting topics and changing
                    roles are admin-only.
                  </p>
                )}
              </>
            )}

            {/* Topic editor */}
            {showEditor && (
              <TopicEditor
                form={form}
                setForm={setForm}
                tracks={tracks || []}
                editingSlug={editingSlug}
                error={formError}
                saving={saving}
                onSave={saveTopic}
                onClose={() => {
                  setShowEditor(false);
                  setEditingSlug(null);
                }}
              />
            )}

            {/* Lesson-pack import */}
            <SectionLabel className="mt-9">Import lesson pack (JSON)</SectionLabel>
            <div className="mt-2.5 rounded-[20px] border border-line bg-card p-4">
              <p className="text-[13.5px] leading-relaxed text-muted">
                Paste a lesson-pack import JSON (or choose the file) to fill existing topics
                with exam questions, cheat sheets, captions and scripts in one go. Video
                links stay empty in the file — add the 4 YouTube (Unlisted) links per topic
                in the topic editor above. Existing topics are updated by slug; nothing new
                is created.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <label className={`${ghostBtn} cursor-pointer`}>
                  Choose JSON file
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) file.text().then(setImportText).catch(() => undefined);
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={importBusy || !importText.trim()}
                  onClick={runImport}
                  className={primaryBtn}
                >
                  {importBusy ? "Importing…" : "Import topics"}
                </button>
                {importText.trim() && (
                  <span className="text-[12.5px] font-bold text-faint">
                    {Math.round(importText.length / 1024)} KB ready
                  </span>
                )}
              </div>
              <label htmlFor="import-json" className="mb-1.5 mt-3.5 block text-sm font-bold">
                Import JSON
              </label>
              <textarea
                id="import-json"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={5}
                spellCheck={false}
                placeholder='{"topics": [{"slug": "html-document-structure", ...}]}'
                className={monoAreaClass}
              />
              {importResults && (
                <ul className="mt-3 space-y-1.5" role="status">
                  {importResults.map((r) => (
                    <li
                      key={r.slug}
                      className={`rounded-xl border px-3.5 py-2 text-[13px] font-semibold ${
                        r.ok
                          ? "border-teal/40 bg-teal/10 text-teal"
                          : "border-rose/40 bg-rose/10 text-rose"
                      }`}
                    >
                      {r.ok ? "✓" : "✗"} {r.slug}
                      {r.error ? ` — ${r.error}` : " updated"}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Projects */}
            <SectionLabel className="mt-9">Projects</SectionLabel>
            <div className="mt-2.5 grid gap-3.5 lg:grid-cols-2">
              <form onSubmit={saveProject} className="rounded-[20px] border border-line bg-card p-4">
                <p className="text-sm font-extrabold">
                  {projectForm.id ? "Edit project" : "New project"}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="proj-track" className="mb-1.5 block text-[13px] font-bold">
                      Track
                    </label>
                    <select
                      id="proj-track"
                      value={projectForm.trackSlug}
                      onChange={(e) =>
                        setProjectForm({ ...projectForm, trackSlug: e.target.value })
                      }
                      className={inputClass}
                    >
                      {(tracks || []).map((t) => (
                        <option key={t.slug} value={t.slug}>
                          {t.name}
                        </option>
                      ))}
                      {(tracks || []).length === 0 && <option value="html">HTML</option>}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="proj-kind" className="mb-1.5 block text-[13px] font-bold">
                      Kind
                    </label>
                    <select
                      id="proj-kind"
                      value={projectForm.kind}
                      onChange={(e) =>
                        setProjectForm({
                          ...projectForm,
                          kind: e.target.value === "final" ? "final" : "mini",
                        })
                      }
                      className={inputClass}
                    >
                      <option value="mini">Module mini project</option>
                      <option value="final">Final project</option>
                    </select>
                  </div>
                </div>
                <label htmlFor="proj-module" className="mb-1.5 mt-3 block text-[13px] font-bold">
                  Module title
                </label>
                <input
                  id="proj-module"
                  value={projectForm.moduleTitle}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, moduleTitle: e.target.value })
                  }
                  placeholder="e.g. Module 1 · First pages"
                  className={inputClass}
                />
                <label htmlFor="proj-title" className="mb-1.5 mt-3 block text-[13px] font-bold">
                  Title
                </label>
                <input
                  id="proj-title"
                  value={projectForm.title}
                  onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                  placeholder="e.g. Build your profile page"
                  className={inputClass}
                />
                <label htmlFor="proj-brief" className="mb-1.5 mt-3 block text-[13px] font-bold">
                  Brief
                </label>
                <textarea
                  id="proj-brief"
                  value={projectForm.brief}
                  onChange={(e) => setProjectForm({ ...projectForm, brief: e.target.value })}
                  rows={3}
                  className={`${inputClass} resize-y py-3 leading-relaxed`}
                  placeholder="What should the learner build, and why?"
                />
                <label htmlFor="proj-req" className="mb-1.5 mt-3 block text-[13px] font-bold">
                  Requirements (one per line)
                </label>
                <textarea
                  id="proj-req"
                  value={projectForm.requirements}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, requirements: e.target.value })
                  }
                  rows={4}
                  className={`${inputClass} resize-y py-3 leading-relaxed`}
                  placeholder={"Uses headings and paragraphs\nHas at least one link and one image"}
                />
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button type="submit" disabled={projectBusy} className={primaryBtn}>
                    {projectBusy ? "Saving…" : projectForm.id ? "Save project" : "Add project"}
                  </button>
                  {projectForm.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setProjectForm({
                          id: "",
                          trackSlug: selectedSlug || "html",
                          moduleTitle: "",
                          kind: "mini",
                          title: "",
                          brief: "",
                          requirements: "",
                        })
                      }
                      className={ghostBtn}
                    >
                      Cancel edit
                    </button>
                  )}
                </div>
              </form>

              <div className="rounded-[20px] border border-line bg-card p-4">
                <p className="text-sm font-extrabold">Existing projects</p>
                {projects === null ? (
                  <p className="mt-3 text-sm text-muted">Loading projects…</p>
                ) : projects.length === 0 ? (
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    No projects yet. Add a module mini project and a final project so learners
                    build real proof.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-line">
                    {projects.map((project) => (
                      <li key={project.id} className="py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-[14px] font-extrabold">
                            {project.title}
                          </span>
                          <Chip tone={project.kind === "final" ? "gold" : "teal"}>
                            {project.kind === "final" ? "Final" : "Mini"}
                          </Chip>
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-faint">
                          {project.trackSlug}
                          {project.moduleTitle ? ` · ${project.moduleTitle}` : ""} ·{" "}
                          {project.requirements.length} requirements
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setProjectForm({
                                id: project.id,
                                trackSlug: project.trackSlug,
                                moduleTitle: project.moduleTitle,
                                kind: project.kind,
                                title: project.title,
                                brief: project.brief,
                                requirements: project.requirements.join("\n"),
                              })
                            }
                            className="min-h-10 rounded-xl border border-teal/45 bg-teal/10 px-3.5 py-2 text-[13px] font-extrabold text-teal active:scale-95"
                          >
                            Edit
                          </button>
                          {isAdmin &&
                            (confirmDeleteProject === project.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={projectBusy}
                                  onClick={() => deleteProject(project.id, project.title)}
                                  className="min-h-10 rounded-xl bg-rose px-3.5 py-2 text-[13px] font-extrabold text-white active:scale-95 disabled:opacity-60"
                                >
                                  Yes, delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProject("")}
                                  className="min-h-10 rounded-xl border border-line-2 px-3.5 py-2 text-[13px] font-extrabold text-muted active:scale-95"
                                >
                                  Keep it
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProject(project.id)}
                                className="min-h-10 rounded-xl border border-rose/45 bg-rose/10 px-3.5 py-2 text-[13px] font-extrabold text-rose active:scale-95"
                              >
                                Delete
                              </button>
                            ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Project submissions review */}
            <SectionLabel className="mt-9">Project submissions to review</SectionLabel>
            <div className="mt-2.5 rounded-[20px] border border-line bg-card p-4">
              {submissions === null ? (
                <p className="text-sm text-muted">Loading submissions…</p>
              ) : submissions.length === 0 ? (
                <p className="text-sm text-muted">
                  No submissions yet. Learner project submissions will appear here for review.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {submissions.map((sub) => (
                    <li key={sub.id} className="py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[14.5px] font-extrabold">
                          {sub.projectTitle || "Project"}
                          {sub.learner
                            ? ` · ${sub.learner.name}${sub.learner.username ? ` (@${sub.learner.username})` : ""}`
                            : ""}
                        </span>
                        <Chip
                          tone={
                            sub.state === "approved"
                              ? "teal"
                              : sub.state === "changes-requested"
                                ? "gold"
                                : "grey"
                          }
                        >
                          {sub.state}
                        </Chip>
                      </div>
                      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] font-semibold">
                        {sub.liveUrl && (
                          <a
                            href={sub.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-teal underline"
                          >
                            <Icon name="external" size={13} /> Live site
                          </a>
                        )}
                        {sub.githubUrl && (
                          <a
                            href={sub.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-teal underline"
                          >
                            <Icon name="code" size={13} /> GitHub
                          </a>
                        )}
                        {sub.createdAt && (
                          <span className="text-faint">
                            {new Date(sub.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        )}
                      </p>
                      {sub.note && (
                        <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-muted">
                          {sub.note}
                        </p>
                      )}
                      {sub.feedback && (
                        <p className="mt-1 text-[13px] font-semibold text-faint">
                          Feedback sent: {sub.feedback}
                        </p>
                      )}
                      <label
                        htmlFor={`review-${sub.id}`}
                        className="mb-1.5 mt-3 block text-[13px] font-bold"
                      >
                        Feedback for the learner
                      </label>
                      <textarea
                        id={`review-${sub.id}`}
                        value={reviewFeedback[sub.id] || ""}
                        onChange={(e) =>
                          setReviewFeedback({ ...reviewFeedback, [sub.id]: e.target.value })
                        }
                        rows={2}
                        className={`${inputClass} resize-y py-3 leading-relaxed`}
                        placeholder="What is strong, and what should change?"
                      />
                      <div className="mt-2.5 flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          disabled={reviewBusy === sub.id}
                          onClick={() => reviewSubmission(sub.id, "approved")}
                          className={primaryBtn}
                        >
                          {reviewBusy === sub.id ? "Saving…" : "Approve"}
                        </button>
                        <button
                          type="button"
                          disabled={reviewBusy === sub.id}
                          onClick={() => reviewSubmission(sub.id, "changes-requested")}
                          className={ghostBtn}
                        >
                          Request changes
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Learner doubts */}
            <SectionLabel className="mt-9">Learner doubts</SectionLabel>
            <div className="mt-2.5 rounded-[20px] border border-line bg-card p-4">
              {doubts === null ? (
                <p className="text-sm text-muted">Loading doubts…</p>
              ) : doubts.length === 0 ? (
                <p className="text-sm text-muted">
                  No doubts yet. Questions learners ask on topic pages will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {doubts.map((doubt) => (
                    <li key={doubt.id} className="py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-muted">
                          {doubt.topicTitle || doubt.topicSlug || "Topic"}
                          {doubt.learner
                            ? ` · ${doubt.learner.name}${doubt.learner.username ? ` (@${doubt.learner.username})` : ""}`
                            : ""}
                          {doubt.timestampSec !== undefined
                            ? ` · video ${Math.floor(doubt.timestampSec / 60)}:${String(doubt.timestampSec % 60).padStart(2, "0")}`
                            : ""}
                        </span>
                        <Chip tone={doubt.answer ? "teal" : "gold"}>
                          {doubt.answer ? "Answered" : "Open"}
                        </Chip>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-[14.5px] leading-relaxed">
                        {doubt.question}
                      </p>
                      {doubt.answer && (
                        <p className="mt-2 rounded-2xl border border-teal/35 bg-teal/10 px-4 py-3 text-[13.5px] leading-relaxed text-[#d7f5ee]">
                          <b>Answer:</b> {doubt.answer}
                        </p>
                      )}
                      <label
                        htmlFor={`doubt-${doubt.id}`}
                        className="mb-1.5 mt-3 block text-[13px] font-bold"
                      >
                        {doubt.answer ? "Update answer" : "Your answer"}
                      </label>
                      <textarea
                        id={`doubt-${doubt.id}`}
                        value={doubtAnswers[doubt.id] || ""}
                        onChange={(e) =>
                          setDoubtAnswers({ ...doubtAnswers, [doubt.id]: e.target.value })
                        }
                        rows={2}
                        className={`${inputClass} resize-y py-3 leading-relaxed`}
                        placeholder="Explain it simply, like you would to a beginner…"
                      />
                      <button
                        type="button"
                        disabled={doubtBusy === doubt.id}
                        onClick={() => answerDoubt(doubt.id)}
                        className={`${primaryBtn} mt-2.5`}
                      >
                        {doubtBusy === doubt.id ? "Sending…" : "Send answer"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Role manager (admin only) */}
            {isAdmin && (
              <>
                <SectionLabel className="mt-9">Roles · admin only</SectionLabel>
                <form
                  onSubmit={saveRole}
                  className="mt-2.5 rounded-[20px] border border-gold/40 bg-card p-4"
                >
                  <p className="text-sm leading-relaxed text-muted">
                    Promote a trusted learner to moderator so they can add videos, exams and
                    cheat sheets — or change any role back.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
                    <div>
                      <label htmlFor="role-username" className="mb-1.5 block text-[13px] font-bold">
                        Username
                      </label>
                      <input
                        id="role-username"
                        value={roleForm.username}
                        onChange={(e) => setRoleForm({ ...roleForm, username: e.target.value })}
                        placeholder="e.g. naimur456"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="role-select" className="mb-1.5 block text-[13px] font-bold">
                        New role
                      </label>
                      <select
                        id="role-select"
                        value={roleForm.role}
                        onChange={(e) => setRoleForm({ ...roleForm, role: e.target.value })}
                        className={inputClass}
                      >
                        <option value="learner">Learner</option>
                        <option value="mentor">Mentor</option>
                        <option value="moderator">Moderator</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    <button type="submit" disabled={roleBusy} className={primaryBtn}>
                      {roleBusy ? "Saving…" : "Set role"}
                    </button>
                  </div>
                </form>
                <AdminEnrollmentReset />
              </>
            )}
          </>
        )}
      </div>

      {toast && (
        <p
          className="pop-in fixed bottom-24 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 rounded-2xl border border-line-2 bg-card-2 px-4 py-2.5 text-center text-[13px] font-extrabold shadow-lg lg:bottom-8"
          role="status"
        >
          {toast}
        </p>
      )}
    </AppShell>
  );
}


/* ---------------- Topic editor ---------------- */

function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-bold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[12px] font-semibold text-faint">{hint}</p>}
    </div>
  );
}

const areaClass = `${inputClass} resize-y py-3 leading-relaxed`;
const monoAreaClass = `${inputClass} resize-y bg-[#050f1f] py-3 font-mono text-[13px] leading-relaxed`;

function TopicEditor({
  form,
  setForm,
  tracks,
  editingSlug,
  error,
  saving,
  onSave,
  onClose,
}: {
  form: TopicForm;
  setForm: (form: TopicForm) => void;
  tracks: AdminTrack[];
  editingSlug: string | null;
  error: string;
  saving: boolean;
  onSave: (status: "draft" | "published") => void;
  onClose: () => void;
}) {
  const set = (patch: Partial<TopicForm>) => setForm({ ...form, ...patch });
  const numberOr = (value: string, fallback: number) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };

  return (
    <section
      className="mt-7 rounded-[22px] border border-teal/40 bg-card p-4 sm:p-6"
      aria-label={editingSlug ? "Edit topic" : "New topic"}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[18px] font-extrabold">
          {editingSlug ? `Edit topic · /${editingSlug}` : "New topic"}
        </h2>
        <Chip tone={form.status === "published" ? "teal" : "gold"}>
          {form.status === "published" ? "Published" : "Draft"}
        </Chip>
        <button type="button" onClick={onClose} className={`${ghostBtn} ml-auto`}>
          Close editor
        </button>
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
        Flow for learners: Video → Practice → Exam → Cheat Sheet → Revision. Publish needs a
        title, lesson “What” text, at least 3 exam questions and 1 cheat-sheet section.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Track" htmlFor="topic-track">
          <select
            id="topic-track"
            value={form.trackSlug}
            onChange={(e) => set({ trackSlug: e.target.value })}
            className={inputClass}
          >
            {tracks.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name}
              </option>
            ))}
            {tracks.length === 0 && <option value="html">HTML</option>}
          </select>
        </Field>
        <Field label="Module title" htmlFor="topic-module">
          <input
            id="topic-module"
            value={form.moduleTitle}
            onChange={(e) => set({ moduleTitle: e.target.value })}
            placeholder="e.g. Module 1 · First pages"
            className={inputClass}
          />
        </Field>
        <Field label="Topic title" htmlFor="topic-title">
          <input
            id="topic-title"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="e.g. What is HTML?"
            className={inputClass}
          />
        </Field>
        <Field label="Summary (one line)" htmlFor="topic-summary">
          <input
            id="topic-summary"
            value={form.summary}
            onChange={(e) => set({ summary: e.target.value })}
            placeholder="The skeleton of every web page"
            className={inputClass}
          />
        </Field>
        <Field label="Order in track" htmlFor="topic-order" hint="Lower numbers come first.">
          <input
            id="topic-order"
            type="number"
            min={1}
            value={form.order}
            onChange={(e) => set({ order: numberOr(e.target.value, 1) })}
            className={inputClass}
          />
        </Field>
        <Field label="Minutes to learn" htmlFor="topic-minutes">
          <input
            id="topic-minutes"
            type="number"
            min={1}
            value={form.minutes}
            onChange={(e) => set({ minutes: numberOr(e.target.value, 10) })}
            className={inputClass}
          />
        </Field>
      </div>

      {/* Video */}
      <SectionLabel className="mt-7">1 · Video</SectionLabel>
      <div className="mt-2.5 grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field
          label="Legacy single video URL (fallback)"
          htmlFor="topic-video"
          hint="Leave empty for “Video coming soon” — learners study the written lesson meanwhile."
        >
          <input
            id="topic-video"
            value={form.videoUrl}
            onChange={(e) => set({ videoUrl: e.target.value })}
            placeholder="https://www.youtube.com/watch?v=…"
            inputMode="url"
            className={inputClass}
          />
        </Field>
        <Field label="Video length (seconds)" htmlFor="topic-video-sec">
          <input
            id="topic-video-sec"
            type="number"
            min={0}
            value={form.videoDurationSec ?? ""}
            onChange={(e) =>
              set({ videoDurationSec: e.target.value ? numberOr(e.target.value, 0) : undefined })
            }
            placeholder="e.g. 420"
            className={inputClass}
          />
        </Field>
      </div>

      <p className="mt-4 text-[13px] leading-relaxed text-muted">
        Lesson versions — learners choose language and voice (default Bangla + Woman).
        Paste a YouTube <b>Unlisted</b> link or a direct https .mp4/.webm link for each
        version you have; leave the rest empty and the player falls back gracefully.
      </p>
      <div className="mt-2.5 grid gap-4 sm:grid-cols-2">
        {(
          [
            ["bnWoman", "Bangla · Woman video URL"],
            ["bnMan", "Bangla · Man video URL"],
            ["enWoman", "English · Woman video URL"],
            ["enMan", "English · Man video URL"],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} label={label} htmlFor={`topic-video-${key}`}>
            <input
              id={`topic-video-${key}`}
              value={form.videos[key]}
              onChange={(e) => set({ videos: { ...form.videos, [key]: e.target.value } })}
              placeholder="https://www.youtube.com/watch?v=…"
              inputMode="url"
              className={inputClass}
            />
          </Field>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Field
          label="Bangla captions (paste .srt or .vtt text)"
          htmlFor="topic-captions-bn"
          hint="Shown when the learner turns CC on. Leave empty for no Bangla captions."
        >
          <textarea
            id="topic-captions-bn"
            value={form.captions.bn}
            onChange={(e) => set({ captions: { ...form.captions, bn: e.target.value } })}
            rows={6}
            spellCheck={false}
            placeholder={"WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.000\n..."}
            className={monoAreaClass}
          />
        </Field>
        <Field
          label="English captions (paste .srt or .vtt text)"
          htmlFor="topic-captions-en"
          hint="Shown when the learner turns CC on. Leave empty for no English captions."
        >
          <textarea
            id="topic-captions-en"
            value={form.captions.en}
            onChange={(e) => set({ captions: { ...form.captions, en: e.target.value } })}
            rows={6}
            spellCheck={false}
            placeholder={"WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.000\n..."}
            className={monoAreaClass}
          />
        </Field>
      </div>

      {/* Lesson */}
      <SectionLabel className="mt-7">Written lesson</SectionLabel>
      <div className="mt-2.5 space-y-4">
        <Field label="What is it?" htmlFor="lesson-what">
          <textarea
            id="lesson-what"
            value={form.lesson.what}
            onChange={(e) => set({ lesson: { ...form.lesson, what: e.target.value } })}
            rows={3}
            className={areaClass}
            placeholder="Explain the idea in simple words…"
          />
        </Field>
        <Field label="Why does it matter?" htmlFor="lesson-why">
          <textarea
            id="lesson-why"
            value={form.lesson.why}
            onChange={(e) => set({ lesson: { ...form.lesson, why: e.target.value } })}
            rows={3}
            className={areaClass}
          />
        </Field>
        <Field label="How do you use it?" htmlFor="lesson-how">
          <textarea
            id="lesson-how"
            value={form.lesson.how}
            onChange={(e) => set({ lesson: { ...form.lesson, how: e.target.value } })}
            rows={3}
            className={areaClass}
          />
        </Field>
        <Field label="Code example" htmlFor="lesson-code">
          <textarea
            id="lesson-code"
            value={form.lesson.codeExample}
            onChange={(e) => set({ lesson: { ...form.lesson, codeExample: e.target.value } })}
            rows={5}
            spellCheck={false}
            className={monoAreaClass}
            placeholder={"<h1>Hello, web!</h1>"}
          />
        </Field>
      </div>

      {/* Free practice (optional playground) */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <SectionLabel>Free practice playground (optional)</SectionLabel>
        <button
          type="button"
          aria-pressed={form.practiceEnabled}
          onClick={() => set({ practiceEnabled: !form.practiceEnabled })}
          className={`min-h-10 rounded-full border px-4 py-2 text-[13px] font-extrabold transition active:scale-95 ${
            form.practiceEnabled
              ? "border-teal bg-teal text-[#03211c]"
              : "border-line-2 text-muted"
          }`}
        >
          {form.practiceEnabled ? "On" : "Off"}
        </button>
      </div>
      {form.practiceEnabled && (
        <div className="mt-2.5 space-y-4">
          <Field label="Practice prompt" htmlFor="practice-prompt">
            <textarea
              id="practice-prompt"
              value={form.practice.prompt}
              onChange={(e) => set({ practice: { ...form.practice, prompt: e.target.value } })}
              rows={2}
              className={areaClass}
              placeholder="Try changing the heading text…"
            />
          </Field>
          <Field label="Starter code" htmlFor="practice-starter">
            <textarea
              id="practice-starter"
              value={form.practice.starterCode}
              onChange={(e) =>
                set({ practice: { ...form.practice, starterCode: e.target.value } })
              }
              rows={4}
              spellCheck={false}
              className={monoAreaClass}
            />
          </Field>
        </div>
      )}

      {/* Practice tasks (gate the exam) */}
      <SectionLabel className="mt-7">2 · Practice tasks (must finish before the exam)</SectionLabel>
      <div className="mt-2.5 space-y-3.5">
        {form.practiceTasks.map((task, ti) => (
          <div key={ti} className="rounded-2xl border border-line-2 bg-navy/40 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-[14px]">Task {ti + 1}</b>
              <select
                aria-label={`Task ${ti + 1} type`}
                value={task.type}
                onChange={(e) => {
                  const tasks = [...form.practiceTasks];
                  tasks[ti] = { ...task, type: e.target.value === "bug" ? "bug" : "code" };
                  set({ practiceTasks: tasks });
                }}
                className="min-h-10 rounded-xl border border-line-2 bg-navy/60 px-3 text-[13px] font-bold"
              >
                <option value="code">Write code</option>
                <option value="bug">Fix the bug</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  set({ practiceTasks: form.practiceTasks.filter((_, i) => i !== ti) })
                }
                className="ml-auto min-h-10 rounded-xl border border-rose/45 bg-rose/10 px-3 py-2 text-[12.5px] font-extrabold text-rose active:scale-95"
              >
                Remove task
              </button>
            </div>
            <div className="mt-3 grid gap-3.5 sm:grid-cols-2">
              <Field label="Task title" htmlFor={`task-title-${ti}`}>
                <input
                  id={`task-title-${ti}`}
                  value={task.title}
                  onChange={(e) => {
                    const tasks = [...form.practiceTasks];
                    tasks[ti] = { ...task, title: e.target.value };
                    set({ practiceTasks: tasks });
                  }}
                  placeholder="e.g. Add a heading"
                  className={inputClass}
                />
              </Field>
              <Field
                label="Check contains (comma list)"
                htmlFor={`task-check-${ti}`}
                hint="Learner code must contain each piece, e.g. <h1, </h1>"
              >
                <input
                  id={`task-check-${ti}`}
                  value={task.checkContains.join(", ")}
                  onChange={(e) => {
                    const tasks = [...form.practiceTasks];
                    tasks[ti] = {
                      ...task,
                      checkContains: e.target.value.split(",").map((c) => c.trim()),
                    };
                    set({ practiceTasks: tasks });
                  }}
                  placeholder="<h1, </h1>"
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="mt-3.5 space-y-3.5">
              <Field label="Prompt" htmlFor={`task-prompt-${ti}`}>
                <textarea
                  id={`task-prompt-${ti}`}
                  value={task.prompt}
                  onChange={(e) => {
                    const tasks = [...form.practiceTasks];
                    tasks[ti] = { ...task, prompt: e.target.value };
                    set({ practiceTasks: tasks });
                  }}
                  rows={2}
                  className={areaClass}
                  placeholder="What exactly should the learner do?"
                />
              </Field>
              <Field label="Starter code" htmlFor={`task-starter-${ti}`}>
                <textarea
                  id={`task-starter-${ti}`}
                  value={task.starterCode}
                  onChange={(e) => {
                    const tasks = [...form.practiceTasks];
                    tasks[ti] = { ...task, starterCode: e.target.value };
                    set({ practiceTasks: tasks });
                  }}
                  rows={4}
                  spellCheck={false}
                  className={monoAreaClass}
                />
              </Field>
              <Field label="Hint (shown when stuck)" htmlFor={`task-hint-${ti}`}>
                <input
                  id={`task-hint-${ti}`}
                  value={task.hint}
                  onChange={(e) => {
                    const tasks = [...form.practiceTasks];
                    tasks[ti] = { ...task, hint: e.target.value };
                    set({ practiceTasks: tasks });
                  }}
                  placeholder="e.g. Headings use <h1> … </h1>"
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            set({
              practiceTasks: [
                ...form.practiceTasks,
                {
                  type: "code",
                  title: "",
                  prompt: "",
                  starterCode: "",
                  checkContains: [],
                  hint: "",
                },
              ],
            })
          }
          className={ghostBtn}
        >
          <Icon name="plus" size={16} /> Add practice task
        </button>
        {form.practiceTasks.length === 0 && (
          <p className="text-[12.5px] font-semibold text-faint">
            No tasks yet — without tasks, learners go straight from video to exam.
          </p>
        )}
      </div>

      {/* Exam */}
      <SectionLabel className="mt-7">3 · Exam</SectionLabel>
      <div className="mt-2.5 grid gap-4 sm:grid-cols-2">
        <Field label="Pass mark (%)" htmlFor="exam-pass">
          <input
            id="exam-pass"
            type="number"
            min={1}
            max={100}
            value={form.exam.passMark}
            onChange={(e) =>
              set({ exam: { ...form.exam, passMark: numberOr(e.target.value, 70) } })
            }
            className={inputClass}
          />
        </Field>
        <Field label="Time limit (seconds)" htmlFor="exam-duration">
          <input
            id="exam-duration"
            type="number"
            min={30}
            value={form.exam.durationSec}
            onChange={(e) =>
              set({ exam: { ...form.exam, durationSec: numberOr(e.target.value, 600) } })
            }
            className={inputClass}
          />
        </Field>
      </div>

      <div className="mt-4 space-y-3.5">
        {form.exam.questions.map((question, qi) => (
          <div key={qi} className="rounded-2xl border border-line-2 bg-navy/40 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-[14px]">Question {qi + 1}</b>
              <button
                type="button"
                disabled={form.exam.questions.length <= 1}
                onClick={() =>
                  set({
                    exam: {
                      ...form.exam,
                      questions: form.exam.questions.filter((_, i) => i !== qi),
                    },
                  })
                }
                className="ml-auto min-h-10 rounded-xl border border-rose/45 bg-rose/10 px-3 py-2 text-[12.5px] font-extrabold text-rose active:scale-95 disabled:opacity-40"
              >
                Remove question
              </button>
            </div>
            <div className="mt-3">
              <Field label="Question" htmlFor={`q-text-${qi}`}>
                <textarea
                  id={`q-text-${qi}`}
                  value={question.q}
                  onChange={(e) => {
                    const questions = [...form.exam.questions];
                    questions[qi] = { ...question, q: e.target.value };
                    set({ exam: { ...form.exam, questions } });
                  }}
                  rows={2}
                  className={areaClass}
                  placeholder="What does HTML stand for?"
                />
              </Field>
            </div>
            <p className="mb-1.5 mt-3.5 text-[13px] font-bold">
              Options — select the correct answer
            </p>
            <div className="space-y-2">
              {question.options.map((option, oi) => (
                <div key={oi} className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name={`q-${qi}-answer`}
                    aria-label={`Option ${oi + 1} is correct`}
                    checked={question.answer === oi}
                    onChange={() => {
                      const questions = [...form.exam.questions];
                      questions[qi] = { ...question, answer: oi };
                      set({ exam: { ...form.exam, questions } });
                    }}
                    className="h-5 w-5 shrink-0 accent-[#2dd4bf]"
                  />
                  <input
                    aria-label={`Question ${qi + 1} option ${oi + 1}`}
                    value={option}
                    onChange={(e) => {
                      const questions = [...form.exam.questions];
                      const options = [...question.options];
                      options[oi] = e.target.value;
                      questions[qi] = { ...question, options };
                      set({ exam: { ...form.exam, questions } });
                    }}
                    placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    aria-label={`Remove option ${oi + 1}`}
                    disabled={question.options.length <= 2}
                    onClick={() => {
                      const questions = [...form.exam.questions];
                      const options = question.options.filter((_, i) => i !== oi);
                      questions[qi] = {
                        ...question,
                        options,
                        answer:
                          question.answer === oi
                            ? 0
                            : question.answer > oi
                              ? question.answer - 1
                              : question.answer,
                      };
                      set({ exam: { ...form.exam, questions } });
                    }}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line-2 text-muted active:scale-95 disabled:opacity-40"
                  >
                    <Icon name="x" size={15} />
                  </button>
                </div>
              ))}
            </div>
            {question.options.length < 6 && (
              <button
                type="button"
                onClick={() => {
                  const questions = [...form.exam.questions];
                  questions[qi] = { ...question, options: [...question.options, ""] };
                  set({ exam: { ...form.exam, questions } });
                }}
                className="mt-2.5 min-h-10 rounded-xl border border-line-2 px-3.5 py-2 text-[13px] font-extrabold text-muted active:scale-95"
              >
                + Add option
              </button>
            )}
            <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
              <Field
                label="Weak-area tag"
                htmlFor={`q-tag-${qi}`}
                hint="Shown to learners who miss this, e.g. “Tags & elements”."
              >
                <input
                  id={`q-tag-${qi}`}
                  value={question.tag || ""}
                  onChange={(e) => {
                    const questions = [...form.exam.questions];
                    questions[qi] = { ...question, tag: e.target.value };
                    set({ exam: { ...form.exam, questions } });
                  }}
                  placeholder="e.g. Tags & elements"
                  className={inputClass}
                />
              </Field>
              <Field
                label="Review video at (seconds)"
                htmlFor={`q-ts-${qi}`}
                hint="Where in the video this is explained, e.g. 95 for 1:35."
              >
                <input
                  id={`q-ts-${qi}`}
                  type="number"
                  min={0}
                  value={question.videoTimestampSec ?? ""}
                  onChange={(e) => {
                    const questions = [...form.exam.questions];
                    questions[qi] = {
                      ...question,
                      videoTimestampSec: e.target.value
                        ? numberOr(e.target.value, 0)
                        : undefined,
                    };
                    set({ exam: { ...form.exam, questions } });
                  }}
                  placeholder="e.g. 95"
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="mt-3.5">
              <Field label="Explanation (shown after answering)" htmlFor={`q-explain-${qi}`}>
                <textarea
                  id={`q-explain-${qi}`}
                  value={question.explain}
                  onChange={(e) => {
                    const questions = [...form.exam.questions];
                    questions[qi] = { ...question, explain: e.target.value };
                    set({ exam: { ...form.exam, questions } });
                  }}
                  rows={2}
                  className={areaClass}
                />
              </Field>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            set({
              exam: {
                ...form.exam,
                questions: [
                  ...form.exam.questions,
                  { q: "", options: ["", ""], answer: 0, explain: "" },
                ],
              },
            })
          }
          className={ghostBtn}
        >
          <Icon name="plus" size={16} /> Add question
        </button>
      </div>

      {/* Cheat sheet */}
      <SectionLabel className="mt-7">
        4 · Cheat sheet content (PDF is generated with learner watermark)
      </SectionLabel>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
        No file upload — write the sections here and Kovimera generates each learner&apos;s
        personal watermarked PDF after they pass the exam.
      </p>
      <div className="mt-3 space-y-3.5">
        {form.cheatSheet.sections.map((section, si) => (
          <div key={si} className="rounded-2xl border border-line-2 bg-navy/40 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-[14px]">Section {si + 1}</b>
              <button
                type="button"
                disabled={form.cheatSheet.sections.length <= 1}
                onClick={() =>
                  set({
                    cheatSheet: {
                      ...form.cheatSheet,
                      sections: form.cheatSheet.sections.filter((_, i) => i !== si),
                    },
                  })
                }
                className="ml-auto min-h-10 rounded-xl border border-rose/45 bg-rose/10 px-3 py-2 text-[12.5px] font-extrabold text-rose active:scale-95 disabled:opacity-40"
              >
                Remove section
              </button>
            </div>
            <div className="mt-3 space-y-3.5">
              <Field label="Section heading" htmlFor={`sheet-heading-${si}`}>
                <input
                  id={`sheet-heading-${si}`}
                  value={section.heading}
                  onChange={(e) => {
                    const sections = [...form.cheatSheet.sections];
                    sections[si] = { ...section, heading: e.target.value };
                    set({ cheatSheet: { ...form.cheatSheet, sections } });
                  }}
                  placeholder="e.g. Tags to remember"
                  className={inputClass}
                />
              </Field>
              <Field label="Items (one per line)" htmlFor={`sheet-items-${si}`}>
                <textarea
                  id={`sheet-items-${si}`}
                  value={section.items.join("\n")}
                  onChange={(e) => {
                    const sections = [...form.cheatSheet.sections];
                    sections[si] = { ...section, items: e.target.value.split("\n") };
                    set({ cheatSheet: { ...form.cheatSheet, sections } });
                  }}
                  rows={4}
                  className={areaClass}
                  placeholder={"<h1> = biggest heading\n<p> = paragraph"}
                />
              </Field>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            set({
              cheatSheet: {
                ...form.cheatSheet,
                sections: [...form.cheatSheet.sections, { heading: "", items: [] }],
              },
            })
          }
          className={ghostBtn}
        >
          <Icon name="plus" size={16} /> Add section
        </button>
        <Field label="Cheat sheet code block (optional)" htmlFor="sheet-code">
          <textarea
            id="sheet-code"
            value={form.cheatSheet.code}
            onChange={(e) =>
              set({ cheatSheet: { ...form.cheatSheet, code: e.target.value } })
            }
            rows={5}
            spellCheck={false}
            className={monoAreaClass}
            placeholder={"<!DOCTYPE html>\n<html>…</html>"}
          />
        </Field>
      </div>

      {error && (
        <p
          className="mt-5 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold leading-relaxed text-rose"
          role="alert"
        >
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-line pt-5">
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave("draft")}
          className={ghostBtn}
        >
          {saving ? "Saving…" : "Save as draft"}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave("published")}
          className={primaryBtn}
        >
          <Icon name="rocket" size={16} />
          {saving ? "Saving…" : form.status === "published" ? "Save & keep published" : "Publish topic"}
        </button>
        <span className="text-[12.5px] font-semibold text-faint">
          Drafts are invisible to learners. Publishing checks the requirements above.
        </span>
      </div>
    </section>
  );
}
