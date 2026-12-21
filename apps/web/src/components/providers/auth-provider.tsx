"use client";

import type { User } from "@supabase/supabase-js";
import * as React from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type AuthStatus = "disabled" | "loading" | "ready" | "error";

interface ActionResult {
  error: string | null;
}

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  isAnonymous: boolean;
  error: string | null;
  retry: () => void;
  requestEmailCode: (email: string) => Promise<ActionResult>;
  verifyEmailCode: (email: string, code: string) => Promise<ActionResult>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

/**
 * Silent anonymous sign-in on first visit, plus the upgrade path to a
 * permanent email-based account (updateUser → verifyOtp type email_change,
 * per Supabase's official "Convert an anonymous user" guide).
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);
  const [user, setUser] = React.useState<User | null>(null);
  const [status, setStatus] = React.useState<AuthStatus>(supabase ? "loading" : "disabled");
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  const retry = React.useCallback(() => {
    setError(null);
    setStatus("loading");
    setAttempt((value) => value + 1);
  }, []);

  React.useEffect(() => {
    if (!supabase) return;
    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setStatus("ready");
    });

    async function bootstrap() {
      const { data: current } = await supabase!.auth.getSession();
      if (!active) return;
      if (current.session) {
        setUser(current.session.user);
        setStatus("ready");
        return;
      }
      const { data, error: signInError } = await supabase!.auth.signInAnonymously();
      if (!active) return;
      if (signInError) {
        setError(signInError.message);
        setStatus("error");
        return;
      }
      setUser(data.user ?? null);
      setStatus("ready");
    }

    void bootstrap();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, attempt]);

  const requestEmailCode = React.useCallback(
    async (email: string): Promise<ActionResult> => {
      if (!supabase) return { error: "Supabase is not configured" };
      const trimmed = email.trim();
      const isAnonymous = user?.is_anonymous ?? false;
      const { error: requestError } = isAnonymous
        ? await supabase.auth.updateUser({ email: trimmed })
        : await supabase.auth.signInWithOtp({ email: trimmed });
      return { error: requestError?.message ?? null };
    },
    [supabase, user],
  );

  const verifyEmailCode = React.useCallback(
    async (email: string, code: string): Promise<ActionResult> => {
      if (!supabase) return { error: "Supabase is not configured" };
      const isAnonymous = user?.is_anonymous ?? false;
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: isAnonymous ? "email_change" : "email",
      });
      if (verifyError) return { error: verifyError.message };
      // The JWT still carries is_anonymous=true until the session refreshes.
      await supabase.auth.refreshSession();
      return { error: null };
    },
    [supabase, user],
  );

  const signOut = React.useCallback(async () => {
    await supabase?.auth.signOut();
  }, [supabase]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isAnonymous: user?.is_anonymous ?? false,
      error,
      retry,
      requestEmailCode,
      verifyEmailCode,
      signOut,
    }),
    [status, user, error, retry, requestEmailCode, verifyEmailCode, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
