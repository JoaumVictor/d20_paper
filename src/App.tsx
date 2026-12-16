import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { AuthGate } from "./auth/AuthGate";
import { Home } from "./pages/Home";
const EditPdf = lazy(() => import("./pages/EditPdf").then((m) => ({ default: m.EditPdf })));

export default function App() {
  return (
    <AuthGate>
      <Header />
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/editar-pdf" element={<EditPdf />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </AuthGate>
  );
}
