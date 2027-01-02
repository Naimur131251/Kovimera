import { config } from "./config";
import { ApiError, getToken, OFFLINE_MESSAGE } from "./api";

/**
 * Two-slot active learning rule: at most 2 active selections in total,
 * counting courses and technologies together (1 course + 1 technology = 2).
 * Finishing one frees a slot. Server enforces it; this is the client mirror.
 */

export type SelectionKind = "course" | "technology";

export interface Selection {
  kind: SelectionKind;
  key: string;
  title: string;
  total: number;
  done: number;
  percent: number;
  status: "available" | "active" | "completed";
  active: boolean;
  completed: boolean;
  enrolled: boolean;
  implicit?: boolean;
  grandfathered?: boolean;
}

export interface EnrollmentState {
  maxActive: number;
  unlimited?: boolean;
  activeCount: number;
  slotsFree: number;
  full: boolean;
  active: Selection[];
  completed: Selection[];
  selections: Selection[];
  rule: string;
}

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function normalizeSelection(raw: unknown): Selection {
  const o = isObj(raw) ? raw : {};
  const status =
    o.status === "active" || o.status === "completed" ? o.status : "available";
  return {
    kind: o.kind === "technology" ? "technology" : "course",
    key: String(o.key || ""),
    title: String(o.title || o.key || ""),
    total: Number(o.total) || 0,
    done: Number(o.done) || 0,
    percent: Number(o.percent) || 0,
    status,
    active: Boolean(o.active),
    completed: Boolean(o.completed),
    enrolled: Boolean(o.enrolled),
    implicit: Boolean(o.implicit),
    grandfathered: Boolean(o.grandfathered),
  };
}

export function normalizeEnrollments(raw: unknown): EnrollmentState | null {
  const o = isObj(raw) && isObj(raw.enrollments) ? raw.enrollments : isObj(raw) ? raw : null;
  if (!o || !Array.isArray(o.selections)) return null;
  const selections = arr(o.selections).map(normalizeSelection);
  const active = selections.filter((s) => s.active);
  const unlimited = Boolean(o.unlimited);
  return {
    maxActive: Number(o.maxActive) || 2,
    unlimited,
    activeCount: active.length,
    slotsFree: unlimited ? 99 : Math.max(0, (Number(o.maxActive) || 2) - active.length),
    full: !unlimited && active.length >= (Number(o.maxActive) || 2),
    active,
    completed: selections.filter((s) => s.completed),
    selections,
    rule:
      typeof o.rule === "string" && o.rule
        ? o.rule
        : "You can learn at most 2 things at a time. Courses and technologies count together — 1 course + 1 technology also fills both slots. Finish one to free a slot.",
  };
}

async function request(path: string, body?: unknown): Promise<unknown> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(OFFLINE_MESSAGE, 0, true);
  }
  const data = (await res.json().catch(() => null)) as Json | null;
  if (!res.ok) {
    throw new ApiError(
      (data && typeof data.error === "string" && data.error) ||
        `Something went wrong (${res.status}). Please try again.`,
      res.status,
      false,
      data,
    );
  }
  return data;
}

export const enrollments = {
  async get(): Promise<EnrollmentState | null> {
    return normalizeEnrollments(await request("/api/enrollments"));
  },
  async start(kind: SelectionKind, key: string): Promise<EnrollmentState | null> {
    return normalizeEnrollments(await request("/api/enrollments", { kind, key }));
  },
  async adminGet(username: string): Promise<EnrollmentState | null> {
    return normalizeEnrollments(
      await request(`/api/admin/users/by-username/${encodeURIComponent(username)}/enrollments`),
    );
  },
  async adminReset(
    username: string,
    kind: SelectionKind,
    key: string,
  ): Promise<EnrollmentState | null> {
    return normalizeEnrollments(
      await request(
        `/api/admin/users/by-username/${encodeURIComponent(username)}/enrollments/reset`,
        { kind, key },
      ),
    );
  },
};

export const courseKeyOf = (track: string) =>
  track.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export function selectionOf(
  state: EnrollmentState | null,
  kind: SelectionKind,
  key: string,
): Selection | null {
  return state?.selections.find((s) => s.kind === kind && s.key === key) || null;
}
