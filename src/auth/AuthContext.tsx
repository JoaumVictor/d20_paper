import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { enterApp, getMyAccount, handleD20Callback, hasPendingD20Callback, loginWithD20 } from "../lib/d20HubClient";
import { D20_APP_SLUG, D20_HUB_URL, isSupabaseConfigured, supabase } from "../lib/supabase";

export type AuthStatus = "loading" | "unauthenticated" | "needs_onboarding" | "blocked" | "authenticated";

export interface D20User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: "member" | "moderator" | "admin";
}

interface AuthValue {
  status: AuthStatus;
  user: D20User | null;
  /** motivo do bloqueio (suspended, banned, revoked, external_account…) */
  reason: string | null;
  /** erro do retorno do SSO (ex.: access_denied) */
  ssoError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

const RETURN_KEY = "d20-paper:return-to";
const redirectUri = () => `${window.location.origin}/auth/d20`;
const ssoConfig = () => ({ hubUrl: D20_HUB_URL, app: D20_APP_SLUG, redirectUri: redirectUri() });

// O retorno do SSO é de uso único: em dev o StrictMode roda o efeito duas vezes,
// então as duas execuções compartilham a mesma promessa.
let callbackOnce: Promise<void> | null = null;
function consumeCallback() {
  if (!callbackOnce && hasPendingD20Callback()) {
    callbackOnce = handleD20Callback(ssoConfig(), supabase).then(() => undefined);
  }
  return callbackOnce;
}

/** Para onde voltar depois do login (a URL que a pessoa tentou abrir). */
export function takeReturnPath() {
  const p = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return p && p.startsWith("/") && !p.startsWith("/auth/") ? p : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(isSupabaseConfigured ? "loading" : "unauthenticated");
  const [user, setUser] = useState<D20User | null>(null);
  const [reason, setReason] = useState<string | null>(isSupabaseConfigured ? null : "not_configured");
  const [ssoError, setSsoError] = useState<string | null>(null);

  const resolve = useCallback(async () => {
    const set = (s: AuthStatus, r: string | null = null, u: D20User | null = null) => {
      setStatus(s);
      setReason(r);
      setUser(u);
    };
    const { data } = await supabase.auth.getSession();
    if (!data.session) return set("unauthenticated");

    const account = await getMyAccount(supabase);
    if (account.state === "anonymous") return set("unauthenticated");
    if (account.state === "needs_onboarding" || (account.state === "active" && !account.profile)) return set("needs_onboarding");
    if (account.state !== "active") return set("blocked", account.state);

    const access = await enterApp(supabase, D20_APP_SLUG);
    if (!access.allowed) return set("blocked", access.reason);

    set("authenticated", null, {
      id: account.user_id,
      email: account.email ?? data.session.user.email ?? "",
      username: account.profile!.username,
      displayName: account.profile!.display_name,
      avatarUrl: account.profile!.avatar_url,
      role: access.role ?? "member",
    });
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;

    (async () => {
      try {
        await consumeCallback();
      } catch (err) {
        if (alive) setSsoError(err instanceof Error ? err.message : "sso_failed");
        window.history.replaceState({}, "", "/");
      }
      if (alive) await resolve().catch(() => alive && setStatus("unauthenticated"));
    })();

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setStatus("unauthenticated");
        setUser(null);
        setReason(null);
      } else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        void resolve().catch(() => {});
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [resolve]);

  const signIn = useCallback(async () => {
    setSsoError(null);
    const here = window.location.pathname + window.location.search;
    if (!here.startsWith("/auth/")) sessionStorage.setItem(RETURN_KEY, here);
    await loginWithD20(ssoConfig());
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(() => ({ status, user, reason, ssoError, signIn, signOut }), [status, user, reason, ssoError, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth fora do AuthProvider");
  return c;
}
