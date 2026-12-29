// Guias de horas (TASK-23): como cumprir complementares, extensão, estágio e Enade.
// As horas exigidas não entram nestes tipos. Elas saem da matriz.

export type TipoGuia = "complementares" | "extensao" | "estagio" | "enade";

export interface Fonte {
  nome: string;
  url: string;
  consultadaEm: string; // AAAA-MM-DD
}

export interface Regra {
  texto: string;
  /** chave em ArquivoGuias.fontes */
  fonte: string;
  /** o curso substitui a regra geral que tem a mesma chave */
  chave?: string;
  /** ausente vale para todas as matrizes do arquivo */
  matrizes?: number[];
  /** último dia em que a regra vale */
  ate?: string;
  /** texto que entra depois de `ate`. Sem ele, a regra some */
  depois?: string;
  confirmar?: boolean;
  /** só em `passos`. A tela junta os passos de mesmo grupo sob um subtítulo */
  grupo?: string;
}

export interface Contato {
  funcao: string;
  fonte: string;
  /** o curso substitui o contato geral que tem a mesma chave */
  chave?: string;
  email?: string;
  nome?: string;
  observacao?: string;
  matrizes?: number[];
}

export interface ConteudoGuia {
  oQueE?: Regra[];
  conta?: Regra[];
  naoConta?: Regra[];
  conversao?: Regra[];
  passos?: Regra[];
  erros?: Regra[];
  contatos?: Contato[];
}

export interface ArquivoGuias {
  curso: string | null; // nulo em geral.json
  matrizes: number[]; // vazio em geral.json
  fontes: Record<string, Fonte>;
  guias: Partial<Record<TipoGuia, ConteudoGuia>>;
}

export interface GuiaResolvido extends Required<ConteudoGuia> {
  tipo: TipoGuia;
  curso: string;
  matriz: number;
  fontes: Record<string, Fonte>; // só as citadas pelo que sobrou
}
