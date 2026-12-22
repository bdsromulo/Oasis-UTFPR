// Tipos canônicos da plataforma. Espelham data/matriz-981.json e data/turmas/*.json.

// ---------- matriz ----------
export interface Matriz {
  matriz: number;
  curso: string;
  campus: string;
  cargas: {
    obrigatorias: number;
    optativas: number;
    extensao: number;
    eletiva: number;
    soma: number;
    soma_sem_ext: number;
    chext_disc_obrigatorias: number;
    chext_disc_optativas: number;
    ch_total_ppc: number;
  };
  conjuntos: Record<string, Conjunto>;
  eletiva: { ch: number; periodo_inicial: number; periodo_final: number; prereq_periodo: number };
  disciplinas: DisciplinaMatriz[];
}

export interface Conjunto {
  nome: string;
  /** conjunto-pai quando a legenda oficial declara uma subárea */
  pai?: string | number | null;
  periodo_inicial: number;
  periodo_final: number;
  ch: number;
  ch_semanal: number | null;
}

export interface DisciplinaMatriz {
  codigo: string;
  nome: string;
  periodo: number;
  /** null = obrigatória do 1º estrato; 1159 = 2º estrato; 1161 = humanidades; 1162..1173 = trilhas */
  conjunto: number | null;
  modelo: string;
  aulas_semanais: { teoricas: number; praticas: number; total: number; aps: number; apcc: number };
  horas: { ad: number; chext: number; chead: number; total: number };
  /** códigos de disciplina ou "Período:N" */
  prerequisitos: string[];
  equivalentes: {
    codigo: string;
    cht: number | null;
    grupo: string | null;
    /** "curadoria" quando a equivalência veio de data/anotacoes-<matriz>.json. Ausente = PDF oficial. */
    origem?: OrigemDado;
    /** A coordenação credita sem pedido do aluno. Ver `motor/equivalenciaAutomatica.ts`. */
    automatica?: true;
  }[];
  /** "curadoria" quando a disciplina não está na Consulta e foi acrescentada pela anotação. Ausente = PDF oficial. */
  origem?: OrigemDado;
}

/**
 * De onde veio uma disciplina ou equivalência da matriz servida. Só a curadoria é
 * marcada (tools/aplicar_anotacoes.py). A regra do dono pede essa distinção: a turma
 * só pode ser pedida na matrícula quando a equivalência está declarada na matriz
 * oficial, e a curada vale por consignação (revisão de classificação, seção 8.1).
 */
export type OrigemDado = "curadoria";

// ---------- turmas do semestre ----------
export interface OfertaSemestre {
  curso: string;
  semestre: string;
  fonte: string;
  disciplinas: DisciplinaOfertada[];
}

export interface DisciplinaOfertada {
  codigo: string;
  nome: string;
  aulas_semanais_presenciais: number | null;
  aulas_semanais_assincronas: number | null;
  horas_semestrais_extensionistas: number | null;
  turmas: Turma[];
}

export interface Turma {
  codigo: string;
  enquadramento: string;
  vagas_total: number | null;
  vagas_calouros: number | null;
  reserva: string;
  prioridade_cursos: { ordem: number; curso: string }[];
  horarios: Horario[];
  professores?: string[];
  professores_raw: string;
  optativa_matrizes: string[];
  optativa: boolean;
  /** Se criada via equivalência/agrupamento no catálogo, indica o código original da disciplina onde a turma existe (ex: "IF69D") */
  codDisciplinaOriginal?: string;
  /** Se criada via equivalência/agrupamento no catálogo, indica o código original da turma (ex: "S11") */
  codTurmaOriginal?: string;
}

export interface Horario {
  /** 2=segunda .. 7=sábado */
  dia: number;
  turno: "M" | "T" | "N";
  /** 1..6 */
  aula: number;
  sala: string | null;
  /** vazia nos câmpus de uma sede só, onde não há o que mostrar (TASK-96) */
  sede: "" | "Centro" | "Ecoville" | "Neoville";
}

// ---------- perfil do aluno (derivado do Histórico Escolar; nunca sai do navegador) ----------
export type Situacao =
  | "aprovado"
  | "reprovado"
  | "consignado"
  | "cancelado"
  | "cursando"
  | "dispensado";

