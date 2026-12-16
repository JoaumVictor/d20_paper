import { useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { takeReturnPath, useAuth } from "./AuthContext";
import { D20_HUB_URL } from "../lib/supabase";

const REASONS: Record<string, { title: string; body: string }> = {
  suspended: { title: "Conta suspensa", body: "Sua Conta D20 está suspensa no momento. Fale com um administrador do D20." },
  banned: { title: "Conta banida", body: "Esta Conta D20 não pode mais acessar os apps do ecossistema." },
  revoked: { title: "Acesso revogado", body: "Seu acesso ao D20 Paper foi removido por um administrador." },
  inactive: { title: "D20 Paper fora do ar", body: "O app está temporariamente desativado no D20 Hub." },
  closed: { title: "Acesso fechado", body: "O D20 Paper não está aceitando novos usuários agora." },
  invite_required: { title: "Precisa de convite", body: "O D20 Paper exige convite. Peça um para um administrador." },
  unknown_app: { title: "App não cadastrado", body: "O D20 Paper ainda não está registrado no D20 Hub." },
  external_account: { title: "Conta sem Conta D20", body: "Essa sessão não é de uma Conta D20 (e-mail e senha). Saia e entre com a sua Conta D20." },
  not_configured: { title: "Configuração ausente", body: "Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no .env.local." },
};

const SSO_ERRORS: Record<string, string> = {
  access_denied: "Você cancelou o login na Conta D20.",
  invalid_state: "A sessão de login expirou ou foi aberta em outra aba. Tente de novo.",
};

/** Login obrigatório: nada do site aparece sem uma Conta D20 com acesso ao D20 Paper. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status, reason, ssoError, signIn, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (status !== "authenticated") return;
    const back = takeReturnPath();
    if (back && back !== location.pathname) navigate(back, { replace: true });
    else if (location.pathname.startsWith("/auth/")) navigate("/", { replace: true });
  }, [status, location.pathname, navigate]);

  if (status === "authenticated") return <>{children}</>;

  if (status === "loading") {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-6">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-[var(--color-brand)]" />
          <p className="text-sm text-slate-500">Verificando sua Conta D20…</p>
        </div>
      </Shell>
    );
  }

  if (status === "needs_onboarding") {
    return (
      <Shell>
        <h1 className="text-xl font-bold">Falta terminar sua Conta D20</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Escolha seu @usuário e nome no D20 Hub e depois volte aqui.</p>
        <a href={`${D20_HUB_URL}/boas-vindas`} className="btn-primary mt-6 w-full justify-center py-3">
          Completar no D20 Hub
        </a>
        <button onClick={signOut} className="mt-3 text-sm font-medium text-slate-500 hover:text-slate-800">
          Sair
        </button>
      </Shell>
    );
  }

  if (status === "blocked" || reason === "not_configured") {
    const r = REASONS[reason ?? ""] ?? { title: "Sem acesso", body: `Não foi possível entrar (${reason}).` };
    return (
      <Shell>
        <h1 className="text-xl font-bold">{r.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{r.body}</p>
        {reason !== "not_configured" && (
          <button onClick={signOut} className="mt-6 w-full rounded-lg border border-slate-200 py-3 text-sm font-semibold hover:bg-slate-50">
            Sair e entrar com outra conta
          </button>
        )}
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className="text-2xl font-extrabold tracking-tight">Entre para usar o D20 Paper</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        Editar, converter e organizar PDFs. Use a mesma Conta D20 dos outros apps do ecossistema.
      </p>
      {ssoError && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{SSO_ERRORS[ssoError] ?? `Falha no login (${ssoError}).`}</p>}
      <button onClick={() => void signIn()} className="btn-primary mt-6 w-full justify-center py-3 text-base">
        <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2l8.7 5v10L12 22l-8.7-5V7z" />
          <path d="M12 2v20M3.3 7L12 12l8.7-5" />
        </svg>
        Entrar com Conta D20
      </button>
      <p className="mt-4 text-xs text-slate-400">
        Não tem conta? Crie em{" "}
        <a href={D20_HUB_URL} className="font-medium text-slate-600 underline">
          {D20_HUB_URL.replace(/^https?:\/\//, "")}
        </a>
      </p>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,_#fff0ec,_#f8fafc_60%)] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <svg viewBox="0 0 32 32" width={38} height={38}>
            <path d="M7 3h13l7 7v19H7z" fill="var(--color-brand)" />
            <path d="M20 3v7h7" fill="#c23a1c" />
            <text x="17" y="24" fontFamily="Arial" fontWeight="700" fontSize="9" fill="#fff" textAnchor="middle">D20</text>
          </svg>
          <span className="text-2xl font-extrabold tracking-tight">
            D20<span className="text-[var(--color-brand)]">Paper</span>
          </span>
        </div>
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-xl shadow-slate-900/5">{children}</div>
      </div>
    </main>
  );
}
