import { StrictMode, Suspense, lazy } from "react";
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
import { receberLoginDaPagina } from "./domain/feedback/retornoLogin";
import { App } from "./ui/App";
import { CarregandoCurso, FalhaAoCarregarCurso } from "./ui/EsperaDoCurso";
import { cursoDoLink, ehPaginaDeEnvio } from "./ui/rotaDeEnvio";

// O envio de curso tem endereço próprio e não depende do curso salvo no navegador.
const PaginaDeEnvio = lazy(() => import("./ui/PaginaDeEnvio").then((m) => ({ default: m.PaginaDeEnvio })));
const naPaginaDeEnvio = ehPaginaDeEnvio(window.location.pathname, import.meta.env.BASE_URL);

const retornoLogin = receberLoginDaPagina();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FalhaAoCarregarCurso>
      <Suspense fallback={<CarregandoCurso />}>
        {naPaginaDeEnvio ? (
          <PaginaDeEnvio cursoId={cursoDoLink(window.location.search)} />
        ) : (
          <App retornoLogin={retornoLogin} />
        )}
      </Suspense>
    </FalhaAoCarregarCurso>
  </StrictMode>,
);