export interface DisciplinaCursada {
  codigo: string;
  /**
   * Código da disciplina efetivamente cursada quando o histórico registra uma
   * consignação sob o código canônico da matriz do aluno.
   *
   * Ex.: a 844 mostra `CSA30`, mas anota que a turma cursada foi `ICSA30`.
   * O primeiro continua resolvendo o progresso; o segundo identifica a oferta e
   * a avaliação da experiência real.
   */
  codigoOriginal?: string;
  nome: string;
  situacao: Situacao;
  /** "obrigatoria" | "optativa" (2º estrato/trilhas/humanidades) | "eletiva" */
  origem: "obrigatoria" | "optativa" | "eletiva";
  /**
   * Só para origem "eletiva": coluna "Validado" da tabela de eletivas. O parser
   * guarda apenas as validadas — uma eletiva não validada é reprovação ou teve o
   * crédito consumido por convalidação numa obrigatória, e em nenhum dos casos
   * conta como eletiva.
   */
  validado?: boolean;
  media: number | null;
  frequencia: number | null;
  cht: number | null;
  ano: number | null;
  semestre: number | null;
  /** Docentes impressos no histórico; nunca são inferidos quando ausentes. */
  professores?: string[];
  /**
   * Marca a disciplina que o aluno está cursando e escolheu contar como
   * aprovada no planejamento. Não vem do PDF: é sempre derivada, nunca
   * persistida junto do perfil, e some quando ele desmarca a matéria.
   */
  presumida?: boolean;
  /**
   * Marca o componente (estágio, atividades complementares ou ENADE) que o
   * aluno declarou como concluído e que o histórico ainda não registra
   * (TASK-64). Também é derivada e nunca persiste junto do perfil.
   */
  declarada?: boolean;
}

export interface ResumoConjunto {
  conjunto: string;
  nome: string;
  chObrigatoria: number;
  chCursadaAprovada: number;
  chFaltante: number | "faltantes";
  chValidada: number;
}

export interface PerfilAluno {
  nome: string;
  matricula: string | null;
  curso: string;
  matriz: number | null;
  periodo: number | null;
  coefAbsoluto: number | null;
  coefNormalizado: number | null;
  ingresso: string | null;
  cursadas: DisciplinaCursada[];
  /** códigos com aprovação/consignação (contam para pré-requisito) */
  aprovadas: Set<string>;
  matriculadas: {
    codigo: string;
    nome: string;
    turma: string;
    situacao: string;
    /**
     * Semestre da matrícula, lido do cabeçalho "Disciplinas Matriculadas -
     * 2026/2". É o que distingue matérias em curso agora de um PDF antigo
     * carregado meses depois — só as do semestre corrente podem ser presumidas
     * como aprovadas. `null` quando o cabeçalho vem sem o sufixo.
     */
    semestre?: string | null;
  }[];
  obrigatoriasFaltantes: { periodo: number; codigo: string; nome: string }[];
  dependencias: { codigo: string; nome: string }[];
  resumoConjuntos: ResumoConjunto[];
  eletivas: {
    chCursadaAprovada: number;
    chFaltante: number;
    chValidada: number;
    chTotal: number;
  } | null;
  extensao: {
    chTotal: number;
    /** registrada no histórico, somada à declarada quando há declaração */
    chCursada: number;
    chFaltante: number;
    /**
     * Parte de `chCursada` que o aluno declarou e o Portal ainda não lançou
     * (TASK-64). Só existe no perfil derivado.
     */
    chDeclarada?: number;
  } | null;
  resumoGeral: {
    obrigatorias: {
      total: number;
      /** Coluna C: carga aprovada/validada que já integraliza o curso. */
      aprovada: number;
      faltante: number;
      /** Coluna B: carga cursada, independentemente da situação. */
      cursada?: number;
      /** Coluna E: toda carga cursada e aprovada, ainda que aguarde validação. */
      aprovadaTotal?: number;
    };
    optativas: {
      total: number;
      aprovada: number;
      faltante: number;
      cursada?: number;
      aprovadaTotal?: number;
    };
    eletivas: {
      total: number;
      aprovada: number;
      faltante: number;
      cursada?: number;
      aprovadaTotal?: number;
    };
  } | null;
  dataEmissao?: string | null;
  periodoDocumento?: string | null;
  avisos: string[];
}

export interface SelecaoTurma {
  codDisciplina: string;
  codTurma: string;
  /** Se selecionou via turma que estava agrupada sob outro código (equivalência/mesmo nome) */
  codDisciplinaOferta?: string;
  /** Turma que não está na relação do curso, escolhida em "Turma de outro curso" (TASK-79) */
  externa?: TurmaExterna;
}

/**
 * Turma de outra relação de Turmas Abertas, do câmpus do aluno ou de outro. Viaja
 * com os próprios dados, porque a oferta do curso, onde a seleção comum é
 * resolvida, não a tem. A fase sai do código, como em qualquer turma.
 */
export interface TurmaExterna {
  /** a disciplina com só esta turma */
  disciplina: DisciplinaOfertada;
  turma: Turma;
  /** nome do câmpus, como "Curitiba" */
  campus: string;
  /** semestre das Turmas Abertas de onde a turma saiu */
  semestre: string;
  /** nomes dos cursos em cuja relação a turma aparece */
  relacoes: string[];
}
