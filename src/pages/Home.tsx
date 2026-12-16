import { useState } from "react";
import { Link } from "react-router-dom";
import { TOOLS, type Category } from "../lib/tools";
import { ToolIcon } from "../components/ToolShell";

const CATS: ("Todas" | Category)[] = ["Todas", "Organizar", "Otimizar", "Converter", "Editar", "Segurança"];

export function Home() {
  const [cat, setCat] = useState<(typeof CATS)[number]>("Todas");
  const list = cat === "Todas" ? TOOLS : TOOLS.filter((t) => t.category === cat);
  return (
    <main className="min-h-[calc(100vh-var(--header-h))] bg-slate-50">
      <section className="mx-auto max-w-5xl px-6 pt-14 pb-8 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Todas as ferramentas de PDF num só lugar</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
          Edite, converta, junte e organize seus documentos. Tudo processado no seu navegador — seus arquivos não saem do seu computador.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${cat === c ? "bg-[var(--color-ink)] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300"}`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-6 pb-20 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((t) => (
          <Link
            key={t.slug}
            to={`/${t.slug}`}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--color-brand)] hover:shadow-md"
          >
            <ToolIcon color={t.color} path={t.icon} />
            <h2 className="mt-4 text-lg font-bold">{t.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{t.description}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}
