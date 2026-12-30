import { config } from "./config";
import { ApiError, getToken, OFFLINE_MESSAGE } from "./api";

/**
 * Phase 3 API client — reels, live sessions, AI mentor, interview practice,
 * verified assessments, public certificate verification and talent search.
 * Shapes follow the Phase 3 server contract; normalization stays defensive
 * (missing fields fall back instead of crashing the page).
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
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

/** Whole seconds from now until an ISO timestamp (negative if past). */
export function secondsUntil(iso?: string): number {
  if (!iso) return 0;
  const diff = new Date(iso).getTime() - Date.now();
  return Number.isNaN(diff) ? 0 : Math.round(diff / 1000);
}

/** Friendly message for any thrown value (ApiError or otherwise). */
export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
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
function idOf(o: Json): string {
  return String(o.id ?? o._id ?? o.slug ?? o.username ?? o.title ?? o.name ?? "item");
}

/* ---------- shared shapes ---------- */

export interface Phase3Author {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  avatarColor?: string;
  level?: number;
  role?: string;
  verified?: boolean;
  headline?: string;
  targetRole?: string;
}

function normalizeAuthor(v: unknown): Phase3Author {
  const o = isObj(v) ? v : {};
  return {
    id: idOf(o),
    name: str(o.name) || "Learner",
    username: str(o.username) || "",
    avatarUrl: str(o.avatarUrl),
    avatarColor: str(o.avatarColor),
    level: o.level !== undefined ? num(o.level) : undefined,
    role: str(o.role),
    verified: o.verified === undefined ? undefined : Boolean(o.verified),
    headline: str(o.headline),
    targetRole: str(o.targetRole),
  };
}

/* ---------- reels ---------- */

export interface ReelQuiz {
  question: string;
  options: string[];
}

export interface Reel {
  id: string;
  title: string;
  body: string;
  code?: string;
  conceptSlug?: string;
  conceptTitle?: string;
  youtubeUrl?: string;
  youtubeId?: string;
  bg?: string;
  author: Phase3Author;
  likeCount: number;
  liked: boolean;
  saveCount: number;
  saved: boolean;
  commentCount: number;
  quiz?: ReelQuiz | null;
  quizDone: boolean;
  createdAt?: string;
}

export interface ReelComment {
  id: string;
  body: string;
  author: Phase3Author;
  createdAt?: string;
}

function normalizeReel(v: unknown): Reel {
  const o = isObj(v) ? v : {};
  const quiz = isObj(o.quiz) ? o.quiz : null;
  return {
    id: idOf(o),
    title: str(o.title) || "Untitled reel",
    body: str(o.body) || "",
    code: str(o.code),
    conceptSlug: str(o.conceptSlug),
    conceptTitle: str(o.conceptTitle),
    youtubeUrl: str(o.youtubeUrl),
    youtubeId: str(o.youtubeId),
    bg: str(o.bg),
    author: normalizeAuthor(o.author),
    likeCount: num(o.likeCount),
    liked: Boolean(o.liked),
    saveCount: num(o.saveCount),
    saved: Boolean(o.saved),
    commentCount: num(o.commentCount),
    quiz:
      quiz && str(quiz.question)
        ? { question: str(quiz.question)!, options: arr(quiz.options).map(String) }
        : null,
    quizDone: Boolean(o.quizDone),
    createdAt: str(o.createdAt),
  };
}

function normalizeReelComment(v: unknown): ReelComment {
  const o = isObj(v) ? v : {};
  return {
    id: idOf(o),
    body: str(o.body) || str(o.text) || "",
    author: normalizeAuthor(o.author),
    createdAt: str(o.createdAt),
  };
}

/* ---------- live sessions ---------- */

export type LiveStatus = "live" | "upcoming" | "ended";

export interface LiveSession {
  id: string;
  title: string;
  topic?: string;
  description?: string;
  host: Phase3Author;
  startsAt?: string;
  status: LiveStatus;
  participantCount: number;
  participants: Phase3Author[];
  joined: boolean;
  isHost: boolean;
  jitsiUrl?: string;
}

export interface LiveMessage {
  id: string;
  body: string;
  author: Phase3Author;
  createdAt?: string;
}

