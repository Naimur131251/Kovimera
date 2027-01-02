import { config } from "./config";
import { ApiError, getToken, OFFLINE_MESSAGE } from "./api";

/**
 * Phase 5 API client — technology tracks (HTML first): watch → exam →
 * cheat sheet, plus the Admin/Moderator content panel.
 * Shapes follow the Phase 5 server contract; normalization stays defensive
 * (missing fields fall back instead of crashing the page), same as phase3.ts.
 */

type Json = Record<string, unknown>;

async function request<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.auth !== false) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(OFFLINE_MESSAGE, 0, true);
  }
  const data = (await res.json().catch(() => null)) as Json | unknown[] | null;
  if (!res.ok) {
    const msg =
      (data && !Array.isArray(data) && (str(data.message) || str(data.error))) ||
      `Something went wrong (${res.status}). Please try again.`;
    // Keep the whole payload: exam/start 403s carry cooldownUntil, etc.
    throw new ApiError(msg, res.status, false, data);
  }
  return data as T;
}

/** Extra fields the server sent with an error (e.g. cooldownUntil). */
export function errorData(e: unknown): Json {
  return e instanceof ApiError && isObj(e.data) ? e.data : {};
}

/* ---------- tiny normalization helpers ---------- */
function isObj(v: unknown): v is Json {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v : undefined;
}
function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function stringList(raw: unknown): string[] {
  if (typeof raw === "string") return raw ? [raw] : [];
  return arr(raw)
    .map((v) => (typeof v === "string" ? v : str(isObj(v) ? v.text : undefined) || ""))
    .filter(Boolean);
}

/* ---------- learner: tech tracks ---------- */

export type TechTopicStatus = "locked" | "current" | "passed";

export interface TechTopicSummary {
  slug: string;
  title: string;
  summary?: string;
  order: number;
  minutes?: number;
  status: TechTopicStatus;
  hasVideo: boolean;
  examPassed: boolean;
  bestScore?: number;
  draft?: boolean;
}

export interface TechModule {
  title: string;
  topics: TechTopicSummary[];
}

export interface TechTrack {
  slug: string;
  name: string;
  description?: string;
  totalTopics: number;
  passedCount: number;
  percent: number;
  modules: TechModule[];
}

export interface TopicProgress {
  status: TechTopicStatus;
  watchedPercent: number;
  videoCompleted: boolean;
  /** Practice task ids the learner finished (map or array on the wire). */
  practiceDone: string[];
  practiceTotal: number;
  practiceCompleted: boolean;
  examPassed: boolean;
  bestScore?: number;
  attempts: number;
  cooldownUntil?: string;
  cheatSheetUnlocked: boolean;
  staffUnlimited?: boolean;
}

export type VideoLanguage = "en" | "bn";
export type VideoVoice = "man" | "woman";
export type VideoVariantKey = "enMan" | "enWoman" | "bnMan" | "bnWoman";
export interface VideoVariant {
  url: string;
  youtubeId: string;
  kind: "youtube" | "file" | "";
}
export type TopicVideos = Record<VideoVariantKey, VideoVariant>;
export interface TopicCaptions {
  en: string;
  bn: string;
}
export interface VideoPreferences {
  language: VideoLanguage;
  voice: VideoVoice;
  cc: boolean;
}
export const EMPTY_VIDEOS: TopicVideos = {
  enMan: { url: "", youtubeId: "", kind: "" },
  enWoman: { url: "", youtubeId: "", kind: "" },
  bnMan: { url: "", youtubeId: "", kind: "" },
  bnWoman: { url: "", youtubeId: "", kind: "" },
};
function normalizeVideos(raw: unknown): TopicVideos {
  const o = isObj(raw) ? raw : {};
  const out = { ...EMPTY_VIDEOS };
  (Object.keys(EMPTY_VIDEOS) as VideoVariantKey[]).forEach((key) => {
    const v = o[key];
    if (typeof v === "string") {
      out[key] = { url: v, youtubeId: "", kind: v ? "file" : "" };
    } else if (isObj(v)) {
      out[key] = {
        url: str(v.url) || "",
        youtubeId: str(v.youtubeId) || "",
        kind: v.kind === "youtube" || v.kind === "file" ? v.kind : "",
      };
    }
  });
  return out;
}
function normalizeCaptions(raw: unknown): TopicCaptions {
  const o = isObj(raw) ? raw : {};
  return {
    en: typeof o.en === "string" ? o.en : "",
    bn: typeof o.bn === "string" ? o.bn : "",
  };
}

export interface TechTopicDetail {
  slug: string;
  title: string;
  summary?: string;
  moduleTitle?: string;
  order: number;
  minutes?: number;
  lesson: { what: string; why: string; how: string; codeExample?: string };
  practice: { prompt: string; starterCode: string } | null;
  practiceTasks: PracticeTask[];
  hasVideo: boolean;
  youtubeId?: string;
  videoUrl?: string;
  videos: TopicVideos;
  captions: TopicCaptions;
  videoDurationSec?: number;
}

