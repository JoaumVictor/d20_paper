import { Link } from "react-router-dom";
import { TOOLS } from "../lib/tools";

export function Home() {
  return (
    <main className="bg-slate-50">
      <section className="mx-auto max-w-5xl px-6 pt-14 pb-10 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Todas as ferramentas de PDF num só lugar</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
          Edite, converta, junte e organize seus documentos. Grátis, rápido e direto no navegador.
        </p>
      </section>
      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-6 pb-20 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((t) => {
          const body = (
            <>
              <div className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: t.color + "1a", color: t.color }}>
                <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d={t.icon} />
                </svg>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <h2 className="text-lg font-bold">{t.title}</h2>
                {!t.ready && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">em breve</span>}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{t.description}</p>
            </>
          );
          return t.ready ? (
            <Link key={t.slug} to={`/${t.slug}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--color-brand)] hover:shadow-md">
              {body}
            </Link>
          ) : (
            <div key={t.slug} className="cursor-not-allowed rounded-2xl border border-slate-200 bg-white p-5 opacity-60">
              {body}
            </div>
          );
        })}
      </section>
    </main>
  );
}