function normalizeLiveSession(v: unknown): LiveSession {
  const o = isObj(v) ? v : {};
  const rawStatus = (str(o.status) || "upcoming").toLowerCase();
  const status: LiveStatus =
    rawStatus === "live" ? "live" : rawStatus === "ended" ? "ended" : "upcoming";
  const participants = arr(o.participants).map(normalizeAuthor);
  return {
    id: idOf(o),
    title: str(o.title) || "Live session",
    topic: str(o.topic),
    description: str(o.description),
    host: normalizeAuthor(o.host),
    startsAt: str(o.startsAt),
    status,
    participantCount: o.participantCount !== undefined ? num(o.participantCount) : participants.length,
    participants,
    joined: Boolean(o.joined),
    isHost: Boolean(o.isHost),
    jitsiUrl: str(o.jitsiUrl),
  };
}

/* ---------- AI mentor ---------- */

export interface MentorMessage {
  role: "user" | "mentor";
  text: string;
  createdAt?: string;
}

export interface MentorChatSummary {
  id: string;
  title: string;
  conceptSlug?: string;
  hintLevel?: number;
  updatedAt?: string;
}

export interface MentorChat extends MentorChatSummary {
  messages: MentorMessage[];
  canShowAnswer: boolean;
}

export interface MentorReply {
  chatId: string;
  reply: string;
  hintLevel: number;
  canShowAnswer: boolean;
  mode?: string;
}

function normalizeMentorMessage(v: unknown): MentorMessage {
  const o = isObj(v) ? v : {};
  const role = (str(o.role) || "").toLowerCase();
  return {
    role: role === "user" || role === "learner" ? "user" : "mentor",
    text: str(o.text) || str(o.body) || str(o.content) || "",
    createdAt: str(o.createdAt),
  };
}

/* ---------- interview practice ---------- */

export interface InterviewMeta {
  topics: string[];
  levels: string[];
  totalQuestions: number;
  /** Questions available per topic (when the server reports them). */
  topicCounts: Record<string, number>;
  /** Questions available per "topic|level" pair (when reported). */
  topicLevelCounts: Record<string, number>;
}

export interface InterviewQuestion {
  id: string;
  topic?: string;
  level?: string;
  question: string;
  conceptSlug?: string;
  answered: boolean;
}

export interface WeakTopic {
  label: string;
  conceptSlug?: string;
}

export interface InterviewSession {
  id: string;
  topic?: string;
  level?: string;
  status: string;
  questions: InterviewQuestion[];
  score?: number;
  answeredCount?: number;
  totalCount?: number;
  weakTopics: WeakTopic[];
  createdAt?: string;
}

export interface InterviewAnswerResult {
  modelAnswer: string;
  keyPoints: string[];
  status: string;
  score?: number;
  answeredCount: number;
  totalCount: number;
  weakTopics: WeakTopic[];
}

export interface InterviewHistory {
  sessions: InterviewSession[];
  weakTopics: WeakTopic[];
  totalAnswered: number;
  avgRating?: number;
}

function labelOf(v: unknown): string {
  if (typeof v === "string") return v;
  if (isObj(v)) return str(v.label) || str(v.title) || str(v.name) || str(v.value) || str(v.id) || "";
  return v === undefined || v === null ? "" : String(v);
}

function normalizeWeakTopics(v: unknown): WeakTopic[] {
  return arr(v)
    .map((item) => {
      if (typeof item === "string") return { label: item };
      const o = isObj(item) ? item : {};
      return {
        label: str(o.label) || str(o.title) || str(o.topic) || str(o.name) || str(o.conceptSlug) || "",
        conceptSlug: str(o.conceptSlug) || str(o.slug),
      };
    })
    .filter((t) => t.label);
}

function normalizeInterviewSession(v: unknown): InterviewSession {
  const o = isObj(v) ? v : {};
  const questions = arr(o.questions).map((q) => {
    const qo = isObj(q) ? q : {};
    return {
      id: idOf(qo),
      topic: str(qo.topic),
      level: qo.level !== undefined ? labelOf(qo.level) : undefined,
      question: str(qo.question) || str(qo.title) || "",
      conceptSlug: str(qo.conceptSlug),
      answered: Boolean(qo.answered),
    };
  });
  return {
    id: idOf(o),
    topic: str(o.topic),
    level: o.level !== undefined ? labelOf(o.level) : undefined,
    status: str(o.status) || "active",
    questions,
    score: o.score !== undefined && o.score !== null ? num(o.score) : undefined,
    answeredCount: o.answeredCount !== undefined ? num(o.answeredCount) : undefined,
    totalCount: o.totalCount !== undefined ? num(o.totalCount) : questions.length || undefined,
    weakTopics: normalizeWeakTopics(o.weakTopics),
    createdAt: str(o.createdAt),
  };
}

