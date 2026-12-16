import type { SupabaseClient } from "@supabase/supabase-js";

export type D20AccessReason =
  | "member"
  | "open"
  | "global_admin"
  | "not_authenticated"
  | "needs_onboarding"
  | "suspended"
  | "banned"
  | "unknown_app"
  | "inactive"
  | "revoked"
  | "invite_required"
  | "closed";

export type D20Access = {
  allowed: boolean;
  role: "member" | "moderator" | "admin" | null;
  reason: D20AccessReason;
  profile: {
    user_id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
};

export type D20HubProfile = {
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
};

export type D20HubAccount =
  | { state: "anonymous" }
  | { state: "external_account"; email: string | null }
  | {
      state: "needs_onboarding" | "active" | "suspended" | "banned";
      user_id: string;
      email: string | null;
      is_admin: boolean;
      invite_required: boolean;
      profile: D20HubProfile | null;
    };

export type D20AvatarOption = {
  key: string;
  url: string;
  is_default: boolean;
};

export type SsoConfig = {
  hubUrl: string;
  app: string;
  redirectUri: string;
};

const SSO_STORAGE_KEY = "d20-hub-sso";

export async function enterApp(
  supabase: SupabaseClient,
  appSlug: string,
): Promise<D20Access> {
  const { data, error } = await supabase
    .schema("d20_hub")
    .rpc("enter_app", { p_app_slug: appSlug });
  if (error) {
    throw error;
  }
  return data as D20Access;
}

export async function canAccess(
  supabase: SupabaseClient,
  appSlug: string,
): Promise<boolean> {
  const { data } = await supabase
    .schema("d20_hub")
    .rpc("can_access", { p_app_slug: appSlug });
  return data === true;
}

export async function getMyAccount(
  supabase: SupabaseClient,
): Promise<D20HubAccount> {
  const { data, error } = await supabase
    .schema("d20_hub")
    .rpc("my_account");
  if (error || !data) {
    return { state: "anonymous" };
  }
  return data as D20HubAccount;
}

export async function checkInviteCode(
  supabase: SupabaseClient,
  code: string,
): Promise<boolean> {
  const trimmed = code.trim();
  if (!trimmed) {
    return false;
  }
  const { data, error } = await supabase
    .schema("d20_hub")
    .rpc("check_invite", { p_code: trimmed });
  if (error) {
    return false;
  }
  return data === true;
}

export async function isUsernameAvailable(
  supabase: SupabaseClient,
  username: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .schema("d20_hub")
    .rpc("is_username_available", { p_username: username });
  if (error) {
    return false;
  }
  return data === true;
}

export async function completeOnboarding(
  supabase: SupabaseClient,
  input: {
    username: string;
    displayName: string;
    inviteCode?: string | null;
  },
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase
    .schema("d20_hub")
    .rpc("complete_onboarding", {
      p_username: input.username,
      p_display_name: input.displayName,
      p_invite_code: input.inviteCode?.trim() || null,
    });
  if (error) {
    return { ok: false, error: error.message };
  }
  return (data as { ok: boolean; error?: string }) ?? { ok: false };
}

export async function updateMyProfile(
  supabase: SupabaseClient,
  input: {
    displayName: string;
    avatarUrl?: string | null;
    bio?: string | null;
  },
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase
    .schema("d20_hub")
    .rpc("update_my_profile", {
      p_display_name: input.displayName,
      p_avatar_url: input.avatarUrl ?? null,
      p_bio: input.bio ?? null,
    });
  if (error) {
    return { ok: false, error: error.message };
  }
  return (data as { ok: boolean; error?: string }) ?? { ok: false };
}

export async function listHubAvatars(
  supabase: SupabaseClient,
): Promise<D20AvatarOption[]> {
  const { data, error } = await supabase
    .schema("d20_hub")
    .from("avatars")
    .select("key, url, is_default")
    .order("sort", { ascending: true });

  if (error || !Array.isArray(data)) {
    return [];
  }
  return data as D20AvatarOption[];
}

function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function createPkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  return { verifier, challenge: b64url(new Uint8Array(digest)) };
}

export async function loginWithD20(cfg: SsoConfig): Promise<void> {
  const { verifier, challenge } = await createPkcePair();
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem(SSO_STORAGE_KEY, JSON.stringify({ verifier, state }));

  const url = new URL("/authorize", cfg.hubUrl);
  url.search = new URLSearchParams({
    app: cfg.app,
    redirect_uri: cfg.redirectUri,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
  }).toString();
  window.location.assign(url.toString());
}

export function hasPendingD20Callback(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const params = new URLSearchParams(window.location.search);
  return Boolean(
    (params.get("code") || params.get("error")) &&
      sessionStorage.getItem(SSO_STORAGE_KEY),
  );
}

export async function handleD20Callback(
  cfg: SsoConfig,
  supabase: SupabaseClient,
): Promise<{
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}> {
  const params = new URLSearchParams(window.location.search);
  const rawSaved = sessionStorage.getItem(SSO_STORAGE_KEY);
  sessionStorage.removeItem(SSO_STORAGE_KEY);

  const saved = rawSaved
    ? (JSON.parse(rawSaved) as { verifier: string; state: string } | null)
    : null;

  if (params.get("error")) {
    throw new Error(params.get("error")!);
  }
  const code = params.get("code");
  if (!code || !saved || params.get("state") !== saved.state) {
    throw new Error("invalid_state");
  }

  const res = await fetch(
    new URL(`/api/sso/token?app=${encodeURIComponent(cfg.app)}`, cfg.hubUrl),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        code_verifier: saved.verifier,
        app: cfg.app,
        redirect_uri: cfg.redirectUri,
      }),
    },
  );
  const body = (await res.json()) as {
    error?: string;
    token_hash?: string;
    type?: "magiclink" | "email";
    user?: {
      id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
    };
  };
  if (!res.ok || !body.token_hash || !body.type || !body.user) {
    throw new Error(body.error ?? "sso_failed");
  }

  const { error } = await supabase.auth.verifyOtp({
    token_hash: body.token_hash,
    type: body.type,
  });
  if (error) {
    throw error;
  }

  window.history.replaceState({}, "", "/");
  return body.user;
}
