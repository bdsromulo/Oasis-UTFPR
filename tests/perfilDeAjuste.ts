// Perfil fictício comum aos testes do ajuste manual do histórico (TASK-109).
import matriz806 from "../data/matriz-806.json";
import matriz981 from "../data/matriz-981.json";
import matriz976 from "../data/design/matriz-976.json";
import matriz844 from "../data/eng-comp/matriz-844.json";
import matriz962 from "../data/eng-comp/matriz-962.json";
import matriz978 from "../data/eng-controle/matriz-978.json";
import matriz968 from "../data/eng-eletronica/matriz-968.json";
import matriz823 from "../data/eng-mecatronica/matriz-823.json";
import matriz973 from "../data/eng-mecatronica/matriz-973.json";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";

export const bsi = matriz981 as unknown as Matriz;
export const eng962 = matriz962 as unknown as Matriz;

/** Número e matriz, no formato que o `it.each` espalha nos argumentos. */
export const NOVE_MATRIZES: [number, Matriz][] = [
  bsi,
  matriz806 as unknown as Matriz,
  matriz844 as unknown as Matriz,
  eng962,
  matriz968 as unknown as Matriz,
  matriz978 as unknown as Matriz,
  matriz823 as unknown as Matriz,
  matriz973 as unknown as Matriz,
  matriz976 as unknown as Matriz,
].map((m) => [m.matriz, m]);

/** Aluno da 981 com IF69D aprovada como eletiva e o 2º estrato em 120 de 360h. */
export function perfilBsi(over: Partial<PerfilAluno> = {}): PerfilAluno {
  const { obrigatorias } = bsi.cargas;
  return {
    nome: "ALUNO FICTÍCIO",
    matricula: "0000000",
    curso: "Sistemas de Informação",
    matriz: 981,
    periodo: 6,
    coefAbsoluto: 0.8,
    coefNormalizado: 0.75,
    ingresso: "2023/1",
    cursadas: [
      {
        codigo: "IF69D",
        nome: "",
        situacao: "aprovado",
        origem: "eletiva",
        validado: true,
        media: 8,
        frequencia: 90,
        cht: 60,
        ano: 2026,
        semestre: 1,
      },
    ],
    aprovadas: new Set(["IF69D"]),
    matriculadas: [],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [
      { conjunto: "1159", nome: "Segundo Estrato", chObrigatoria: 360, chCursadaAprovada: 120, chFaltante: 240, chValidada: 0 },
      { conjunto: "1160", nome: "Terceiro Estrato", chObrigatoria: 345, chCursadaAprovada: 0, chFaltante: "faltantes", chValidada: 0 },
      { conjunto: "1161", nome: "Ciclo de Humanidades", chObrigatoria: 135, chCursadaAprovada: 0, chFaltante: 135, chValidada: 0 },
    ],
    eletivas: { chTotal: 105, chCursadaAprovada: 60, chFaltante: 45, chValidada: 60 },
    extensao: { chTotal: 330, chCursada: 0, chFaltante: 330 },
    resumoGeral: {
      obrigatorias: { total: obrigatorias, aprovada: 1000, faltante: obrigatorias - 1000, cursada: 1000, aprovadaTotal: 1000 },
      optativas: { total: 840, aprovada: 0, faltante: 840, cursada: 120, aprovadaTotal: 120 },
      eletivas: { total: 105, aprovada: 60, faltante: 45, cursada: 60, aprovadaTotal: 60 },
    },
    avisos: [],
    ...over,
  };
}