/* ---------- assessments & certificates ---------- */

export interface Assessment {
  level: number;
  title: string;
  skillName: string;
  questionCount: number;
  durationMinutes: number;
  passMark: number;
  cooldownUntil?: string;
  bestScore?: number;
  verified: boolean;
}

export interface AssessmentQuestion {
  id: string;
  question: string;
  options: string[];
  conceptSlug?: string;
}

export interface AssessmentAttempt {
  id: string;
  level: number;
  skillName: string;
  expiresAt?: string;
  questions: AssessmentQuestion[];
}

export interface AssessmentResult {
  passed: boolean;
  score: number;
  correctCount: number;
  totalCount: number;
  certificate: { code: string; verifyUrl?: string } | null;
  skillName: string;
  cooldownUntil?: string;
}

export interface Certificate {
  code: string;
  skillName: string;
  score: number;
  level?: number;
  issuedAt?: string;
  learner: Phase3Author;
  projectTitle?: string;
  projectLiveUrl?: string;
  projectGithubUrl?: string;
}

function normalizeCertificate(v: unknown): Certificate {
  const o = isObj(v) ? v : {};
  return {
    code: str(o.code) || "",
    skillName: str(o.skillName) || str(o.skill) || "Verified skill",
    score: num(o.score),
    level: o.level !== undefined ? num(o.level) : undefined,
    issuedAt: str(o.issuedAt) || str(o.createdAt),
    learner: normalizeAuthor(o.learner ?? o.user),
    projectTitle: str(o.projectTitle),
    projectLiveUrl: str(o.projectLiveUrl),
    projectGithubUrl: str(o.projectGithubUrl),
  };
}

/* ---------- talent search ---------- */

export interface TalentSkill {
  name: string;
  score?: number;
  level?: number;
  certificateCode?: string;
}

export interface TalentProject {
  title: string;
  liveUrl?: string;
  githubUrl?: string;
}

export interface TalentEntry {
  user: Phase3Author;
  verifiedSkills: TalentSkill[];
  projects: TalentProject[];
  endorsementCount: number;
}

function normalizeTalentEntry(v: unknown): TalentEntry {
  const o = isObj(v) ? v : {};
  return {
    user: normalizeAuthor(o.user ?? o),
    verifiedSkills: arr(o.verifiedSkills ?? o.skills).map((s) => {
      const so = isObj(s) ? s : {};
      return {
        name: typeof s === "string" ? s : str(so.name) || str(so.skillName) || str(so.title) || "Skill",
        score: so.score !== undefined ? num(so.score) : undefined,
        level: so.level !== undefined ? num(so.level) : undefined,
        certificateCode: str(so.certificateCode),
      };
    }),
    projects: arr(o.projects).map((p) => {
      const po = isObj(p) ? p : {};
      return {
        title: str(po.title) || str(po.name) || "Project",
        liveUrl: str(po.liveUrl) || str(po.live) || str(po.url),
        githubUrl: str(po.githubUrl) || str(po.codeUrl) || str(po.repoUrl),
      };
    }),
    endorsementCount:
      o.endorsementCount !== undefined ? num(o.endorsementCount) : arr(o.endorsements).length,
  };
}

/* ---------- the client ---------- */

