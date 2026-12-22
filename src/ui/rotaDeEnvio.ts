// Endereço próprio do envio de curso (TASK-106), para o link poder ser compartilhado.
// O build publica a mesma página em `enviar-curso/index.html` (vite.config.ts).
import { CURSOS_MAPEADOS, cursoDoCatalogo } from "../domain/catalogo";

const CAMINHO = "enviar-curso/";

export function ehPaginaDeEnvio(pathname: string, base: string): boolean {
  return `${pathname.replace(/\/$/, "")}/` === base + CAMINHO;
}

/** Curso que veio no link. Nulo quando não existe ou quando já tem a visão completa. */
export function cursoDoLink(search: string): string | null {
  const id = new URLSearchParams(search).get("curso");
  return id && cursoDoCatalogo(id) && !CURSOS_MAPEADOS[id] ? id : null;
}

export function linkDeEnvio(cursoId?: string): string {
  return `${import.meta.env.BASE_URL}${CAMINHO}${cursoId ? `?curso=${cursoId}` : ""}`;
}
