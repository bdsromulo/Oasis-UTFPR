import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Fontes auto-hospedadas (privacidade: nenhuma requisição a CDN do Google).
// Famílias "Outfit" e "Plus Jakarta Sans" — mesmos nomes usados em index.css.
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./index.css";
import { App } from "./ui/App";

declare const __OASIS_BETA__: boolean;

const raiz = createRoot(document.getElementById("root")!);

if (__OASIS_BETA__ && new URLSearchParams(location.search).has("teste-login")) {
  // Teste descartável do login Google (TASK-65, fase 0). O build da produção não o leva.
  void import("./ui/feedback/TesteLogin").then(({ default: TesteLogin }) => raiz.render(<TesteLogin />));
} else {
  raiz.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
