import { config } from "./config";
import type {
  AppNotification,
  Comment,
  Concept,
  ExploreData,
  HomeData,
  LearnData,
  Lesson,
  LevelGroup,
  Post,
  PostAuthor,
  PostType,
  Profile,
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

/** The server's author summaries don't say who you follow, so the client
 *  remembers follow toggles locally to render Following states correctly. */
const FOLLOWING_KEY = "kovimera_following";
export function followingSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(window.localStorage.getItem(FOLLOWING_KEY) || "[]") as string[]);
  } catch {
    return new Set();
  }
}
export function recordFollowing(username: string, following: boolean) {
  const set = followingSet();
  if (following) set.add(username);
  else set.delete(username);
  try {
    window.localStorage.setItem(FOLLOWING_KEY, JSON.stringify([...set]));
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  status: number;
  offline: boolean;
  constructor(message: string, status = 0, offline = false) {
    super(message);
    this.status = status;
    this.offline = offline;
  }
}

export const OFFLINE_MESSAGE =
  "We can't reach the Kovimera server right now. Check that it is running, then try again.";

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
  return String(o.id ?? o._id ?? o.slug ?? o.username ?? Math.random().toString(36).slice(2));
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
    isFollowing: Boolean(o.isFollowing ?? o.following) || followingSet().has(str(o.username) || ""),
  };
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
    following: num(o.following ?? o.followingCount ?? stats.following),
    isFollowing: Boolean(o.isFollowing),
    joinedAt: str(o.joinedAt) || str(o.createdAt),
    track: str(o.track),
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
  };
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

export const api = {
  async register(input: { name: string; username?: string; email: string; password: string }) {
    return normalizeAuth(
      await request("/api/auth/register", { method: "POST", body: input, auth: false }),
    );
  },
  async login(input: { email: string; password: string }) {
    return normalizeAuth(
      await request("/api/auth/login", { method: "POST", body: input, auth: false }),
    );
  },
  async demo() {
    return normalizeAuth(await request("/api/auth/demo", { method: "POST", body: {}, auth: false }));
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
  async createPost(input: { type: PostType; title: string; body: string; tags: string[]; link?: string }) {
    const data = await request("/api/posts", { method: "POST", body: input });
    return normalizePost(unwrap(data, ["post"]));
  },
  async follow(username: string): Promise<{ following?: boolean }> {
    const data = await requestAny([`/api/users/${username}/follow`, `/api/follow/${username}`], {
      method: "POST",
      body: {},
    });
    const following = isObj(data) && typeof data.following === "boolean" ? data.following : undefined;
    if (following !== undefined) recordFollowing(username, following);
    return { following };
  },

  /* ---------- learn / lesson ---------- */
  async learn(): Promise<LearnData> {
    const data = await requestAny(["/api/concepts", "/api/learn", "/api/tracks/current"]);
    const o = isObj(data) ? data : {};
    const track = isObj(o.track) ? o.track : {};
    const stats = isObj(o.stats) ? o.stats : isObj(o.user) ? (o.user as Json) : {};

    let levels: LevelGroup[] = [];
    const rawLevels = arr(o.levels);
    if (rawLevels.length) {
      levels = rawLevels.map((l) => {
        const lo = isObj(l) ? l : {};
        const level = num(lo.level);
        return {
          level,
          title: str(lo.title) || str(lo.name) || `Level ${level}`,
          concepts: arr(lo.concepts ?? lo.lessons).map((c) => normalizeConcept(c, level)),
        };
      });
    } else {
      const concepts = arr(unwrap(data, ["concepts", "lessons", "items"])).map((c) =>
        normalizeConcept(c),
      );
      const byLevel = new Map<number, Concept[]>();
      concepts.forEach((c) => byLevel.set(c.level, [...(byLevel.get(c.level) || []), c]));
      levels = [...byLevel.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([level, cs]) => ({ level, title: `Level ${level}`, concepts: cs }));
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
      challenge: challenge
        ? {
            title: str(challenge.title) || "Weekly challenge",
            body: str(challenge.body) || str(challenge.desc) || str(challenge.description) || "",
            joined: Boolean(challenge.joined),
          }
        : null,
    };
  },
  async joinChallenge() {
    try {
      return await requestAny(["/api/explore/challenge/join", "/api/challenges/weekly/join"], {
        method: "POST",
        body: {},
      });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        // No challenge endpoint on this server yet: remember the join locally.
        try {
          window.localStorage.setItem("kovimera_challenge_joined", "1");
        } catch {
          /* ignore */
        }
        return { joined: true, local: true };
      }
      throw e;
    }
  },

  /* ---------- profile ---------- */
  async profile(username: string): Promise<Profile> {
    const data = await requestAny([`/api/users/${username}`, `/api/profile/${username}`]);
    const o = isObj(data) ? data : {};
    const user = normalizeUser(o.user ?? o.profile ?? o);
    const stats = isObj(o.stats) ? o.stats : {};
    if (stats.followers !== undefined) user.followers = num(stats.followers);
    if (stats.following !== undefined) user.following = num(stats.following);
    if (typeof o.isFollowing === "boolean") {
      user.isFollowing = o.isFollowing;
      if (user.username) recordFollowing(user.username, o.isFollowing);
    }
    const skills = arr(o.skills ?? o.verifiedSkills).map((s) => {
      const so = isObj(s) ? s : {};
      return {
        name: str(so.name) || str(so.title) || "Skill",
        score: num(so.score),
        detail: str(so.detail) || str(so.description) || (str(so.conceptSlug) ? "Assessment + project proof" : undefined),
        verifiedAt: str(so.verifiedAt) || str(so.date),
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
};
