import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { AuthGate } from "./auth/AuthGate";
import { Home } from "./pages/Home";
import { Spinner } from "./components/ToolShell";

const EditPdf = lazy(() => import("./pages/EditPdf").then((m) => ({ default: m.EditPdf })));
const Organize = lazy(() => import("./tools/Organize"));

const ROUTES: Record<string, React.LazyExoticComponent<React.ComponentType>> = {
  "juntar-pdf": lazy(() => import("./tools/Merge")),
  "dividir-pdf": lazy(() => import("./tools/Split")),
  "comprimir-pdf": lazy(() => import("./tools/Compress")),
  "word-para-pdf": lazy(() => import("./tools/WordToPdf")),
  "pdf-para-word": lazy(() => import("./tools/PdfToWord")),
  "pdf-para-jpg": lazy(() => import("./tools/PdfToJpg")),
  "jpg-para-pdf": lazy(() => import("./tools/JpgToPdf")),
  "marca-dagua": lazy(() => import("./tools/Watermark")),
  "numerar-paginas": lazy(() => import("./tools/PageNumbers")),
  "proteger-pdf": lazy(() => import("./tools/Protect")),
  "desbloquear-pdf": lazy(() => import("./tools/Unlock")),
};

export default function App() {
  return (
    <AuthGate>
      <Header />
      <Suspense fallback={<Spinner msg="Carregando…" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/editar-pdf" element={<EditPdf />} />
          <Route path="/assinar-pdf" element={<EditPdf key="sign" mode="sign" />} />
          <Route path="/organizar-pdf" element={<Organize key="org" />} />
          <Route path="/girar-pdf" element={<Organize key="rot" rotateOnly />} />
          {Object.entries(ROUTES).map(([slug, C]) => (
            <Route key={slug} path={`/${slug}`} element={<C key={slug} />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AuthGate>
  );
}
