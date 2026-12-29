// Quanto o aluno já cumpriu do que o guia explica. Só lê o que o motor calcula.
import { componentesDeRegistro, declaradoNoPerfil, registradoNoHistorico } from "../motor/componentesRegistro";
import type { Matriz, PerfilAluno } from "../tipos";
import type { TipoGuia } from "./tipos";

export type EstadoItem = "registrado" | "declarado" | "sem-registro";

export interface ProgressoGuia {
  /** horas da matriz. Zero no Enade, como os três campos abaixo. */
  exigidas: number;
  registradas: number;
  declaradas: number;
  faltam: number;
  /** componentes da matriz. Vazio na extensão. */
  itens: { codigo: string; rotulo: string; horas: number; estado: EstadoItem }[];
}

/** `perfil` é o do histórico com as declarações do aluno. */
export function progressoDoGuia(tipo: TipoGuia, perfil: PerfilAluno, matriz: Matriz): ProgressoGuia {
  let exigidas = 0;
  let registradas = 0;
  let declaradas = 0;
  let itens: ProgressoGuia["itens"] = [];

  if (tipo === "extensao") {
    exigidas = matriz.cargas.extensao;
    declaradas = perfil.extensao?.chDeclarada ?? 0;
    // `chCursada` já inclui o declarado.
    registradas = (perfil.extensao?.chCursada ?? 0) - declaradas;
  } else {
    itens = componentesDeRegistro(matriz)
      .filter((c) => c.tipo === tipo)
      .map((c) => ({
        codigo: c.codigo,
        rotulo: c.rotulo.replace("ENADE", "Enade"),
        horas: c.horas,
        // O declarado vem antes, porque `registradoNoHistorico` aceita os dois.
        estado: declaradoNoPerfil(c.codigo, perfil)
          ? "declarado"
          : registradoNoHistorico(c.codigo, perfil, matriz)
            ? "registrado"
            : "sem-registro",
      }));
    const somar = (estado?: EstadoItem) =>
      itens.reduce((total, i) => total + (!estado || i.estado === estado ? i.horas : 0), 0);
    exigidas = somar();
    registradas = somar("registrado");
    declaradas = somar("declarado");
  }

  return { exigidas, registradas, declaradas, faltam: Math.max(0, exigidas - registradas - declaradas), itens };
}

/** Nulo sem histórico ou quando o guia é de outra matriz que a do aluno. */
export function progressoDoAluno(tipo: TipoGuia, perfil: PerfilAluno | null, matriz: Matriz): ProgressoGuia | null {
  return perfil && perfil.matriz === matriz.matriz ? progressoDoGuia(tipo, perfil, matriz) : null;
}
