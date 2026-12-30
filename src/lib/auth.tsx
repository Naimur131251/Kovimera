"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import {
  api,
  clearSession,
  getStoredUser,
  getToken,
  setSession,
  updateStoredUser,
  type AuthResult,
} from "./api";
import type { User } from "./types";

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, username: string, email: string, password: string) => Promise<User>;
  demo: () => Promise<User>;
  logout: () => void;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

/* Session lives in a tiny external store backed by localStorage, read with
   useSyncExternalStore so SSR/hydration stay consistent. */
let cachedUser: User | null | undefined;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function getUserSnapshot(): User | null {
  if (cachedUser === undefined) {
    cachedUser = getToken() ? getStoredUser() : null;
  }
  return cachedUser;
}
function getServerSnapshot(): User | null {
  return null;
}
function setCachedUser(user: User | null) {
  cachedUser = user;
  emit();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const user = useSyncExternalStore(subscribe, getUserSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    // Refresh in the background; keep the stored copy if the server is down.
    api
      .me()
      .then((fresh) => {
        if (cancelled) return;
        updateStoredUser(fresh);
        setCachedUser(fresh);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const apply = useCallback((result: AuthResult) => {
    setSession(result.token, result.user);
    setCachedUser(result.user);
    return result.user;
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login: async (email, password) => apply(await api.login({ email, password })),
      register: async (name, username, email, password) =>
        apply(await api.register({ name, username: username || undefined, email, password })),
      demo: async () => apply(await api.demo()),
      logout: () => {
        // Best-effort server-side session revoke (Phase 5). The token is
        // captured synchronously inside api.serverLogout, so clearing the
        // local session right away is safe; offline logout still works.
        void api.serverLogout().catch(() => undefined);
        clearSession();
        setCachedUser(null);
      },
      setUser: (u) => {
        updateStoredUser(u);
        setCachedUser(u);
      },
    }),
    [user, ready, apply],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Redirect to /login when there is no session. Returns true while checking. */
export function useRequireAuth(): boolean {
  const { user, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);
  return !ready || !user;
}
