import { config } from "./config";
import type {
  ActivityDay,
  AppNotification,
  AvailabilityWindow,
  Booking,
  Challenge,
  ChatMessage,
  Comment,
  Comparison,
  ComparisonDetail,
  Concept,
  Conversation,
  Endorsement,
  ExploreData,
  Group,
  HomeData,
  LearnData,
  Lesson,
  LevelGroup,
  Mentor,
  MentorSlot,
  MentorRequest,
  Mission,
  Mistake,
  Post,
  PostAuthor,
  PostType,
  Profile,
  RevisionAnswer,
  RevisionData,
  RevisionItem,
  Story,
  StudyBuddy,
  User,
} from "./types";

/**
 * API layer. All endpoints live here so the client can be re-pointed at the
 * final server contract by editing this one file. Responses are normalized
 * defensively (wrapped or bare, alternate field names) because the client
 * and server are being built in parallel.
 */

const TOKEN_KEY = "kovimera_token";
const USER_KEY = "kovimera_user";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}
export function setSession(token: string, user: User) {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function updateStoredUser(user: User) {
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}
export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

/* ---------- Phase 4: offline completion queue ---------- */
export interface QueuedCompletion {
  slug: string;
  answers: number[];
  score: number;
  queuedAt: string;
}
const QUEUE_KEY = "kovimera_offline_queue";
export function readOfflineQueue(): QueuedCompletion[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(QUEUE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
export function queueOfflineCompletion(item: Omit<QueuedCompletion, "queuedAt">) {
  const queue = readOfflineQueue().filter((q) => q.slug !== item.slug);
  queue.push({ ...item, queuedAt: new Date().toISOString() });
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}
export function writeOfflineQueue(queue: QueuedCompletion[]) {
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export class ApiError extends Error {
  status: number;
  offline: boolean;
  /** Whole server payload on HTTP errors (e.g. cooldownUntil on a 403). */
  data?: unknown;
  constructor(message: string, status = 0, offline = false, data?: unknown) {
    super(message);
    this.status = status;
    this.offline = offline;
    this.data = data;
  }
}

/* ---------- Phase 5: device identity for sessions ---------- */
const DEVICE_KEY = "kovimera_device_id";

/** Stable per-browser device id (localStorage uuid), sent on auth calls. */
export function getDeviceId(): string {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

/** Short human label like "Chrome on Windows" for the sessions list. */
export function getDeviceName(): string {
  if (typeof window === "undefined") return "This device";
  const ua = window.navigator.userAgent;
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /opr\/|opera/i.test(ua)
      ? "Opera"
      : /chrome|crios/i.test(ua)
        ? "Chrome"
        : /firefox|fxios/i.test(ua)
          ? "Firefox"
          : /safari/i.test(ua)
            ? "Safari"
            : "Browser";
  const platform = /android/i.test(ua)
    ? "Android"
    : /iphone|ipad|ipod/i.test(ua)
      ? "iOS"
      : /windows/i.test(ua)
        ? "Windows"
        : /macintosh|mac os/i.test(ua)
          ? "macOS"
          : /linux/i.test(ua)
            ? "Linux"
            : "";
  return platform ? `${browser} on ${platform}` : browser;
}

function deviceFields(): { deviceId: string; deviceName: string } {
  return { deviceId: getDeviceId(), deviceName: getDeviceName() };
}

export interface SessionInfo {
  id: string;
  deviceName: string;
  createdAt?: string;
  lastSeenAt?: string;
  current: boolean;
}

export const OFFLINE_MESSAGE =
  "We can't reach the Kovimera server right now. Check that it is running, then try again.";

type Json = Record<string, unknown>;

/* Short-lived GET cache: revisiting a page within 20s renders instantly
   instead of showing a skeleton again. Mutations clear it; live surfaces
   (messages, notifications, stories, revision) are never cached. */
const getCache = new Map<string, { at: number; data: unknown }>();
const CACHE_TTL_MS = 20_000;
const NO_CACHE = /(messages|conversations|notifications|stories|revision|doubts|bookings|availability)/;

async function request<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const method = options.method || "GET";
  const cacheKey = method === "GET" && !NO_CACHE.test(path) ? `${getToken() || "guest"}:${path}` : null;
  if (cacheKey) {
    const hit = getCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data as T;
  }
  if (method !== "GET") getCache.clear();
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
    throw new ApiError(msg, res.status, false, data);
  }
  if (cacheKey) getCache.set(cacheKey, { at: Date.now(), data });
  return data as T;
}

/** Try endpoints in order; only fall through on 404 (route not implemented). */
async function requestAny<T = unknown>(
  paths: string[],
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let lastError: unknown = null;
  for (const path of paths) {
    try {
      return await request<T>(path, options);
    } catch (e) {
      lastError = e;
      if (!(e instanceof ApiError) || e.status !== 404) throw e;
    }
  }
  throw lastError;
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
function unwrap(data: unknown, keys: string[]): unknown {
  if (Array.isArray(data)) return data;
  if (isObj(data)) {
    for (const k of keys) if (data[k] !== undefined) return data[k];
  }
  return data;
}
function prettifySlug(slug: string): string {
  return slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}
function idOf(o: Json): string {
  return String(o.id ?? o._id ?? o.slug ?? o.username ?? o.title ?? o.name ?? "item");
}

export function normalizeAuthor(raw: unknown): PostAuthor {
  const o = isObj(raw) ? raw : {};
  return {
    id: idOf(o),
    name: str(o.name) || str(o.username) || "Learner",
    username: str(o.username) || "",
    verified: Boolean(o.verified ?? o.isVerified),
    level: o.level !== undefined ? num(o.level) : undefined,
    headline: str(o.headline) || str(o.targetRole),
    avatarUrl: str(o.avatarUrl) || str(o.avatar),
    avatarColor: str(o.avatarColor),
    isFollowing:
      typeof o.isFollowing === "boolean"
        ? o.isFollowing
        : typeof o.following === "boolean"
          ? o.following
          : undefined,
    role: str(o.role),
  };
}

export function normalizeEndorsements(raw: unknown): Endorsement[] {
  return arr(raw).map((e) => {
    const o = isObj(e) ? e : {};
    const mentor = isObj(o.mentor) ? o.mentor : {};
    return {
      mentorName: str(o.mentorName) || str(mentor.name) || str(o.name) || "Mentor",
      mentorUsername: str(o.mentorUsername) || str(mentor.username),
      text: str(o.text) || str(o.body) || "",
      createdAt: str(o.createdAt),
    };
  }).filter((e) => e.text);
}

export function normalizeActivity(raw: unknown): ActivityDay[] {
  return arr(raw).map((d) => {
    const o = isObj(d) ? d : {};
    return {
      date: str(o.date) || str(o.day) || "",
      count: num(o.count ?? o.xp ?? o.value),
    };
  });
}

export function normalizeUser(raw: unknown): User {
  const o = isObj(raw) ? raw : {};
  const stats = isObj(o.stats) ? o.stats : {};
  return {
    id: idOf(o),
    name: str(o.name) || str(o.username) || "Learner",
    username: str(o.username) || "",
    email: str(o.email),
    headline: str(o.headline),
    targetRole: str(o.targetRole) || str(o.target_role),
    bio: str(o.bio),
    location: str(o.location),
    avatarUrl: str(o.avatarUrl) || str(o.avatar),
    avatarColor: str(o.avatarColor),
    verified: Boolean(o.verified ?? o.isVerified),
    level: num(o.level ?? stats.level, 0),
    xp: num(o.xp ?? stats.xp),
    streak: num(o.streak ?? stats.streak),
    followers: num(o.followers ?? o.followersCount ?? stats.followers),
    following: num(
      typeof o.following === "number" ? o.following : (o.followingCount ?? stats.following),
    ),
    isFollowing:
      typeof o.isFollowing === "boolean"
        ? o.isFollowing
        : typeof o.following === "boolean"
          ? o.following
          : undefined,
    joinedAt: str(o.joinedAt) || str(o.createdAt),
    track: str(o.track),
    role: str(o.role),
    endorsements: o.endorsements !== undefined ? normalizeEndorsements(o.endorsements) : undefined,
    activity: o.activity !== undefined ? normalizeActivity(o.activity) : undefined,
  };
}

export function normalizePost(raw: unknown): Post {
  const o = isObj(raw) ? raw : {};
  const reactions = isObj(o.reactions) ? o.reactions : {};
  const counts = isObj(o.counts) ? o.counts : {};
  const typeRaw = String(o.type || "progress").toLowerCase();
  const type: PostType =
    typeRaw === "project" || typeRaw === "question" ? (typeRaw as PostType) : "progress";
  return {
    id: idOf(o),
    type,
    title: str(o.title),
    body: str(o.body) || str(o.content) || str(o.text) || "",
    tags: arr(o.tags).map(String).filter(Boolean),
    link: str(o.link) || str(o.url) || str(o.liveUrl),
    author: normalizeAuthor(o.author ?? o.user),
    helpful: num(o.helpful ?? reactions.helpful ?? counts.helpful),
    inspiring: num(o.inspiring ?? reactions.inspiring ?? counts.inspiring),
    myReactions: arr(o.myReactions ?? o.myReaction).map(String),
    commentsCount: num(o.commentsCount ?? o.commentCount ?? counts.comments ?? arr(o.comments).length),
    saved: Boolean(o.saved ?? o.isSaved),
    createdAt: str(o.createdAt),
    group: (() => {
      const g = isObj(o.group) ? o.group : null;
      const slug = (g && str(g.slug)) || str(o.groupSlug);
      if (!slug) return null;
      return {
        slug,
        name: (g && str(g.name)) || str(o.groupName) || prettifySlug(slug),
        emoji: (g && str(g.emoji)) || str(o.groupEmoji),
      };
    })(),
  };
}

function normalizeConcept(raw: unknown, fallbackLevel = 0): Concept {
  const o = isObj(raw) ? raw : {};
  const statusRaw = String(o.status || "").toLowerCase();
  const status: Concept["status"] =
    statusRaw === "done" || statusRaw === "completed" || o.completed || o.proven
      ? "done"
      : statusRaw === "locked" || o.locked
        ? "locked"
        : "current";
  return {
    id: idOf(o),
    slug: str(o.slug) || idOf(o),
    title: str(o.title) || str(o.name) || "Concept",
    subtitle: str(o.subtitle) || str(o.summary) || str(o.description),
    level: num(o.level, fallbackLevel),
    minutes: o.minutes !== undefined ? num(o.minutes) : undefined,
    xp: o.xp !== undefined ? num(o.xp) : undefined,
    status,
    score: typeof o.score === "number" ? o.score : undefined,
    track: str(o.track),
  };
}


export function normalizeChallenge(raw: unknown): Challenge {
  const o = isObj(raw) ? raw : {};
  return {
    id: o.id !== undefined ? idOf(o) : undefined,
    title: str(o.title) || "Weekly challenge",
    body: str(o.body) || str(o.desc) || str(o.description) || "",
    description: str(o.description) || str(o.body),
    endsAt: str(o.endsAt) || str(o.ends_at),
    participants: o.participants !== undefined ? num(o.participants) : undefined,
    joined: Boolean(o.joined),
    xp: o.xp !== undefined ? num(o.xp) : undefined,
  };
}

function normalizeStory(raw: unknown): Story {
  const o = isObj(raw) ? raw : {};
  return {
    id: idOf(o),
    author: normalizeAuthor(o.author ?? o.user),
    text: str(o.text) || str(o.body) || "",
    bg: str(o.bg) || str(o.background) || "teal",
    createdAt: str(o.createdAt),
    expiresAt: str(o.expiresAt),
    seen: Boolean(o.seen),
    mine: Boolean(o.mine ?? o.isMine),
  };
}

function normalizeGroup(raw: unknown): Group {
  const o = isObj(raw) ? raw : {};
  return {
    id: idOf(o),
    slug: str(o.slug) || idOf(o),
    name: str(o.name) || str(o.title) || "Group",
    description: str(o.description) || str(o.desc),
    emoji: str(o.emoji) || str(o.icon),
    track: str(o.track),
    level: o.level !== undefined && o.level !== null ? num(o.level) : undefined,
    memberCount: num(o.memberCount ?? o.members),
    joined: Boolean(o.joined ?? o.isMember),
    postCount: num(o.postCount ?? o.postsCount ?? arr(o.posts).length),
  };
}

function normalizeMessage(raw: unknown): ChatMessage {
  const o = isObj(raw) ? raw : {};
  return {
    id: idOf(o),
    fromMe: Boolean(o.fromMe ?? o.mine ?? o.isMine),
    text: o.deleted ? "" : str(o.text) || str(o.body) || "",
    createdAt: str(o.createdAt),
    deleted: Boolean(o.deleted),
  };
}

function normalizeMission(raw: unknown): Mission {
  const o = isObj(raw) ? raw : {};
  const tasks = arr(o.tasks).map((t) => {
    const to = isObj(t) ? t : {};
    return {
      id: String(to.id ?? to.key ?? to.slug ?? ""),
      label: str(to.label) || str(to.title) || "Task",
      description: str(to.description) || str(to.desc) || str(to.body),
      xp: num(to.xp),
      done: Boolean(to.done ?? to.completed),
      href: str(to.href) || str(to.link) || str(to.url) || "/home",
    };
  }).filter((t) => t.id);
  return {
    date: str(o.date),
    tasks,
    earnedXp: num(o.earnedXp, tasks.filter((t) => t.done).reduce((a, t) => a + t.xp, 0)),
    totalXp: num(o.totalXp, tasks.reduce((a, t) => a + t.xp, 0)),
    completedCount: num(o.completedCount, tasks.filter((t) => t.done).length),
  };
}

function normalizeRevisionItem(raw: unknown): RevisionItem {
  const o = isObj(raw) ? raw : {};
  const quiz = isObj(o.quiz) ? o.quiz : null;
  return {
    slug: str(o.slug) || str(o.conceptSlug) || idOf(o),
    title: str(o.title) || str(o.conceptTitle) || "Concept",
    level: o.level !== undefined && o.level !== null ? num(o.level) : undefined,
    track: str(o.track),
    stage: o.stage !== undefined ? num(o.stage) : undefined,
    dueAt: str(o.dueAt) || str(o.due_at),
    quiz: quiz
      ? {
          question: str(quiz.question) || str(quiz.q) || "Quick check",
          options: arr(quiz.options ?? quiz.choices).map((op) =>
            typeof op === "string" ? op : str(isObj(op) ? op.text : undefined) || String(op),
          ),
        }
      : undefined,
  };
}

function normalizeMistake(raw: unknown): Mistake {
  const o = isObj(raw) ? raw : {};
  return {
    id: idOf(o),
    conceptSlug: str(o.conceptSlug),
    conceptTitle: str(o.conceptTitle),
    question: str(o.question) || "",
    chosen: str(o.chosen),
    correctAnswer: str(o.correctAnswer) || str(o.answer) || "",
    explanation: str(o.explanation) || str(o.explain),
    mastered: Boolean(o.mastered),
    createdAt: str(o.createdAt),
    manual: Boolean(o.manual),
  };
}

function normalizeComparison(raw: unknown): Comparison {
  const o = isObj(raw) ? raw : {};
  return {
    slug: str(o.slug) || idOf(o),
    title: str(o.title) || "Comparison",
    a: str(o.a) || "Option A",
    b: str(o.b) || "Option B",
    summary: str(o.summary) || str(o.description),
    tag: str(o.tag) || str(o.topic),
  };
}

function stringList(raw: unknown): string[] {
  if (typeof raw === "string") return raw ? [raw] : [];
  return arr(raw).map((v) => (typeof v === "string" ? v : str(isObj(v) ? v.text : undefined) || "")).filter(Boolean);
}

/* ---------- auth ---------- */
export interface AuthResult {
  token: string;
  user: User;
}
function normalizeAuth(data: unknown): AuthResult {
  const o = isObj(data) ? data : {};
  const token = str(o.token) || str(o.accessToken) || "";
  const user = normalizeUser(o.user ?? o);
  if (!token) throw new ApiError("The server did not return a login token. Please try again.");
  return { token, user };
}


function normalizeBooking(raw: unknown): Booking {
  const o = isObj(raw) ? raw : {};
  const person = (v: unknown): { name: string; username: string } => {
    const po = isObj(v) ? v : {};
    return { name: str(po.name) || "Learner", username: str(po.username) || "" };
  };
  return {
    id: idOf(o),
    start: str(o.start) || "",
    end: str(o.end) || "",
    status: str(o.status) || "booked",
    topic: str(o.topic),
    role: str(o.role),
    mentor: person(o.mentor),
    learner: person(o.learner),
  };
}

export const api = {
  async register(input: { name: string; username?: string; email: string; password: string }) {
    return normalizeAuth(
      await request("/api/auth/register", {
        method: "POST",
        body: { ...input, ...deviceFields() },
        auth: false,
      }),
    );
  },
  async login(input: { email: string; password: string }) {
    return normalizeAuth(
      await request("/api/auth/login", {
        method: "POST",
        body: { ...input, ...deviceFields() },
        auth: false,
      }),
    );
  },
  async demo() {
    return normalizeAuth(
      await request("/api/auth/demo", { method: "POST", body: { ...deviceFields() }, auth: false }),
    );
  },
  async forgotPassword(email: string): Promise<{ ok: boolean; demoResetToken?: string }> {
    const data = await request("/api/auth/forgot-password", {
      method: "POST",
      body: { email },
      auth: false,
    });
    const o = isObj(data) ? data : {};
    return { ok: o.ok !== false, demoResetToken: str(o.demoResetToken) || undefined };
  },
  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean }> {
    const data = await request("/api/auth/reset-password", {
      method: "POST",
      body: { token, newPassword },
      auth: false,
    });
    const o = isObj(data) ? data : {};
    return { ok: o.ok !== false };
  },
  /* Phase 5 sessions. serverLogout reads the token synchronously (request
     builds headers before the first await), so callers may clear the local
     session immediately after calling it. */
  async serverLogout(): Promise<void> {
    await request("/api/auth/logout", { method: "POST", body: {} });
  },
  async sessions(): Promise<SessionInfo[]> {
    const data = await request("/api/auth/sessions");
    const o = isObj(data) ? data : {};
    return arr(o.sessions ?? data).map((item) => {
      const so = isObj(item) ? item : {};
      return {
        id: String(so.id ?? so._id ?? ""),
        deviceName: str(so.deviceName) || "Unknown device",
        createdAt: str(so.createdAt),
        lastSeenAt: str(so.lastSeenAt),
        current: Boolean(so.current),
      };
    }).filter((item) => item.id);
  },
  async revokeSession(id: string): Promise<void> {
    await request(`/api/auth/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  async logoutOthers(): Promise<void> {
    await request("/api/auth/logout-others", { method: "POST", body: {} });
  },
  async me(): Promise<User> {
    const data = await request("/api/auth/me");
    return normalizeUser(unwrap(data, ["user"]));
  },
  async updateMe(input: Partial<User>): Promise<User> {
    const data = await requestAny(["/api/users/me", "/api/auth/me", "/api/profile/me"], {
      method: "PATCH",
      body: input,
    }).catch(async (e) => {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405)) {
        return requestAny(["/api/users/me", "/api/auth/me"], { method: "PUT", body: input });
      }
      throw e;
    });
    return normalizeUser(unwrap(data, ["user"]));
  },

  /* ---------- home / feed ---------- */
  async home(): Promise<HomeData> {
    const data = await request("/api/home");
    const o = isObj(data) ? data : {};
    const mission = isObj(o.mission) ? o.mission : isObj(o.dailyMission) ? o.dailyMission : null;
    return {
      stories: arr(o.stories ?? o.streaks).map((s) => {
        const so = isObj(s) ? s : {};
        return {
          user: normalizeAuthor(so.user ?? so.author ?? so),
          streak: num(so.streak),
        };
      }),
      mission: mission
        ? {
            title: str(mission.title) || "Today's mission",
            body: str(mission.body) || str(mission.desc) || str(mission.description) || "",
            done: num(mission.done ?? mission.completed ?? mission.progress),
            total: Math.max(1, num(mission.total, 1)),
            xp: num(mission.xp),
            lessonSlug: str(mission.lessonSlug) || str(mission.conceptSlug) || str(mission.slug),
          }
        : null,
    };
  },
  async feed(): Promise<Post[]> {
    const data = await requestAny(["/api/feed", "/api/posts"]);
    return arr(unwrap(data, ["posts", "feed", "items"])).map(normalizePost);
  },
  /** Feed + streak stories + daily mission in one response (GET /api/feed). */
  async feedBundle(): Promise<{ posts: Post[]; home: HomeData }> {
    const data = await request("/api/feed");
    const o = isObj(data) ? data : {};
    const mission = isObj(o.mission) ? o.mission : isObj(o.dailyMission) ? o.dailyMission : null;
    return {
      posts: arr(unwrap(data, ["posts", "feed", "items"])).map(normalizePost),
      home: {
        stories: arr(o.stories ?? o.streaks).map((st) => {
          const so = isObj(st) ? st : {};
          return { user: normalizeAuthor(so.user ?? so.author ?? so), streak: num(so.streak) };
        }),
        mission: mission
          ? {
              title: str(mission.title) || "Today's mission",
              body: str(mission.body) || str(mission.desc) || str(mission.description) || "",
              done: num(mission.done ?? mission.completed ?? mission.progress),
              total: Math.max(1, num(mission.total, 1)),
              xp: num(mission.xp),
              lessonSlug: str(mission.lessonSlug) || str(mission.conceptSlug) || str(mission.slug),
            }
          : null,
      },
    };
  },
  async react(postId: string, type: "helpful" | "inspiring") {
    return request(`/api/posts/${postId}/react`, { method: "POST", body: { kind: type, type } });
  },
  async savePost(postId: string) {
    return requestAny([`/api/posts/${postId}/save`, `/api/posts/${postId}/bookmark`], {
      method: "POST",
      body: {},
    });
  },
  async post(postId: string): Promise<Post> {
    const data = await request(`/api/posts/${postId}`);
    return normalizePost(unwrap(data, ["post"]));
  },
  async comments(postId: string): Promise<Comment[]> {
    const data = await request(`/api/posts/${postId}/comments`);
    return arr(unwrap(data, ["comments", "items"])).map((c) => {
      const o = isObj(c) ? c : {};
      return {
        id: idOf(o),
        body: str(o.body) || str(o.text) || "",
        author: normalizeAuthor(o.author ?? o.user),
        createdAt: str(o.createdAt),
      };
    });
  },
  async addComment(postId: string, body: string): Promise<Comment> {
    const data = await request(`/api/posts/${postId}/comments`, {
      method: "POST",
      body: { body },
    });
    const o = isObj(unwrap(data, ["comment"])) ? (unwrap(data, ["comment"]) as Json) : {};
    return {
      id: idOf(o),
      body: str(o.body) || body,
      author: normalizeAuthor(o.author ?? o.user),
      createdAt: str(o.createdAt),
    };
  },
  async deletePost(postId: string): Promise<void> {
    await request(`/api/posts/${encodeURIComponent(postId)}`, { method: "DELETE" });
  },
  async deleteComment(
    postId: string,
    commentId: string,
  ): Promise<{ ok: boolean; commentCount?: number }> {
    const data = await request(
      `/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
      { method: "DELETE" },
    );
    const o = isObj(data) ? data : {};
    return {
      ok: o.ok !== false,
      commentCount:
        o.commentCount !== undefined
          ? num(o.commentCount)
          : o.commentsCount !== undefined
            ? num(o.commentsCount)
            : undefined,
    };
  },
  async createPost(input: {
    type: PostType;
    title: string;
    body: string;
    tags: string[];
    link?: string;
    groupSlug?: string;
  }) {
    const data = await request("/api/posts", { method: "POST", body: input });
    return normalizePost(unwrap(data, ["post"]));
  },
  async follow(username: string): Promise<{ following?: boolean }> {
    const data = await requestAny([`/api/users/${username}/follow`, `/api/follow/${username}`], {
      method: "POST",
      body: {},
    });
    const following =
      isObj(data) && typeof data.following === "boolean"
        ? data.following
        : isObj(data) && typeof data.isFollowing === "boolean"
          ? data.isFollowing
          : undefined;
    return { following };
  },

  /* ---------- learn / lesson ---------- */
  async learn(): Promise<LearnData> {
    const data = await requestAny(["/api/concepts", "/api/learn", "/api/tracks/current"]);
    const o = isObj(data) ? data : {};
    const track = isObj(o.track) ? o.track : {};
    const stats = isObj(o.stats) ? o.stats : isObj(o.user) ? (o.user as Json) : {};

    let levels: LevelGroup[] = [];
    // Server sends every course track under o.tracks (Full-Stack Web,
    // Python & Data, ...); merge them so each course gets its own tab and
    // its own Start button for the 2-slot rule. o.levels is web-only.
    const rawTrackLevels = arr(o.tracks).flatMap((t) => {
      const to = isObj(t) ? t : {};
      return arr(to.levels).map((l) => {
        const lo = isObj(l) ? l : {};
        return { ...lo, track: str(lo.track) || str(to.track) };
      });
    });
    const rawLevels = rawTrackLevels.length ? rawTrackLevels : arr(o.levels);
    if (rawLevels.length) {
      levels = rawLevels.map((l) => {
        const lo = isObj(l) ? l : {};
        const level = num(lo.level);
        const concepts = arr(lo.concepts ?? lo.lessons).map((c) => normalizeConcept(c, level));
        return {
          level,
          title: str(lo.title) || str(lo.name) || `Level ${level}`,
          concepts,
          track: str(lo.track) || concepts.find((c) => c.track)?.track,
        };
      });
    } else {
      const concepts = arr(unwrap(data, ["concepts", "lessons", "items"])).map((c) =>
        normalizeConcept(c),
      );
      const byKey = new Map<string, { level: number; track?: string; concepts: Concept[] }>();
      concepts.forEach((c) => {
        const key = `${c.track || ""}|${c.level}`;
        const entry = byKey.get(key) || { level: c.level, track: c.track, concepts: [] };
        entry.concepts.push(c);
        byKey.set(key, entry);
      });
      levels = [...byKey.values()]
        .sort((a, b) => a.level - b.level)
        .map((g) => ({
          level: g.level,
          title: `Level ${g.level}`,
          concepts: g.concepts,
          track: g.track,
        }));
    }

    const all = levels.flatMap((l) => l.concepts);
    const proven = all.filter((c) => c.status === "done").length;
    const contRaw = o.continueConcept ?? o.continue ?? o.nextConcept ?? o.currentConcept;
    const continueConcept = contRaw
      ? normalizeConcept(contRaw)
      : all.find((c) => c.status === "current") || null;

    return {
      streak: num(o.streak ?? stats.streak),
      xp: num(o.xp ?? stats.xp),
      level: num(o.level ?? stats.level),
      trackTitle: str(track.title) || str(o.trackTitle) || "Full-Stack Web",
      trackSubtitle: str(track.subtitle) || str(o.trackSubtitle),
      progressPercent: num(
        o.progressPercent ??
          track.progressPercent ??
          (isObj(o.progress) ? o.progress.percent : undefined),
        all.length ? Math.round((proven / all.length) * 100) : 0,
      ),
      provenCount: num(o.provenCount ?? (isObj(o.progress) ? o.progress.done : undefined), proven),
      totalCount: num(o.totalCount ?? (isObj(o.progress) ? o.progress.total : undefined), all.length),
      continueConcept,
      levels,
      weeklyXp: arr(o.weeklyXp ?? o.weekXp).map((n) => num(n)),
    };
  },

  async lesson(slug: string): Promise<Lesson> {
    const data = await requestAny([`/api/concepts/${slug}`, `/api/lessons/${slug}`]);
    const outer = isObj(data) ? data : {};
    const o = isObj(unwrap(data, ["lesson", "concept"])) ? (unwrap(data, ["lesson", "concept"]) as Json) : {};
    const content = isObj(o.lesson) ? o.lesson : isObj(o.content) ? o.content : o;

    const sectionKeys: [string, string][] = [
      ["what", "What is it?"],
      ["why", "Why does it matter?"],
      ["how", "How do you use it?"],
      ["when", "When do you use it?"],
      ["where", "Where does it fit?"],
      ["which", "Which one should you choose?"],
      ["whatIf", "What if it goes wrong?"],
    ];
    let sections = sectionKeys
      .map(([key, title]) => {
        const body =
          str(content[key]) ||
          (key === "whatIf" ? str(content.what_if) || str(content.whatif) : undefined);
        return body ? { key, title, body } : null;
      })
      .filter(Boolean) as Lesson["sections"];
    if (!sections.length && Array.isArray(content.sections)) {
      sections = arr(content.sections)
        .map((s, i) => {
          const so = isObj(s) ? s : {};
          const body = str(so.body) || str(so.text) || "";
          return body
            ? { key: str(so.key) || `s${i}`, title: str(so.title) || `Part ${i + 1}`, body }
            : null;
        })
        .filter(Boolean) as Lesson["sections"];
    }
    if (!sections.length && str(content.body)) {
      sections = [{ key: "body", title: "The concept", body: str(content.body)! }];
    }

    const flowRaw = isObj(content.flow)
      ? content.flow
      : Array.isArray(content.flow)
        ? { boxes: content.flow, arrows: [] }
        : null;
    const codeRaw = isObj(content.code) ? content.code : null;
    const nextRaw = isObj(o.nextLesson) ? o.nextLesson : isObj(o.next) ? o.next : null;

    return {
      slug: str(o.slug) || slug,
      title: str(o.title) || str(o.name) || "Lesson",
      level: num(o.level),
      levelTitle: str(o.levelTitle),
      minutes: num(o.minutes ?? o.duration, 5),
      xp: num(o.xp, 40),
      position:
        o.position !== undefined
          ? num(o.position)
          : typeof o.order === "number"
            ? ((o.order - 1) % 6) + 1
            : undefined,
      totalInLevel: o.totalInLevel !== undefined ? num(o.totalInLevel) : 6,
      flow: flowRaw
        ? {
            boxes: arr(flowRaw.boxes ?? flowRaw.steps).map((b) => {
              const bo = isObj(b) ? b : {};
              return {
                title: typeof b === "string" ? b : str(bo.title) || str(bo.label) || "",
                sub: str(bo.sub) || str(bo.subtitle),
                accent: Boolean(bo.accent),
              };
            }),
            arrows: arr(flowRaw.arrows).map(String),
            caption: str(flowRaw.caption),
          }
        : undefined,
      sections,
      analogy: str(content.analogy),
      code:
        codeRaw || str(content.code)
          ? {
              filename: codeRaw ? str(codeRaw.filename) : undefined,
              language: codeRaw ? str(codeRaw.language) || str(codeRaw.lang) : undefined,
              source: codeRaw ? str(codeRaw.source) || str(codeRaw.code) || "" : str(content.code)!,
            }
          : undefined,
      quiz: arr(o.quiz ?? content.quiz).map((q) => {
        const qo = isObj(q) ? q : {};
        const options = arr(qo.options ?? qo.choices).map((op) =>
          typeof op === "string" ? op : str(isObj(op) ? op.text : undefined) || String(op),
        );
        let correctIndex: number | undefined;
        if (typeof qo.answer === "number") correctIndex = qo.answer;
        else if (typeof qo.correctIndex === "number") correctIndex = qo.correctIndex;
        else if (typeof qo.answerIndex === "number") correctIndex = qo.answerIndex;
        else if (typeof qo.correct === "number") correctIndex = qo.correct;
        else if (str(qo.answer)) {
          const idx = options.indexOf(str(qo.answer)!);
          if (idx >= 0) correctIndex = idx;
        }
        return {
          question: str(qo.question) || str(qo.q) || str(qo.prompt) || "Quick check",
          options,
          correctIndex,
          explain: str(qo.explain) || str(qo.explanation),
        };
      }),
      completed: Boolean(o.completed ?? o.proven) || outer.status === "done" || o.status === "done",
      nextLesson: nextRaw
        ? { slug: str(nextRaw.slug) || idOf(nextRaw), title: str(nextRaw.title) || "Next lesson" }
        : str(outer.nextSlug)
          ? { slug: str(outer.nextSlug)!, title: prettifySlug(str(outer.nextSlug)!) }
          : null,
    };
  },

  async completeLesson(
    slug: string,
    answers: number[],
    score?: number,
    lessonXp = 0,
    alreadyCompleted = false,
  ) {
    try {
      const res = await this.completeLessonOnline(slug, answers, score, lessonXp, alreadyCompleted);
      return { ...res, queued: false };
    } catch (e) {
      // Offline: queue on this device; syncs automatically when back online.
      if (e instanceof ApiError && e.offline) {
        queueOfflineCompletion({ slug, answers, score: score ?? 100 });
        return { xpEarned: 0, score, nextLesson: null, queued: true };
      }
      throw e;
    }
  },

  async completeLessonOnline(
    slug: string,
    answers: number[],
    score?: number,
    lessonXp = 0,
    alreadyCompleted = false,
  ) {
    const data = await requestAny(
      [`/api/concepts/${slug}/complete`, `/api/lessons/${slug}/complete`],
      { method: "POST", body: { answers, score: score ?? 100 } },
    );
    const o = isObj(data) ? data : {};
    const nextRaw = isObj(o.nextLesson) ? o.nextLesson : isObj(o.next) ? o.next : null;
    return {
      // This server returns total XP, not earned XP; derive the earned amount.
      xpEarned:
        o.xpEarned !== undefined || o.earnedXp !== undefined
          ? num(o.xpEarned ?? o.earnedXp)
          : alreadyCompleted
            ? 0
            : lessonXp,
      score: o.score !== undefined ? num(o.score) : score,
      nextLesson: nextRaw
        ? { slug: str(nextRaw.slug) || idOf(nextRaw), title: str(nextRaw.title) || "Next lesson" }
        : str(o.nextSlug)
          ? { slug: str(o.nextSlug)!, title: prettifySlug(str(o.nextSlug)!) }
          : null,
    };
  },

  /* ---------- explore ---------- */
  async explore(q: string, topic: string): Promise<ExploreData> {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (topic && topic !== "all") params.set("topic", topic);
    const qs = params.toString();
    const data = await request(`/api/explore${qs ? `?${qs}` : ""}`);
    const o = isObj(data) ? data : {};
    const rawItems = arr(o.items ?? o.results ?? o.concepts ?? (Array.isArray(data) ? data : []));
    const rawPosts = arr(o.posts);
    const items: ExploreData["items"] = [
      ...rawItems.map((it) => {
        const io = isObj(it) ? it : {};
        const kindRaw = String(io.kind || io.type || "concept").toLowerCase();
        return {
          id: idOf(io),
          kind: (kindRaw === "post" || kindRaw === "track" ? kindRaw : "concept") as
            | "concept"
            | "post"
            | "track",
          title: str(io.title) || str(io.name) || "Untitled",
          subtitle: str(io.subtitle) || str(io.summary) || str(io.description) || str(io.body),
          topic: str(io.topic) || str(io.category),
          level: io.level !== undefined ? num(io.level) : undefined,
          slug: str(io.slug),
          learners: io.learners !== undefined ? num(io.learners) : undefined,
          author: io.author || io.user ? normalizeAuthor(io.author ?? io.user) : undefined,
        };
      }),
      ...rawPosts.map((p) => {
        const post = normalizePost(p);
        return {
          id: post.id,
          kind: "post" as const,
          title: post.title || post.body.slice(0, 80),
          subtitle: post.body,
          topic: post.tags[0],
          author: post.author,
        };
      }),
    ];
    const challenge = isObj(o.challenge) ? o.challenge : isObj(o.weeklyChallenge) ? o.weeklyChallenge : null;
    return {
      items,
      learners: arr(o.learners ?? o.trendingLearners ?? o.users).map(normalizeUser),
      challenge: challenge ? normalizeChallenge(challenge) : null,
    };
  },
  async challenge(): Promise<Challenge | null> {
    const data = await request("/api/challenge");
    const o = isObj(data) ? data : {};
    const raw = isObj(o.challenge) ? o.challenge : o;
    return str(raw.title) || str(raw.description) ? normalizeChallenge(raw) : null;
  },
  async joinChallenge(): Promise<{ joined: boolean; participants?: number }> {
    const data = await request("/api/challenge/join", { method: "POST", body: {} });
    const o = isObj(data) ? data : {};
    return {
      joined: o.joined === undefined ? true : Boolean(o.joined),
      participants: o.participants !== undefined ? num(o.participants) : undefined,
    };
  },

  /* ---------- profile ---------- */
  async profile(username: string): Promise<Profile> {
    const data = await requestAny([`/api/users/${username}`, `/api/profile/${username}`]);
    const o = isObj(data) ? data : {};
    const user = normalizeUser(o.user ?? o.profile ?? o);
    const stats = isObj(o.stats) ? o.stats : {};
    if (stats.followers !== undefined) user.followers = num(stats.followers);
    if (stats.following !== undefined) user.following = num(stats.following);
    if (typeof o.isFollowing === "boolean") user.isFollowing = o.isFollowing;
    else if (typeof o.following === "boolean") user.isFollowing = o.following;
    if (o.endorsements !== undefined) user.endorsements = normalizeEndorsements(o.endorsements);
    if (o.activity !== undefined) user.activity = normalizeActivity(o.activity);
    if (str(o.role)) user.role = str(o.role);
    const skills = arr(o.skills ?? o.verifiedSkills).map((s) => {
      const so = isObj(s) ? s : {};
      return {
        name: str(so.name) || str(so.title) || "Skill",
        score: num(so.score),
        detail: str(so.detail) || str(so.description) || (str(so.conceptSlug) ? "Assessment + project proof" : undefined),
        verifiedAt: str(so.verifiedAt) || str(so.date),
        certificateCode: str(so.certificateCode),
      };
    });
    return {
      user,
      skills,
      canDo: (() => {
        const listed = arr(o.canDo ?? o.abilities)
          .map((c) => (typeof c === "string" ? c : str(isObj(c) ? c.text : undefined) || ""))
          .filter(Boolean);
        // Derive from verified skills when the server doesn't send a list.
        return listed.length
          ? listed
          : skills.map((s) => `${s.name} — proven at ${s.score}% with assessment and project proof`);
      })(),
      projects: arr(o.projects).map((p) => {
        const po = isObj(p) ? p : {};
        return {
          id: idOf(po),
          title: str(po.title) || str(po.name) || "Project",
          body: str(po.body) || str(po.desc) || str(po.description) || "",
          tags: arr(po.tags).map(String),
          liveUrl: str(po.liveUrl) || str(po.live) || str(po.link) || str(po.url),
          codeUrl: str(po.codeUrl) || str(po.code) || str(po.repoUrl),
          verified: po.verified === undefined ? true : Boolean(po.verified),
        };
      }),
      streakDays: arr(o.streakDays ?? o.activity ?? o.streakGraph).map((n) =>
        isObj(n) ? num(n.xp ?? n.value ?? n.count) : num(n),
      ),
      activeDays: o.activeDays !== undefined ? num(o.activeDays) : undefined,
      posts: arr(o.posts).map(normalizePost),
    };
  },

  /* ---------- notifications ---------- */
  async notifications(): Promise<AppNotification[]> {
    const data = await request("/api/notifications");
    return arr(unwrap(data, ["notifications", "items"])).map((n) => {
      const o = isObj(n) ? n : {};
      return {
        id: idOf(o),
        type: str(o.type) || str(o.kind),
        text: str(o.text) || str(o.message) || str(o.title) || "Notification",
        read: Boolean(o.read ?? o.isRead),
        createdAt: str(o.createdAt),
        link: str(o.link) || str(o.url),
        actor: o.actor || o.from ? normalizeAuthor(o.actor ?? o.from) : undefined,
      };
    });
  },
  async markAllRead() {
    return requestAny(["/api/notifications/read", "/api/notifications/read-all"], {
      method: "POST",
      body: {},
    }).catch((e) => {
      if (e instanceof ApiError && e.status === 405) {
        return request("/api/notifications/read", { method: "PATCH", body: {} });
      }
      throw e;
    });
  },
  /* ---------- Phase 2: stories ---------- */
  async stories(): Promise<Story[]> {
    const data = await request("/api/stories");
    return arr(unwrap(data, ["stories", "items"])).map(normalizeStory);
  },
  async createStory(input: { text: string; bg: string }): Promise<Story> {
    const data = await request("/api/stories", { method: "POST", body: input });
    return normalizeStory(unwrap(data, ["story"]));
  },
  async markStorySeen(id: string) {
    return request(`/api/stories/${encodeURIComponent(id)}/seen`, { method: "POST", body: {} });
  },

  /* ---------- Phase 2: groups ---------- */
  async groups(): Promise<Group[]> {
    const data = await request("/api/groups");
    return arr(unwrap(data, ["groups", "items"])).map(normalizeGroup);
  },
  async createGroup(input: { name: string; description?: string; emoji?: string }): Promise<Group> {
    const data = await request("/api/groups", { method: "POST", body: input });
    return normalizeGroup(unwrap(data, ["group"]));
  },
  async group(slug: string): Promise<{ group: Group; posts: Post[] }> {
    const data = await request(`/api/groups/${encodeURIComponent(slug)}`);
    const o = isObj(data) ? data : {};
    return {
      group: normalizeGroup(o.group ?? o),
      posts: arr(o.posts).map(normalizePost),
    };
  },
  async joinGroup(slug: string): Promise<{ joined: boolean; memberCount?: number }> {
    const data = await request(`/api/groups/${encodeURIComponent(slug)}/join`, {
      method: "POST",
      body: {},
    });
    const o = isObj(data) ? data : {};
    return {
      joined: Boolean(o.joined ?? o.isMember),
      memberCount: o.memberCount !== undefined ? num(o.memberCount) : undefined,
    };
  },

  /* ---------- Phase 2: messages & study buddies ---------- */
  async conversations(): Promise<Conversation[]> {
    const data = await request("/api/conversations");
    return arr(unwrap(data, ["conversations", "items"])).map((c) => {
      const o = isObj(c) ? c : {};
      const last = o.lastMessage;
      return {
        id: idOf(o),
        user: normalizeAuthor(o.user ?? o.with ?? o.participant),
        lastMessage:
          typeof last === "string" ? last : isObj(last) ? str(last.text) || str(last.body) : undefined,
        unread: num(o.unread ?? o.unreadCount),
        updatedAt: str(o.updatedAt) || (isObj(last) ? str(last.createdAt) : undefined),
      };
    });
  },
  async conversation(username: string): Promise<{ user: PostAuthor; messages: ChatMessage[] }> {
    const data = await request(`/api/conversations/${encodeURIComponent(username)}`);
    const o = isObj(data) ? data : {};
    return {
      user: normalizeAuthor(o.user ?? { username }),
      messages: arr(o.messages).map(normalizeMessage),
    };
  },
  async sendMessage(username: string, text: string): Promise<ChatMessage> {
    const data = await request(`/api/conversations/${encodeURIComponent(username)}`, {
      method: "POST",
      body: { text },
    });
    const raw = unwrap(data, ["message"]);
    const msg = normalizeMessage(raw);
    return { ...msg, fromMe: true, text: msg.text || text };
  },
  async deleteMessage(username: string, messageId: string): Promise<void> {
    await request(
      `/api/conversations/${encodeURIComponent(username)}/messages/${encodeURIComponent(messageId)}`,
      { method: "DELETE" },
    );
  },
  async studyBuddies(): Promise<StudyBuddy[]> {
    const data = await request("/api/study-buddies");
    return arr(unwrap(data, ["buddies", "items", "users"])).map((b) => {
      const o = isObj(b) ? b : {};
      return {
        user: normalizeAuthor(o.user ?? o),
        reason: str(o.reason),
      };
    });
  },

  /* ---------- Phase 2: daily mission ---------- */
  async mission(): Promise<Mission> {
    const data = await request("/api/mission");
    return normalizeMission(unwrap(data, ["mission"]));
  },
  async completeMissionTask(taskId: string): Promise<Mission> {
    const data = await request(`/api/mission/${encodeURIComponent(taskId)}/complete`, {
      method: "POST",
      body: {},
    });
    return normalizeMission(unwrap(data, ["mission"]));
  },

  /* ---------- Phase 2: spaced revision ---------- */
  async revision(): Promise<RevisionData> {
    const data = await request("/api/revision");
    const o = isObj(data) ? data : {};
    const due = arr(o.due).map(normalizeRevisionItem);
    return {
      due,
      upcoming: arr(o.upcoming).map(normalizeRevisionItem),
      dueCount: num(o.dueCount, due.length),
    };
  },
  async answerRevision(slug: string, answerIndex: number): Promise<RevisionAnswer> {
    const data = await request(`/api/revision/${encodeURIComponent(slug)}/answer`, {
      method: "POST",
      body: { answerIndex },
    });
    const o = isObj(data) ? data : {};
    return {
      correct: Boolean(o.correct),
      explanation: str(o.explanation) || str(o.explain),
      xpAwarded: num(o.xpAwarded ?? o.xp),
      nextDueAt: str(o.nextDueAt),
    };
  },

  /* ---------- Phase 2: mistake notebook ---------- */
  async mistakes(): Promise<Mistake[]> {
    const data = await request("/api/mistakes");
    return arr(unwrap(data, ["mistakes", "items"])).map(normalizeMistake);
  },
  async addMistake(input: {
    conceptSlug?: string;
    conceptTitle?: string;
    question: string;
    chosen?: string;
    correctAnswer: string;
    explanation?: string;
    manual?: boolean;
  }): Promise<Mistake> {
    const data = await request("/api/mistakes", { method: "POST", body: input });
    return normalizeMistake(unwrap(data, ["mistake"]));
  },
  async setMistakeMastered(id: string, mastered: boolean): Promise<Mistake> {
    const data = await request(`/api/mistakes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: { mastered },
    });
    return normalizeMistake(unwrap(data, ["mistake"]));
  },
  async deleteMistake(id: string) {
    return request(`/api/mistakes/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  /* ---------- Phase 2: compare ---------- */
  async comparisons(): Promise<Comparison[]> {
    const data = await request("/api/compare");
    return arr(unwrap(data, ["comparisons", "items"])).map(normalizeComparison);
  },
  async comparison(slug: string): Promise<ComparisonDetail> {
    const data = await request(`/api/compare/${encodeURIComponent(slug)}`);
    const raw = unwrap(data, ["comparison"]);
    const o = isObj(raw) ? raw : {};
    return {
      ...normalizeComparison(o),
      intro: str(o.intro),
      rows: arr(o.rows).map((r) => {
        const ro = isObj(r) ? r : {};
        return {
          aspect: str(ro.aspect) || str(ro.label) || "",
          a: str(ro.a) || "",
          b: str(ro.b) || "",
        };
      }),
      chooseA: stringList(o.chooseA),
      chooseB: stringList(o.chooseB),
      verdict: str(o.verdict),
    };
  },

  /* ---------- Phase 2: mentors ---------- */
  async mentors(): Promise<{ mentors: Mentor[]; myRequest: MentorRequest | null }> {
    const data = await request("/api/mentors");
    const o = isObj(data) ? data : {};
    const mentors = arr(o.mentors ?? o.items).map((m) => {
      const mo = isObj(m) ? m : {};
      const user = normalizeUser(mo.user ?? mo);
      return {
        user,
        expertise: str(mo.expertise) || str(mo.specialty) || user.headline,
        bio: str(mo.bio) || user.bio,
        menteeCount:
          mo.menteeCount !== undefined ? num(mo.menteeCount) : mo.mentees !== undefined ? num(mo.mentees) : undefined,
      };
    });
    const req = isObj(o.myRequest) ? o.myRequest : null;
    return {
      mentors,
      myRequest: req
        ? {
            status: str(req.status) || "pending",
            message: str(req.message),
            createdAt: str(req.createdAt),
          }
        : null,
    };
  },
  async applyMentor(message: string): Promise<MentorRequest> {
    const data = await request("/api/mentor/apply", { method: "POST", body: { message } });
    const raw = unwrap(data, ["request", "myRequest"]);
    const o = isObj(raw) ? raw : {};
    return {
      status: str(o.status) || "pending",
      message: str(o.message) || message,
      createdAt: str(o.createdAt),
    };
  },
  async endorse(username: string, text: string) {
    return request(`/api/users/${encodeURIComponent(username)}/endorse`, {
      method: "POST",
      body: { text },
    });
  },

  async mentorAvailability(username: string, days = 7): Promise<MentorSlot[]> {
    const data = await request(
      `/api/mentors/${encodeURIComponent(username)}/availability?days=${days}`,
    );
    const o = isObj(data) ? data : {};
    return arr(o.slots ?? data)
      .map((item) => {
        const so = isObj(item) ? item : {};
        return {
          start: str(so.start) || "",
          end: str(so.end) || "",
          available: so.available !== false,
        };
      })
      .filter((slot) => slot.start);
  },
  async updateMyAvailability(availability: AvailabilityWindow[]): Promise<void> {
    await request("/api/mentors/me/availability", {
      method: "PUT",
      body: { availability },
    });
  },
  async createBooking(input: {
    mentorUsername: string;
    start: string;
    topic: string;
  }): Promise<Booking> {
    const data = await request("/api/bookings", { method: "POST", body: input });
    return normalizeBooking(unwrap(data, ["booking"]));
  },
  async myBookings(): Promise<Booking[]> {
    const data = await request("/api/bookings/me");
    return arr(unwrap(data, ["bookings", "items"])).map(normalizeBooking);
  },
  async cancelBooking(id: string): Promise<void> {
    await request(`/api/bookings/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: {},
    });
  },

  /* ---------- Phase 4: leaderboard + push ---------- */
  async leaderboard(period: "week" | "all"): Promise<{
    period: string;
    entries: LeaderboardEntry[];
    me: LeaderboardEntry | null;
    total: number;
  }> {
    const data = await request(`/api/leaderboard?period=${period}`);
    const o = isObj(data) ? data : {};
    const mapEntry = (raw: unknown): LeaderboardEntry => {
      const e = isObj(raw) ? raw : {};
      return {
        rank: num(e.rank),
        username: str(e.username) || "",
        name: str(e.name) || "Learner",
        avatarColor: str(e.avatarColor) || "#0ea5a4",
        verified: Boolean(e.verified),
        role: str(e.role) || "learner",
        level: num(e.level, 1),
        streak: num(e.streak),
        xp: num(e.xp),
        weekXp: num(e.weekXp),
        score: num(e.score),
        isMe: Boolean(e.isMe),
      };
    };
    return {
      period: str(o.period) || period,
      entries: arr(o.entries).map(mapEntry),
      me: o.me ? mapEntry(o.me) : null,
      total: num(o.total),
    };
  },
  async pushConfig(): Promise<{ enabled: boolean; publicKey: string }> {
    const data = await request("/api/push/config");
    const o = isObj(data) ? data : {};
    return { enabled: Boolean(o.enabled), publicKey: str(o.publicKey) || "" };
  },
  async pushSubscribe(subscription: unknown) {
    return request("/api/push/subscribe", { method: "POST", body: { subscription } });
  },
  async pushUnsubscribe(endpoint: string) {
    return request("/api/push/unsubscribe", { method: "POST", body: { endpoint } });
  },
  async pushTest(): Promise<{ ok: boolean; enabled: boolean; sent: number; message?: string }> {
    const data = await request("/api/push/test", { method: "POST", body: {} });
    const o = isObj(data) ? data : {};
    return {
      ok: Boolean(o.ok),
      enabled: Boolean(o.enabled),
      sent: num(o.sent),
      message: str(o.message),
    };
  },

};

export interface LeaderboardEntry {
  rank: number;
  username: string;
  name: string;
  avatarColor: string;
  verified: boolean;
  role: string;
  level: number;
  streak: number;
  xp: number;
  weekXp: number;
  score: number;
  isMe: boolean;
}