export interface PracticeTask {
  id: string;
  type: "code" | "bug";
  title: string;
  prompt: string;
  starterCode: string;
  hint?: string;
}

export interface Watermark {
  name: string;
  email?: string;
  date?: string;
}

export interface TechTopicPage {
  topic: TechTopicDetail;
  progress: TopicProgress;
  watermark: Watermark;
}

export interface ExamQuestion {
  id: string;
  q: string;
  options: string[];
}

export interface ExamStart {
  attemptId: string;
  expiresAt?: string;
  durationSec: number;
  passMark: number;
  questions: ExamQuestion[];
}

export interface ExamAnswerResult {
  id: string;
  correct: boolean;
  chosen?: number;
  answer?: number;
  explain?: string;
  tag?: string;
  videoTimestampSec?: number;
}

export interface WeakArea {
  tag: string;
  count: number;
  videoTimestampSec?: number;
}

export interface ExamSubmitResult {
  passed: boolean;
  score: number;
  passMark: number;
  results: ExamAnswerResult[];
  cooldownUntil?: string;
  cheatSheetUnlocked: boolean;
  nextTopicSlug?: string;
  certificateCode?: string;
  weakAreas: WeakArea[];
}

export interface CheatSheet {
  title: string;
  sections: { heading: string; items: string[] }[];
  code?: string;
  verifyCode?: string;
  watermark: Watermark;
}

function normalizeStatus(v: unknown): TechTopicStatus {
  return v === "passed" || v === "current" ? v : "locked";
}

function normalizeTopicSummary(raw: unknown): TechTopicSummary {
  const o = isObj(raw) ? raw : {};
  return {
    slug: str(o.slug) || "",
    title: str(o.title) || "Untitled topic",
    summary: str(o.summary),
    order: num(o.order),
    minutes: o.minutes !== undefined ? num(o.minutes) : undefined,
    status: normalizeStatus(o.status),
    hasVideo: Boolean(o.hasVideo),
    examPassed: Boolean(o.examPassed),
    bestScore: o.bestScore !== undefined && o.bestScore !== null ? num(o.bestScore) : undefined,
  };
}

function normalizeModules(o: Json): TechModule[] {
  if (Array.isArray(o.modules)) {
    return o.modules.map((m) => {
      const mo = isObj(m) ? m : {};
      return {
        title: str(mo.title) || "Module",
        topics: arr(mo.topics).map(normalizeTopicSummary).filter((t) => t.slug),
      };
    });
  }
  // Defensive: flat topics[] grouped by moduleTitle.
  const groups = new Map<string, TechTopicSummary[]>();
  arr(o.topics).forEach((t) => {
    const to = isObj(t) ? t : {};
    const title = str(to.moduleTitle) || "Topics";
    const list = groups.get(title) || [];
    list.push(normalizeTopicSummary(t));
    groups.set(title, list);
  });
  return [...groups.entries()].map(([title, topics]) => ({
    title,
    topics: topics.filter((t) => t.slug),
  }));
}

function normalizePracticeDone(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (isObj(raw))
    return Object.entries(raw)
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k);
  return [];
}

function normalizeProgress(raw: unknown): TopicProgress {
  const o = isObj(raw) ? raw : {};
  const practiceDone = normalizePracticeDone(o.practiceDone);
  const practiceTotal = num(o.practiceTotal);
  return {
    status: normalizeStatus(o.status),
    watchedPercent: Math.max(0, Math.min(100, num(o.watchedPercent))),
    videoCompleted: Boolean(o.videoCompleted),
    practiceDone,
    practiceTotal,
    practiceCompleted: Boolean(
      o.practiceCompleted ?? (practiceTotal > 0 && practiceDone.length >= practiceTotal),
    ),
    examPassed: Boolean(o.examPassed),
    bestScore: o.bestScore !== undefined && o.bestScore !== null ? num(o.bestScore) : undefined,
    attempts: num(o.attempts),
    cooldownUntil: str(o.cooldownUntil),
    cheatSheetUnlocked: Boolean(o.cheatSheetUnlocked ?? o.examPassed),
    staffUnlimited: Boolean(o.staffUnlimited),
  };
}

function normalizeWatermark(raw: unknown): Watermark {
  const o = isObj(raw) ? raw : {};
  return { name: str(o.name) || "Kovimera learner", email: str(o.email), date: str(o.date) };
}

const topicPath = (trackSlug: string, slug: string) =>
  `/api/tech-tracks/${encodeURIComponent(trackSlug)}/topics/${encodeURIComponent(slug)}`;

