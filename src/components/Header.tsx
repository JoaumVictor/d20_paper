import { Link } from "react-router-dom";
import { UserMenu } from "./UserMenu";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" width={30} height={30}>
        <path d="M7 3h13l7 7v19H7z" fill="var(--color-brand)" />
        <path d="M20 3v7h7" fill="#c23a1c" />
        <text x="17" y="24" fontFamily="Arial" fontWeight="700" fontSize="9" fill="#fff" textAnchor="middle">D20</text>
      </svg>
      <span className="text-lg font-extrabold tracking-tight">
        D20<span className="text-[var(--color-brand)]">Paper</span>
      </span>
    </Link>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-20 flex h-[var(--header-h)] items-center gap-6 border-b border-slate-200 bg-white/95 px-5 backdrop-blur">
      <Logo />
      <nav className="hidden items-center gap-5 text-sm font-semibold text-slate-600 sm:flex">
        <Link to="/juntar-pdf" className="hover:text-[var(--color-brand)]">Juntar</Link>
        <Link to="/dividir-pdf" className="hover:text-[var(--color-brand)]">Dividir</Link>
        <Link to="/comprimir-pdf" className="hover:text-[var(--color-brand)]">Comprimir</Link>
        <Link to="/editar-pdf" className="hover:text-[var(--color-brand)]">Editar</Link>
        <Link to="/assinar-pdf" className="hover:text-[var(--color-brand)]">Assinar</Link>
        <Link to="/" className="hover:text-[var(--color-brand)]">Todas as ferramentas</Link>
      </nav>
      <div className="flex-1" />
      <span className="hidden text-xs text-slate-400 lg:block">Seus arquivos são processados no seu navegador</span>
      <UserMenu />
    </header>
  );
}