export const phase3 = {
  /* reels */
  async reels(): Promise<Reel[]> {
    const data = await request("/api/reels");
    const o = isObj(data) ? data : {};
    return arr(o.reels ?? data).map(normalizeReel);
  },
  async createReel(input: {
    title: string;
    body: string;
    code?: string;
    conceptSlug?: string;
    youtubeUrl?: string;
  }): Promise<Reel> {
    const data = await request("/api/reels", { method: "POST", body: input });
    const o = isObj(data) ? data : {};
    return normalizeReel(o.reel ?? o);
  },
  async likeReel(id: string): Promise<{ liked: boolean; likeCount: number }> {
    const data = await request(`/api/reels/${encodeURIComponent(id)}/like`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return { liked: Boolean(o.liked), likeCount: num(o.likeCount) };
  },
  async saveReel(id: string): Promise<{ saved: boolean; saveCount: number }> {
    const data = await request(`/api/reels/${encodeURIComponent(id)}/save`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return { saved: Boolean(o.saved), saveCount: num(o.saveCount) };
  },
  async reelComments(id: string): Promise<ReelComment[]> {
    const data = await request(`/api/reels/${encodeURIComponent(id)}/comments`);
    const o = isObj(data) ? data : {};
    return arr(o.comments ?? data).map(normalizeReelComment);
  },
  async addReelComment(id: string, body: string): Promise<ReelComment> {
    const data = await request(`/api/reels/${encodeURIComponent(id)}/comments`, {
      method: "POST",
      body: { body },
    });
    const o = isObj(data) ? data : {};
    return normalizeReelComment(o.comment ?? o);
  },
  async answerReelQuiz(
    id: string,
    choice: number,
  ): Promise<{ correct: boolean; explanation?: string; xpAwarded: number }> {
    const data = await request(`/api/reels/${encodeURIComponent(id)}/quiz`, {
      method: "POST",
      body: { choice },
    });
    const o = isObj(data) ? data : {};
    return {
      correct: Boolean(o.correct),
      explanation: str(o.explanation),
      xpAwarded: num(o.xpAwarded),
    };
  },

  /* live sessions */
  async liveSessions(): Promise<LiveSession[]> {
    const data = await request("/api/live");
    const o = isObj(data) ? data : {};
    return arr(o.sessions ?? data).map(normalizeLiveSession);
  },
  async createLiveSession(input: {
    title: string;
    topic?: string;
    description?: string;
    startsAt?: string;
    startNow?: boolean;
  }): Promise<LiveSession> {
    const data = await request("/api/live", { method: "POST", body: input });
    const o = isObj(data) ? data : {};
    return normalizeLiveSession(o.session ?? o);
  },
  async liveSession(id: string): Promise<LiveSession> {
    const data = await request(`/api/live/${encodeURIComponent(id)}`);
    const o = isObj(data) ? data : {};
    return normalizeLiveSession(o.session ?? o);
  },
  async liveAction(id: string, action: "join" | "start" | "end"): Promise<LiveSession> {
    const data = await request(`/api/live/${encodeURIComponent(id)}/${action}`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return normalizeLiveSession(o.session ?? o);
  },
  async liveMessages(id: string): Promise<LiveMessage[]> {
    const data = await request(`/api/live/${encodeURIComponent(id)}/messages`);
    const o = isObj(data) ? data : {};
    return arr(o.messages ?? data).map((m) => {
      const mo = isObj(m) ? m : {};
      return {
        id: idOf(mo),
        body: str(mo.body) || str(mo.text) || "",
        author: normalizeAuthor(mo.author),
        createdAt: str(mo.createdAt),
      };
    });
  },
  async sendLiveMessage(id: string, body: string): Promise<LiveMessage> {
    const data = await request(`/api/live/${encodeURIComponent(id)}/messages`, {
      method: "POST",
      body: { body },
    });
    const o = isObj(data) ? data : {};
    const mo = isObj(o.message) ? o.message : o;
    return {
      id: idOf(mo),
      body: str(mo.body) || body,
      author: normalizeAuthor(mo.author),
      createdAt: str(mo.createdAt),
    };
  },

  /* AI mentor */
  async mentorChat(input: {
    message: string;
    conceptSlug?: string;
    chatId?: string;
  }): Promise<MentorReply> {
    const data = await request("/api/mentor/chat", { method: "POST", body: input });
    const o = isObj(data) ? data : {};
    return {
      chatId: String(o.chatId ?? o.id ?? input.chatId ?? ""),
      reply: str(o.reply) || str(o.text) || str(o.message) || "",
      hintLevel: num(o.hintLevel),
      canShowAnswer: Boolean(o.canShowAnswer),
      mode: str(o.mode),
    };
  },
  async mentorChats(): Promise<MentorChatSummary[]> {
    const data = await request("/api/mentor/chats");
    const o = isObj(data) ? data : {};
    return arr(o.chats ?? data).map((c) => {
      const co = isObj(c) ? c : {};
      return {
        id: idOf(co),
        title: str(co.title) || "Mentor chat",
        conceptSlug: str(co.conceptSlug),
        hintLevel: co.hintLevel !== undefined ? num(co.hintLevel) : undefined,
        updatedAt: str(co.updatedAt) || str(co.createdAt),
      };
    });
  },
  async mentorChatById(id: string): Promise<MentorChat> {
    const data = await request(`/api/mentor/chats/${encodeURIComponent(id)}`);
    const o = isObj(data) ? data : {};
    const co = isObj(o.chat) ? o.chat : o;
    return {
      id: idOf(co),
      title: str(co.title) || "Mentor chat",
      conceptSlug: str(co.conceptSlug),
      messages: arr(co.messages).map(normalizeMentorMessage),
      hintLevel: co.hintLevel !== undefined ? num(co.hintLevel) : undefined,
      canShowAnswer: Boolean(co.canShowAnswer),
      updatedAt: str(co.updatedAt) || str(co.createdAt),
    };
  },
  async mentorReveal(id: string): Promise<string> {
    const data = await request(`/api/mentor/chats/${encodeURIComponent(id)}/reveal`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return str(o.answer) || str(o.reply) || str(o.text) || "";
  },

  /* interview practice */
  async interviewMeta(): Promise<InterviewMeta> {
    const data = await request("/api/interview/meta");
    const o = isObj(data) ? data : {};
    const countOf = (v: unknown): number | undefined => {
      if (!isObj(v)) return undefined;
      const raw =
        v.count ?? v.questionCount ?? v.available ?? v.availableCount ?? v.total ?? v.questions;
      return raw !== undefined && raw !== null && !Array.isArray(raw) ? num(raw) : undefined;
    };
    const topicCounts: Record<string, number> = {};
    const topicLevelCounts: Record<string, number> = {};
    // Topics may arrive as objects carrying their own counts.
    for (const item of arr(o.topics)) {
      const label = labelOf(item);
      const count = countOf(item);
      if (label && count !== undefined) topicCounts[label] = count;
      if (label && isObj(item)) {
        for (const lv of arr(item.levels)) {
          const levelLabel = labelOf(lv);
          const levelCount = countOf(lv);
          if (levelLabel && levelCount !== undefined)
            topicLevelCounts[`${label}|${levelLabel}`] = levelCount;
        }
        if (isObj(item.levelCounts)) {
          for (const [levelLabel, value] of Object.entries(item.levelCounts)) {
            if (typeof value === "number") topicLevelCounts[`${label}|${levelLabel}`] = value;
          }
        }
      }
    }
    // Or as a separate map / list of counts.
    for (const source of [o.topicCounts, o.countsByTopic, o.availableByTopic, o.counts]) {
      if (isObj(source)) {
        for (const [label, value] of Object.entries(source)) {
          if (typeof value === "number") topicCounts[label] = value;
          else {
            const count = countOf(value);
            if (count !== undefined) topicCounts[label] = count;
          }
        }
      } else {
        for (const item of arr(source)) {
          if (!isObj(item)) continue;
          const label = labelOf(item.topic ?? item);
          const count = countOf(item);
          if (!label || count === undefined) continue;
          const levelLabel = item.level !== undefined ? labelOf(item.level) : "";
          if (levelLabel) topicLevelCounts[`${label}|${levelLabel}`] = count;
          else topicCounts[label] = count;
        }
      }
    }
    return {
      topics: arr(o.topics).map(labelOf).filter(Boolean),
      levels: arr(o.levels).map(labelOf).filter(Boolean),
      totalQuestions: num(o.totalQuestions),
      topicCounts,
      topicLevelCounts,
    };
  },
  async startInterview(input: {
    topic: string;
    level: string;
    count: number;
  }): Promise<InterviewSession> {
    const data = await request("/api/interview/sessions", { method: "POST", body: input });
    const o = isObj(data) ? data : {};
    return normalizeInterviewSession(o.session ?? o);
  },
  async interviewSession(id: string): Promise<InterviewSession> {
    const data = await request(`/api/interview/sessions/${encodeURIComponent(id)}`);
    const o = isObj(data) ? data : {};
    return normalizeInterviewSession(o.session ?? o);
  },
  async answerInterview(
    sessionId: string,
    input: { questionId: string; answer: string; selfRating: number },
  ): Promise<InterviewAnswerResult> {
    const data = await request(
      `/api/interview/sessions/${encodeURIComponent(sessionId)}/answer`,
      { method: "POST", body: input },
    );
    const o = isObj(data) ? data : {};
    const s = isObj(o.session) ? o.session : {};
    return {
      modelAnswer: str(o.modelAnswer) || "",
      keyPoints: arr(o.keyPoints).map((k) => labelOf(k)).filter(Boolean),
      status: str(s.status) || "active",
      score: s.score !== undefined && s.score !== null ? num(s.score) : undefined,
      answeredCount: num(s.answeredCount),
      totalCount: num(s.totalCount),
      weakTopics: normalizeWeakTopics(s.weakTopics ?? o.weakTopics),
    };
  },
  async interviewHistory(): Promise<InterviewHistory> {
    const data = await request("/api/interview/history");
    const o = isObj(data) ? data : {};
    return {
      sessions: arr(o.sessions).map(normalizeInterviewSession),
      weakTopics: normalizeWeakTopics(o.weakTopics),
      totalAnswered: num(o.totalAnswered),
      avgRating: o.avgRating !== undefined && o.avgRating !== null ? num(o.avgRating) : undefined,
    };
  },

  /* assessments & certificates */
  async assessments(): Promise<Assessment[]> {
    const data = await request("/api/assessments");
    const o = isObj(data) ? data : {};
    return arr(o.assessments ?? data).map((a) => {
      const ao = isObj(a) ? a : {};
      return {
        level: num(ao.level),
        title: str(ao.title) || `Level ${num(ao.level)}`,
        skillName: str(ao.skillName) || str(ao.skill) || "",
        questionCount: num(ao.questionCount, 10),
        durationMinutes: num(ao.durationMinutes, 15),
        passMark: num(ao.passMark),
        cooldownUntil: str(ao.cooldownUntil) || undefined,
        bestScore: ao.bestScore !== undefined && ao.bestScore !== null ? num(ao.bestScore) : undefined,
        verified: Boolean(ao.verified),
      };
    });
  },
  async startAssessment(level: number): Promise<AssessmentAttempt> {
    const data = await request(`/api/assessments/${level}/start`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    const ao = isObj(o.attempt) ? o.attempt : o;
    return {
      id: idOf(ao),
      level: num(ao.level, level),
      skillName: str(ao.skillName) || "",
      expiresAt: str(ao.expiresAt),
      questions: arr(ao.questions).map((q) => {
        const qo = isObj(q) ? q : {};
        return {
          id: idOf(qo),
          question: str(qo.question) || str(qo.title) || "",
          options: arr(qo.options).map(String),
          conceptSlug: str(qo.conceptSlug),
        };
      }),
    };
  },
  async submitAssessment(
    attemptId: string,
    input: {
      answers: number[];
      questionIds: string[];
      projectTitle: string;
      projectLiveUrl?: string;
      projectGithubUrl?: string;
      explain: string;
    },
  ): Promise<AssessmentResult> {
    // Server contract: answers is an object of questionId -> choice index.
    const answers: Record<string, number> = {};
    input.questionIds.forEach((qid, i) => {
      answers[qid] = input.answers[i] ?? -1;
    });
    const data = await request(
      `/api/assessments/attempts/${encodeURIComponent(attemptId)}/submit`,
      {
        method: "POST",
        body: {
          answers,
          projectTitle: input.projectTitle,
          projectLiveUrl: input.projectLiveUrl,
          projectGithubUrl: input.projectGithubUrl,
          explain: input.explain,
        },
      },
    );
    const o = isObj(data) ? data : {};
    const cert = isObj(o.certificate) ? o.certificate : null;
    return {
      passed: Boolean(o.passed),
      score: num(o.score),
      correctCount: num(o.correctCount),
      totalCount: num(o.totalCount),
      certificate: cert && str(cert.code) ? { code: str(cert.code)!, verifyUrl: str(cert.verifyUrl) } : null,
      skillName: str(o.skillName) || "",
      cooldownUntil: str(o.cooldownUntil) || undefined,
    };
  },
  async verifyCertificate(
    code: string,
  ): Promise<{ certificate: Certificate; valid: boolean }> {
    const data = await request(`/api/verify/${encodeURIComponent(code)}`, { auth: false });
    const o = isObj(data) ? data : {};
    return {
      certificate: normalizeCertificate(o.certificate ?? o),
      valid: o.valid === undefined ? true : Boolean(o.valid),
    };
  },
  async myCertificates(): Promise<Certificate[]> {
    const data = await request("/api/certificates/me");
    const o = isObj(data) ? data : {};
    return arr(o.certificates ?? data).map(normalizeCertificate);
  },

  /* talent search (public) */
  async talent(filters: {
    q?: string;
    skill?: string;
    level?: string;
    role?: string;
  }): Promise<TalentEntry[]> {
    const params = new URLSearchParams();
    if (filters.q?.trim()) params.set("q", filters.q.trim());
    if (filters.skill?.trim()) params.set("skill", filters.skill.trim());
    if (filters.level?.trim()) params.set("level", filters.level.trim());
    if (filters.role?.trim()) params.set("role", filters.role.trim());
    const qs = params.toString();
    const data = await request(`/api/talent${qs ? `?${qs}` : ""}`, { auth: false });
    const o = isObj(data) ? data : {};
    return arr(o.talent ?? data).map(normalizeTalentEntry);
  },
};