export const tech = {
  async tracks(): Promise<TechTrack[]> {
    const data = await request("/api/tech-tracks");
    const o = isObj(data) ? data : {};
    return arr(o.tracks ?? data).map((t) => {
      const to = isObj(t) ? t : {};
      const modules = normalizeModules(to);
      const all = modules.flatMap((m) => m.topics);
      const total = to.totalTopics !== undefined ? num(to.totalTopics) : all.length;
      const passed =
        to.passedCount !== undefined
          ? num(to.passedCount)
          : all.filter((x) => x.status === "passed").length;
      return {
        slug: str(to.slug) || "html",
        name: str(to.name) || "HTML",
        description: str(to.description),
        totalTopics: total,
        passedCount: passed,
        percent:
          to.percent !== undefined
            ? Math.max(0, Math.min(100, num(to.percent)))
            : total
              ? Math.round((passed / total) * 100)
              : 0,
        modules,
      };
    });
  },

  async topic(trackSlug: string, slug: string): Promise<TechTopicPage> {
    const data = await request(topicPath(trackSlug, slug));
    const o = isObj(data) ? data : {};
    const t = isObj(o.topic) ? o.topic : o;
    const lesson = isObj(t.lesson) ? t.lesson : {};
    const practice = isObj(t.practice) ? t.practice : null;
    return {
      topic: {
        slug: str(t.slug) || slug,
        title: str(t.title) || "Topic",
        summary: str(t.summary),
        moduleTitle: str(t.moduleTitle),
        order: num(t.order),
        minutes: t.minutes !== undefined ? num(t.minutes) : undefined,
        lesson: {
          what: str(lesson.what) || "",
          why: str(lesson.why) || "",
          how: str(lesson.how) || "",
          codeExample: str(lesson.codeExample) || str(lesson.code),
        },
        practice: practice
          ? { prompt: str(practice.prompt) || "", starterCode: str(practice.starterCode) || "" }
          : null,
        practiceTasks: arr(t.practiceTasks).map((task, i) => {
          const to = isObj(task) ? task : {};
          return {
            id: str(to.id) || String(i),
            type: to.type === "bug" ? ("bug" as const) : ("code" as const),
            title: str(to.title) || `Task ${i + 1}`,
            prompt: str(to.prompt) || "",
            starterCode: str(to.starterCode) || "",
            hint: str(to.hint),
          };
        }),
        hasVideo: Boolean(t.hasVideo ?? t.youtubeId),
        youtubeId: str(t.youtubeId),
        videoUrl: str(t.videoUrl),
        videos: normalizeVideos(t.videos),
        captions: normalizeCaptions(t.captions),
        videoDurationSec:
          t.videoDurationSec !== undefined && t.videoDurationSec !== null
            ? num(t.videoDurationSec)
            : undefined,
      },
      progress: normalizeProgress(o.progress),
      watermark: normalizeWatermark(o.watermark),
    };
  },

  async watch(
    trackSlug: string,
    slug: string,
    input: { watchedPercent: number; completed: boolean },
  ): Promise<TopicProgress> {
    const data = await request(`${topicPath(trackSlug, slug)}/watch`, {
      method: "POST",
      body: input,
    });
    const o = isObj(data) ? data : {};
    return normalizeProgress(o.progress ?? o);
  },

  async examStart(trackSlug: string, slug: string): Promise<ExamStart> {
    const data = await request(`${topicPath(trackSlug, slug)}/exam/start`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return {
      attemptId: str(o.attemptId) || "",
      expiresAt: str(o.expiresAt),
      durationSec: num(o.durationSec, 600),
      passMark: num(o.passMark, 70),
      questions: arr(o.questions).map((q, i) => {
        const qo = isObj(q) ? q : {};
        return {
          id: str(qo.id) || String(i),
          q: str(qo.q) || str(qo.question) || "",
          options: stringList(qo.options),
        };
      }),
    };
  },

  async examSubmit(
    trackSlug: string,
    slug: string,
    input: { attemptId: string; answers: Record<string, number>; tabSwitches: number },
  ): Promise<ExamSubmitResult> {
    const data = await request(`${topicPath(trackSlug, slug)}/exam/submit`, {
      method: "POST",
      body: input,
    });
    const o = isObj(data) ? data : {};
    return {
      passed: Boolean(o.passed),
      score: num(o.score),
      passMark: num(o.passMark, 70),
      results: arr(o.results).map((r) => {
        const ro = isObj(r) ? r : {};
        return {
          id: str(ro.id) || "",
          correct: Boolean(ro.correct),
          chosen: ro.chosen !== undefined && ro.chosen !== null ? num(ro.chosen) : undefined,
          answer: ro.answer !== undefined && ro.answer !== null ? num(ro.answer) : undefined,
          explain: str(ro.explain) || str(ro.explanation),
          tag: str(ro.tag),
          videoTimestampSec:
            ro.videoTimestampSec !== undefined && ro.videoTimestampSec !== null
              ? num(ro.videoTimestampSec)
              : undefined,
        };
      }),
      weakAreas: arr(o.weakAreas).map((w) => {
        const wo = isObj(w) ? w : {};
        return {
          tag: str(wo.tag) || "This topic",
          count: num(wo.count, 1),
          videoTimestampSec:
            wo.videoTimestampSec !== undefined && wo.videoTimestampSec !== null
              ? num(wo.videoTimestampSec)
              : undefined,
        };
      }),
      cooldownUntil: str(o.cooldownUntil),
      cheatSheetUnlocked: Boolean(o.cheatSheetUnlocked ?? o.passed),
      nextTopicSlug: str(o.nextTopicSlug),
      certificateCode: str(o.certificateCode),
    };
  },

  async cheatSheet(trackSlug: string, slug: string): Promise<CheatSheet> {
    const data = await request(`${topicPath(trackSlug, slug)}/cheatsheet`);
    const o = isObj(data) ? data : {};
    const sheet = isObj(o.cheatSheet) ? o.cheatSheet : o;
    return {
      title: str(sheet.title) || "Cheat sheet",
      sections: arr(sheet.sections).map((s) => {
        const so = isObj(s) ? s : {};
        return { heading: str(so.heading) || "Notes", items: stringList(so.items) };
      }),
      code: str(sheet.code),
      verifyCode: str(sheet.verifyCode) || str(o.verifyCode),
      watermark: normalizeWatermark(sheet.watermark ?? o.watermark),
    };
  },

  async cheatSheetToken(
    trackSlug: string,
    slug: string,
  ): Promise<{ token: string; expiresAt?: string; url: string }> {
    const data = await request(`${topicPath(trackSlug, slug)}/cheatsheet-token`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return {
      token: str(o.token) || "",
      expiresAt: str(o.expiresAt),
      url: str(o.url) || `/api/cheatsheets/${encodeURIComponent(slug)}`,
    };
  },

  /**
   * Fetch the watermarked PDF as a blob for in-app viewing only.
   * The caller shows it in an iframe via an object URL — there is
   * deliberately no download link anywhere in the UI.
   */
  async cheatSheetPdfBlob(url: string, token: string): Promise<Blob> {
    const full = /^https?:\/\//.test(url)
      ? url
      : `${config.apiUrl}${url.startsWith("/") ? "" : "/"}${url}`;
    const withToken = token && !/[?&]token=/.test(full)
      ? `${full}${full.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`
      : full;
    const headers: Record<string, string> = {};
    const auth = getToken();
    if (auth) headers.Authorization = `Bearer ${auth}`;
    let res: Response;
    try {
      res = await fetch(withToken, { headers });
    } catch {
      throw new ApiError(OFFLINE_MESSAGE, 0, true);
    }
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as Json | null;
      const msg =
        (data && (str(data.message) || str(data.error))) ||
        `Could not open the PDF (${res.status}). Please try again.`;
      throw new ApiError(msg, res.status, false, data);
    }
    return res.blob();
  },

  async practiceComplete(
    trackSlug: string,
    slug: string,
    taskId: string,
    code: string,
  ): Promise<{ ok: boolean; correct: boolean; feedback: string; practiceDoneCount: number; practiceTotal: number }> {
    const data = await request(
      `${topicPath(trackSlug, slug)}/practice/${encodeURIComponent(taskId)}/complete`,
      { method: "POST", body: { code } },
    );
    const o = isObj(data) ? data : {};
    return {
      ok: Boolean(o.ok ?? o.correct),
      correct: Boolean(o.correct ?? o.ok),
      feedback: str(o.feedback) || "",
      practiceDoneCount: num(o.practiceDoneCount),
      practiceTotal: num(o.practiceTotal),
    };
  },

  async doubts(trackSlug: string, slug: string): Promise<Doubt[]> {
    const data = await request(`${topicPath(trackSlug, slug)}/doubts`);
    const o = isObj(data) ? data : {};
    return arr(o.doubts ?? data).map(normalizeDoubt);
  },

  async askDoubt(
    trackSlug: string,
    slug: string,
    input: { question: string; timestampSec?: number },
  ): Promise<Doubt> {
    const data = await request(`${topicPath(trackSlug, slug)}/doubts`, {
      method: "POST",
      body: input,
    });
    const o = isObj(data) ? data : {};
    return normalizeDoubt(o.doubt ?? o);
  },

  async projects(trackSlug: string): Promise<TechProject[]> {
    const data = await request(`/api/tech-tracks/${encodeURIComponent(trackSlug)}/projects`);
    const o = isObj(data) ? data : {};
    return arr(o.projects ?? data).map(normalizeProject);
  },

  async submitProject(
    trackSlug: string,
    projectId: string,
    input: { liveUrl: string; githubUrl: string; note: string },
  ): Promise<ProjectSubmission | null> {
    const data = await request(
      `/api/tech-tracks/${encodeURIComponent(trackSlug)}/projects/${encodeURIComponent(projectId)}/submit`,
      { method: "POST", body: input },
    );
    const o = isObj(data) ? data : {};
    const sub = o.submission ?? o.mySubmission ?? o;
    return isObj(sub) && (sub.id || sub.liveUrl) ? normalizeSubmission(sub) : null;
  },

  async revision(): Promise<TechRevision> {
    const data = await request("/api/tech-revision");
    const o = isObj(data) ? data : {};
    const due = arr(o.due).map(normalizeRevisionItem);
    return {
      due,
      upcoming: arr(o.upcoming).map(normalizeRevisionItem),
      dueCount: o.dueCount !== undefined ? num(o.dueCount) : due.length,
    };
  },

  async revisionStart(
    slug: string,
  ): Promise<{ attemptId: string; questions: ExamQuestion[]; stage?: number }> {
    const data = await request(`/api/tech-revision/${encodeURIComponent(slug)}/start`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return {
      attemptId: str(o.attemptId) || "",
      stage: o.stage !== undefined ? num(o.stage) : undefined,
      questions: arr(o.questions).map((q, i) => {
        const qo = isObj(q) ? q : {};
        return {
          id: str(qo.id) || String(i),
          q: str(qo.q) || str(qo.question) || "",
          options: stringList(qo.options),
        };
      }),
    };
  },

  async revisionSubmit(
    slug: string,
    input: { attemptId: string; answers: Record<string, number> },
  ): Promise<{ score: number; passed: boolean; nextDueAt?: string; stage?: number }> {
    const data = await request(`/api/tech-revision/${encodeURIComponent(slug)}/submit`, {
      method: "POST",
      body: input,
    });
    const o = isObj(data) ? data : {};
    return {
      score: num(o.score),
      passed: Boolean(o.passed),
      nextDueAt: str(o.nextDueAt),
      stage: o.stage !== undefined ? num(o.stage) : undefined,
    };
  },

  /** Remember language/voice/CC on the learner profile (localStorage too). */
  async saveVideoPreferences(prefs: VideoPreferences): Promise<void> {
    await request("/api/users/me", { method: "PATCH", body: { videoPreferences: prefs } });
  },

  /** Staff quick-set of a topic video (Settings form). */
  async setTopicVideo(slug: string, videoUrl: string): Promise<void> {
    await request(`/api/admin/tech-topics/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: { videoUrl },
    });
  },
};

export interface Doubt {
  id: string;
  question: string;
  timestampSec?: number;
  answer?: string;
  status: string;
  createdAt?: string;
  answeredBy?: string;
  topicSlug?: string;
  topicTitle?: string;
  learner?: { name: string; username: string };
}

function normalizeDoubt(raw: unknown): Doubt {
  const o = isObj(raw) ? raw : {};
  const learner = isObj(o.learner) ? o.learner : null;
  const answeredBy = isObj(o.answeredBy) ? o.answeredBy : null;
  return {
    id: String(o.id ?? o._id ?? ""),
    question: str(o.question) || "",
    timestampSec:
      o.timestampSec !== undefined && o.timestampSec !== null ? num(o.timestampSec) : undefined,
    answer: str(o.answer),
    status: str(o.status) || (o.answer ? "answered" : "open"),
    createdAt: str(o.createdAt),
    answeredBy: str(o.answeredBy) || (answeredBy ? str(answeredBy.name) : undefined),
    topicSlug: str(o.topicSlug),
    topicTitle: str(o.topicTitle),
    learner: learner
      ? { name: str(learner.name) || "Learner", username: str(learner.username) || "" }
      : undefined,
  };
}

export interface ProjectSubmission {
  id: string;
  liveUrl?: string;
  githubUrl?: string;
  note?: string;
  state: string;
  feedback?: string;
  createdAt?: string;
  projectTitle?: string;
  learner?: { name: string; username: string };
}

function normalizeSubmission(raw: unknown): ProjectSubmission {
  const o = isObj(raw) ? raw : {};
  const learner = isObj(o.learner) ? o.learner : null;
  return {
    id: String(o.id ?? o._id ?? ""),
    liveUrl: str(o.liveUrl),
    githubUrl: str(o.githubUrl),
    note: str(o.note),
    state: str(o.state) || str(o.status) || "submitted",
    feedback: str(o.feedback),
    createdAt: str(o.createdAt),
    projectTitle: str(o.projectTitle),
    learner: learner
      ? { name: str(learner.name) || "Learner", username: str(learner.username) || "" }
      : undefined,
  };
}

export interface TechProject {
  id: string;
  moduleTitle?: string;
  kind: "mini" | "final";
  title: string;
  brief: string;
  requirements: string[];
  mySubmission: ProjectSubmission | null;
}

function normalizeProject(raw: unknown): TechProject {
  const o = isObj(raw) ? raw : {};
  return {
    id: String(o.id ?? o._id ?? o.slug ?? ""),
    moduleTitle: str(o.moduleTitle),
    kind: o.kind === "final" ? "final" : "mini",
    title: str(o.title) || "Project",
    brief: str(o.brief) || str(o.description) || "",
    requirements: stringList(o.requirements),
    mySubmission: isObj(o.mySubmission) ? normalizeSubmission(o.mySubmission) : null,
  };
}

export interface RevisionItemInfo {
  topicSlug: string;
  topicTitle: string;
  stage?: number;
  dueAt?: string;
}

export interface TechRevision {
  due: RevisionItemInfo[];
  upcoming: RevisionItemInfo[];
  dueCount: number;
}

function normalizeRevisionItem(raw: unknown): RevisionItemInfo {
  const o = isObj(raw) ? raw : {};
  return {
    topicSlug: str(o.topicSlug) || str(o.slug) || "",
    topicTitle: str(o.topicTitle) || str(o.title) || "Topic",
    stage: o.stage !== undefined ? num(o.stage) : undefined,
    dueAt: str(o.dueAt),
  };
}

/* ---------- offline cheat sheet (saved inside the app only) ---------- */

const SHEET_KEY = (slug: string) => `kovimera_cheatsheet_${slug}`;

export interface SavedCheatSheet {
  sheet: CheatSheet;
  savedAt: string;
}

export function readSavedCheatSheet(slug: string): SavedCheatSheet | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SHEET_KEY(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCheatSheet;
    return parsed && parsed.sheet && Array.isArray(parsed.sheet.sections) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCheatSheetOffline(slug: string, sheet: CheatSheet): SavedCheatSheet {
  const saved: SavedCheatSheet = { sheet, savedAt: new Date().toISOString() };
  window.localStorage.setItem(SHEET_KEY(slug), JSON.stringify(saved));
  return saved;
}

/* ---------- Admin / Moderator content panel ---------- */

export interface AdminTopicSummary {
  slug: string;
  title: string;
  summary?: string;
  order: number;
  minutes?: number;
  status: "draft" | "published";
  hasVideo: boolean;
  questionCount: number;
}

export interface AdminTrack {
  slug: string;
  name: string;
  description?: string;
  totalTopics: number;
  publishedCount: number;
  draftCount: number;
  modules: { title: string; topics: AdminTopicSummary[] }[];
}

export interface AdminExamQuestion {
  q: string;
  options: string[];
  answer: number;
  explain: string;
  tag?: string;
  videoTimestampSec?: number;
}

export interface AdminPracticeTask {
  id?: string;
  type: "code" | "bug";
  title: string;
  prompt: string;
  starterCode: string;
  checkContains: string[];
  hint: string;
}

export interface AdminTopicFull {
  slug: string;
  trackSlug: string;
  moduleTitle: string;
  title: string;
  summary: string;
  order: number;
  minutes: number;
  lesson: { what: string; why: string; how: string; codeExample: string };
  practice: { prompt: string; starterCode: string } | null;
  practiceTasks: AdminPracticeTask[];
  videoUrl: string;
  videos: Record<VideoVariantKey, string>;
  captions: TopicCaptions;
  scripts: TopicCaptions;
  videoDurationSec?: number;
  exam: { passMark: number; durationSec: number; questions: AdminExamQuestion[] };
  cheatSheet: { sections: { heading: string; items: string[] }[]; code: string };
  status: "draft" | "published";
}

/** Payload for POST /api/admin/content/topics and PATCH .../topics/:slug. */
export interface AdminTopicPayload {
  trackSlug: string;
  moduleTitle: string;
  title: string;
  summary: string;
  order: number;
  minutes: number;
  lesson: { what: string; why: string; how: string; codeExample: string };
  practice: { prompt: string; starterCode: string } | null;
  practiceTasks: AdminPracticeTask[];
  videoUrl: string;
  videos: Record<VideoVariantKey, string>;
  captions: TopicCaptions;
  scripts: TopicCaptions;
  videoDurationSec?: number;
  exam: { passMark: number; durationSec: number; questions: AdminExamQuestion[] };
  cheatSheet: { sections: { heading: string; items: string[] }[]; code: string };
  status: "draft" | "published";
}

function normalizeAdminTopicSummary(raw: unknown): AdminTopicSummary {
  const o = isObj(raw) ? raw : {};
  return {
    slug: str(o.slug) || "",
    title: str(o.title) || "Untitled topic",
    summary: str(o.summary),
    order: num(o.order),
    minutes: o.minutes !== undefined ? num(o.minutes) : undefined,
    status: o.status === "published" ? "published" : "draft",
    hasVideo: Boolean(o.hasVideo ?? o.videoUrl ?? o.youtubeId),
    questionCount: num(
      o.questionCount ??
        (isObj(o.exam) ? arr(o.exam.questions).length : arr(o.questions).length),
    ),
  };
}

function normalizeAdminModules(o: Json): AdminTrack["modules"] {
  if (Array.isArray(o.modules)) {
    return o.modules.map((m) => {
      const mo = isObj(m) ? m : {};
      return {
        title: str(mo.title) || "Module",
        topics: arr(mo.topics)
          .map(normalizeAdminTopicSummary)
          .filter((t) => t.slug)
          .sort((a, b) => a.order - b.order),
      };
    });
  }
  const groups = new Map<string, AdminTopicSummary[]>();
  arr(o.topics).forEach((t) => {
    const to = isObj(t) ? t : {};
    const title = str(to.moduleTitle) || "Topics";
    const list = groups.get(title) || [];
    list.push(normalizeAdminTopicSummary(t));
    groups.set(title, list);
  });
  return [...groups.entries()].map(([title, topics]) => ({
    title,
    topics: topics.filter((t) => t.slug).sort((a, b) => a.order - b.order),
  }));
}

export interface AdminProject {
  id: string;
  trackSlug: string;
  moduleTitle: string;
  kind: "mini" | "final";
  title: string;
  brief: string;
  requirements: string[];
  status?: string;
}

export interface AdminProjectPayload {
  trackSlug: string;
  moduleTitle: string;
  kind: "mini" | "final";
  title: string;
  brief: string;
  requirements: string[];
}

export const adminContent = {
  async tracks(): Promise<AdminTrack[]> {
    const data = await request("/api/admin/content/tracks");
    const o = isObj(data) ? data : {};
    return arr(o.tracks ?? data).map((t) => {
      const to = isObj(t) ? t : {};
      const modules = normalizeAdminModules(to);
      const all = modules.flatMap((m) => m.topics);
      return {
        slug: str(to.slug) || "",
        name: str(to.name) || "Track",
        description: str(to.description),
        totalTopics: to.totalTopics !== undefined ? num(to.totalTopics) : all.length,
        publishedCount:
          to.publishedCount !== undefined
            ? num(to.publishedCount)
            : all.filter((x) => x.status === "published").length,
        draftCount:
          to.draftCount !== undefined
            ? num(to.draftCount)
            : all.filter((x) => x.status === "draft").length,
        modules,
      };
    });
  },

  async createTrack(input: { slug: string; name: string; description: string }): Promise<void> {
    await request("/api/admin/content/tracks", { method: "POST", body: input });
  },

  async updateTrack(
    slug: string,
    input: { name?: string; description?: string },
  ): Promise<void> {
    await request(`/api/admin/content/tracks/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: input,
    });
  },

  async topic(slug: string): Promise<AdminTopicFull> {
    const data = await request(`/api/admin/content/topics/${encodeURIComponent(slug)}`);
    const o = isObj(data) ? data : {};
    const t = isObj(o.topic) ? o.topic : o;
    const lesson = isObj(t.lesson) ? t.lesson : {};
    const practice = isObj(t.practice) ? t.practice : null;
    const exam = isObj(t.exam) ? t.exam : {};
    const sheet = isObj(t.cheatSheet) ? t.cheatSheet : {};
    return {
      slug: str(t.slug) || slug,
      trackSlug: str(t.trackSlug) || str(t.track) || "html",
      moduleTitle: str(t.moduleTitle) || "",
      title: str(t.title) || "",
      summary: str(t.summary) || "",
      order: num(t.order),
      minutes: num(t.minutes, 10),
      lesson: {
        what: str(lesson.what) || "",
        why: str(lesson.why) || "",
        how: str(lesson.how) || "",
        codeExample: str(lesson.codeExample) || str(lesson.code) || "",
      },
      practice: practice
        ? { prompt: str(practice.prompt) || "", starterCode: str(practice.starterCode) || "" }
        : null,
      practiceTasks: arr(t.practiceTasks).map((task) => {
        const to = isObj(task) ? task : {};
        return {
          id: str(to.id),
          type: to.type === "bug" ? ("bug" as const) : ("code" as const),
          title: str(to.title) || "",
          prompt: str(to.prompt) || "",
          starterCode: str(to.starterCode) || "",
          checkContains: stringList(to.checkContains),
          hint: str(to.hint) || "",
        };
      }),
      videoUrl: str(t.videoUrl) || "",
      videos: (() => {
        const v = normalizeVideos(t.videos);
        return {
          enMan: v.enMan.url, enWoman: v.enWoman.url,
          bnMan: v.bnMan.url, bnWoman: v.bnWoman.url,
        };
      })(),
      captions: normalizeCaptions(t.captions),
      scripts: normalizeCaptions(t.scripts),
      videoDurationSec:
        t.videoDurationSec !== undefined && t.videoDurationSec !== null
          ? num(t.videoDurationSec)
          : undefined,
      exam: {
        passMark: num(exam.passMark, 70),
        durationSec: num(exam.durationSec, 600),
        questions: arr(exam.questions).map((q) => {
          const qo = isObj(q) ? q : {};
          return {
            q: str(qo.q) || str(qo.question) || "",
            options: stringList(qo.options),
            answer: num(qo.answer ?? qo.correctIndex),
            explain: str(qo.explain) || str(qo.explanation) || "",
            tag: str(qo.tag),
            videoTimestampSec:
              qo.videoTimestampSec !== undefined && qo.videoTimestampSec !== null
                ? num(qo.videoTimestampSec)
                : undefined,
          };
        }),
      },
      cheatSheet: {
        sections: arr(sheet.sections).map((s) => {
          const so = isObj(s) ? s : {};
          return { heading: str(so.heading) || "", items: stringList(so.items) };
        }),
        code: str(sheet.code) || "",
      },
      status: t.status === "published" ? "published" : "draft",
    };
  },

  async createTopic(payload: AdminTopicPayload): Promise<void> {
    await request("/api/admin/content/topics", { method: "POST", body: payload });
  },

  async updateTopic(slug: string, payload: Partial<AdminTopicPayload>): Promise<void> {
    await request(`/api/admin/content/topics/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  /** Lesson-pack import: patch existing topics from one JSON file. */
  async importTopics(
    topics: unknown[],
  ): Promise<{ slug: string; ok: boolean; error?: string }[]> {
    const data = await request("/api/admin/content/import", {
      method: "POST",
      body: { topics },
    });
    const o = isObj(data) ? data : {};
    return arr(o.results).map((r) => {
      const ro = isObj(r) ? r : {};
      return { slug: str(ro.slug) || "?", ok: Boolean(ro.ok), error: str(ro.error) };
    });
  },

  async deleteTopic(slug: string): Promise<void> {
    await request(`/api/admin/content/topics/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    });
  },

  async projects(): Promise<AdminProject[]> {
    const data = await request("/api/admin/content/projects");
    const o = isObj(data) ? data : {};
    return arr(o.projects ?? data).map((raw) => {
      const po = isObj(raw) ? raw : {};
      return {
        id: String(po.id ?? po._id ?? po.slug ?? ""),
        trackSlug: str(po.trackSlug) || "html",
        moduleTitle: str(po.moduleTitle) || "",
        kind: po.kind === "final" ? ("final" as const) : ("mini" as const),
        title: str(po.title) || "",
        brief: str(po.brief) || str(po.description) || "",
        requirements: stringList(po.requirements),
        status: str(po.status),
      };
    });
  },

  async createProject(payload: AdminProjectPayload): Promise<void> {
    await request("/api/admin/content/projects", { method: "POST", body: payload });
  },

  async updateProject(id: string, payload: Partial<AdminProjectPayload>): Promise<void> {
    await request(`/api/admin/content/projects/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async deleteProject(id: string): Promise<void> {
    await request(`/api/admin/content/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  async projectSubmissions(): Promise<ProjectSubmission[]> {
    const data = await request("/api/admin/content/project-submissions");
    const o = isObj(data) ? data : {};
    return arr(o.submissions ?? data).map(normalizeSubmission);
  },

  async reviewSubmission(
    id: string,
    input: { state: "approved" | "changes-requested"; feedback: string },
  ): Promise<void> {
    await request(`/api/admin/content/project-submissions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    });
  },

  async doubts(): Promise<Doubt[]> {
    const data = await request("/api/admin/content/doubts");
    const o = isObj(data) ? data : {};
    return arr(o.doubts ?? data).map(normalizeDoubt);
  },

  async answerDoubt(id: string, answer: string): Promise<void> {
    await request(`/api/admin/content/doubts/${encodeURIComponent(id)}/answer`, {
      method: "POST",
      body: { answer },
    });
  },

  /** Admin only: promote/demote by username. */
  async setUserRole(
    username: string,
    role: string,
  ): Promise<{ username: string; role: string }> {
    const data = await request(
      `/api/admin/users/by-username/${encodeURIComponent(username)}/role`,
      { method: "PATCH", body: { role } },
    );
    const o = isObj(data) ? data : {};
    const user = isObj(o.user) ? o.user : o;
    return {
      username: str(user.username) || username,
      role: str(user.role) || role,
    };
  },
};

/** Staff = admin or moderator (server enforces this too). */
export function isStaff(role?: string): boolean {
  return role === "admin" || role === "moderator";
}
