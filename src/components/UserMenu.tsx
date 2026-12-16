import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { D20_HUB_URL } from "../lib/supabase";

export function UserMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);
  if (!user) return null;
  const initials = (user.displayName || user.username).slice(0, 2).toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full p-0.5 pr-3 transition hover:bg-slate-100" title={`@${user.username}`}>
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--color-brand)] text-xs font-bold text-white">{initials}</span>
        )}
        <span className="hidden text-sm font-semibold text-slate-700 sm:block">{user.displayName || user.username}</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-xl">
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="font-semibold">{user.displayName}</div>
            <div className="truncate text-xs text-slate-500">@{user.username}</div>
          </div>
          <a href={`${D20_HUB_URL}/conta`} target="_blank" rel="noreferrer" className="block px-4 py-2.5 text-slate-700 hover:bg-slate-50">
            Minha Conta D20
          </a>
          <button onClick={() => void signOut()} className="block w-full px-4 py-2.5 text-left text-red-600 hover:bg-red-50">
            Sair
          </button>
        </div>
      )}
    </div>
  );
}
