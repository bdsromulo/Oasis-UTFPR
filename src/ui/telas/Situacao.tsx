import { useMemo, type ReactNode } from "react";
import type { Matriz, PerfilAluno } from "../../domain/tipos";
import { montarPainel, progressoGlobalDoCurso } from "../../domain/motor/situacao";
import { nomeDeEletiva } from "../../domain/eletivas";
import { Badge, Barra, Card, EtiquetaComOrigem, Rosca } from "../componentes";
import {
  DICA_CR_NORMALIZADO,
  formatarCoeficiente,
} from "../../domain/coeficientes";
import { IconCheck, IconHelp, IconWarning } from "../icons";
import type { CategoriaCatalogo } from "./Catalogo";
import {
  contaNoBlocoOptativo,
  creditaExtensao,
  descricaoDoCurso,
  categoriaSimples,
  ehGrupoOpcao,
  grupoOpcaoDe,
} from "../../domain/cursos";
import { nomeLegivel } from "../textos";
import { useAbrirFicha } from "../feedback/abrirFicha";
import {
  componentesDeRegistro,
  declaradoNoPerfil,
  estagiosDaMatriz,
  extensaoRegistrada,
} from "../../domain/motor/componentesRegistro";
import { temGuia, TITULO_GUIA } from "../../domain/guias/indice";
import { progressoDoGuia } from "../../domain/guias/progresso";
import type { TipoGuia } from "../../domain/guias/tipos";
import { LinkGuia, type AbrirGuia } from "./LinkGuia";
import { cumpre } from "../../domain/motor/elegiveis";
import { criarMapaIdentidade } from "../../domain/motor/identidade";
import { SeloAguardandoRegistro } from "./PainelRegistrosPendentes";

export function renderizarTextoComCodigos(texto: string, matriz: Matriz) {
  const partes = texto.split(/([A-Z]{2,5}\d{1,4}[A-Z]?)/g);
  return partes.map((parte, idx) => {
    const d = matriz.disciplinas.find((dm) => dm.codigo === parte);
    if (d) {
      return (
        <span
          key={idx}
          title={`${d.codigo} · ${nomeLegivel(d.nome)} (${d.periodo ? `${d.periodo}º período` : "Optativa"}) · ${d.horas.total}h`}
          className="cursor-help font-mono font-bold underline decoration-dotted decoration-utfpr-500 underline-offset-2 text-zinc-900 dark:text-zinc-100 hover:text-utfpr-600 dark:hover:text-utfpr-400 transition-colors"
        >
          {parte}
        </span>
      );
    }
    return parte;
  });
}

const ESTADO_NA_LINHA = {
  registrado: "registrado",
  declarado: "aguardando registro",
  "sem-registro": "sem registro",
};

/**
 * Uma linha da lista de categorias. Antes eram seis cartões em grade, cada um
 * com número grande, barra e um "Exibir Lista". Numa lista só as barras ficam
 * alinhadas e dá para comparar as categorias de relance. A linha inteira abre
 * o catálogo da categoria, então o alvo de toque é a linha, não um link de 16px.
 */
function LinhaProgresso(props: {
  titulo: string;
  cumprido: number;
  exigido: number;
  rodape?: ReactNode;
  concluidas?: { codigo: string; nome: string; cht?: number | null }[];
  categoria: CategoriaCatalogo;
  onAbrirCatalogo?: (cat: CategoriaCatalogo) => void;
  /** substitui a barra contínua (o estágio usa um bloco por etapa) */
  barra?: ReactNode;
  /** substitui o "345 / 2005h" */
  valor?: ReactNode;
  /** substitui o "faltam Xh" */
  situacao?: string;
  /** link do guia. Fica fora do botão da linha, alinhado ao título. */
  guia?: ReactNode;
}) {
  const completo = props.cumprido >= props.exigido && props.exigido > 0;
  const falta = Math.max(0, props.exigido - props.cumprido);

  return (
    <li>
      <button
        type="button"
        onClick={() => props.onAbrirCatalogo?.(props.categoria)}
        className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-5 py-4 text-left transition-colors hover:bg-zinc-50 focus-visible:bg-zinc-50 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_7.5rem] dark:hover:bg-zinc-800/40 dark:focus-visible:bg-zinc-800/40"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">{props.titulo}</span>
          {props.rodape && (
            <span className="mt-0.5 block text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{props.rodape}</span>
          )}
        </span>
        <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
          {props.barra ?? <Barra valor={props.cumprido} max={props.exigido} classe="h-2" />}
        </span>
        <span className="col-start-2 row-start-1 text-right md:col-start-auto md:row-start-auto">
          <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {props.valor ?? (
              <>
                {props.cumprido}
                <span className="font-normal text-zinc-400"> / {props.exigido}h</span>
              </>
            )}
          </span>
          <span
            className={`mt-0.5 flex items-center justify-end gap-1 text-xs ${
              completo ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            {completo && <IconCheck className="h-3.5 w-3.5" />}
            {completo ? "concluído" : (props.situacao ?? `faltam ${falta}h`)}
          </span>
        </span>
      </button>
      {props.guia && <div className="-mt-3 px-5 pb-1">{props.guia}</div>}
    </li>
  );
}

/**
 * Complementares e Enade não entram nas horas por categoria, então a linha não
 * abre o Catálogo nem soma ao progresso geral. Só existe em matriz com guia.
 */
function LinhaRegistro(props: {
  tipo: "complementares" | "enade";
  perfil: PerfilAluno;
  matriz: Matriz;
  onAbrirGuia?: AbrirGuia;
}) {
  const { itens, exigidas } = progressoDoGuia(props.tipo, props.perfil, props.matriz);
  if (itens.length === 0) return null;
  const concluido = itens.every((i) => i.estado === "registrado");
  const feitos = itens.filter((i) => i.estado !== "sem-registro").length;
  const declarado = !concluido && feitos === itens.length;
  // No Enade são duas provas. Quando só uma está feita, o rodapé diz qual.
  const misto = itens.some((i) => i.estado !== itens[0].estado);

  return (
    <li>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 pt-4">
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">{TITULO_GUIA[props.tipo]}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {props.tipo === "complementares"
              ? `${exigidas}h na matriz`
              : misto
                ? itens.map((i) => `${nomeLegivel(i.rotulo)} ${ESTADO_NA_LINHA[i.estado]}`).join(" e ")
                : "Prova sem carga horária"}
          </span>
        </span>
        <span className="text-right text-xs text-zinc-500 dark:text-zinc-400">
          {concluido ? (
            <span className="flex items-center justify-end gap-1 font-medium text-emerald-700 dark:text-emerald-400">
              <IconCheck className="h-3.5 w-3.5" />
              concluído
            </span>
          ) : declarado ? (
            <SeloAguardandoRegistro />
          ) : feitos > 0 ? (
            `${feitos} de ${itens.length}`
          ) : props.tipo === "enade" ? (
            "sem registro no histórico"
          ) : (
            "a fazer"
          )}
        </span>
      </div>
      <div className="px-5 pb-1">
        <LinkGuia tipo={props.tipo} matriz={props.matriz.matriz} onAbrir={props.onAbrirGuia} />
      </div>
    </li>
  );
}

/** "a, b e c" */
const enumerar = (partes: string[]) => partes.join(", ").replace(/, ([^,]*)$/, " e $1");

export function TelaSituacao(props: {
  perfil: PerfilAluno | null;
  /** histórico e declarações, sem as matérias presumidas do planejamento. Ausente vale `perfil` */
  perfilDoGuia?: PerfilAluno | null;
  matriz: Matriz;
  onAbrirConfiguracoes?: () => void;
  onAbrirCatalogo?: (cat: CategoriaCatalogo) => void;
  onAbrirGuia?: AbrirGuia;
}) {
  const { perfil, matriz, onAbrirCatalogo } = props;
  const semPresuncao = props.perfilDoGuia ?? perfil;
  const abrirFicha = useAbrirFicha();
  const concluidasMapa = useMemo(() => {
    const mapa: Record<string, { codigo: string; nome: string; cht?: number | null }[]> = {
      obrigatorias: [],
      segundoEstrato: [],
      humanidades: [],
      opcoes: [],
      eletivas: [],
      extensao: [],
    };
    if (!perfil) return mapa;

    for (const c of perfil.cursadas) {
      if (c.situacao !== "aprovado" && c.situacao !== "consignado" && c.situacao !== "dispensado") continue;
      const dm = matriz.disciplinas.find((d) => d.codigo === c.codigo);
      // eletiva de outro curso não está na matriz: o nome vem da pool de eletivas
      const nome = dm ? dm.nome : nomeDeEletiva(c.codigo) ?? c.nome;
      const item = { codigo: c.codigo, nome, cht: c.cht || (dm ? dm.horas.total : null) };

      if (creditaExtensao(matriz, dm)) {
        mapa.extensao.push(item);
      }

      if (c.origem === "obrigatoria" || (dm && dm.conjunto === null)) {
        mapa.obrigatorias.push(item);
      } else if (dm && categoriaSimples(descricaoDoCurso(matriz), dm.conjunto)?.id === "segundoEstrato") {
        mapa.segundoEstrato.push(item);
      } else if (dm && categoriaSimples(descricaoDoCurso(matriz), dm.conjunto)?.id === "humanidades") {
        mapa.humanidades.push(item);
      } else if (dm && ehGrupoOpcao(descricaoDoCurso(matriz), dm.conjunto)) {
        // o crédito é do grupo de topo, não da subárea em que a disciplina está
        const key = String(grupoOpcaoDe(descricaoDoCurso(matriz), dm.conjunto));
        if (!mapa[key]) mapa[key] = [];
        mapa[key].push(item);
        mapa.opcoes.push(item);
      } else if (dm && contaNoBlocoOptativo(descricaoDoCurso(matriz), dm.conjunto)) {
        const key = String(dm.conjunto);
        if (!mapa[key]) mapa[key] = [];
        mapa[key].push(item);
      } else {
        mapa.eletivas.push(item);
      }
    }
    return mapa;
  }, [perfil, matriz]);

  // Os estágios variam por curso: BSI tem dois de 200h, Eng. Comp. um de 400h.
  // Lidos da matriz. O declarado pelo aluno (TASK-64) conta como feito, mas
  // aparece separado do que o Portal registrou.
  const estagios = useMemo(() => {
    const mapa = criarMapaIdentidade(matriz);
    return estagiosDaMatriz(matriz).map((e) => ({
      codigo: e.codigo,
      rotulo: nomeLegivel(e.rotulo),
      ch: e.horas,
      feito: cumpre(e.codigo, perfil, mapa),
      declarado: declaradoNoPerfil(e.codigo, perfil),
      // Feito só porque a matéria em curso conta como aprovada.
      emCurso: cumpre(e.codigo, perfil, mapa) && !cumpre(e.codigo, semPresuncao, mapa),
    }));
  }, [perfil, semPresuncao, matriz]);

  const qtdEstagio = estagios.filter((e) => e.feito).length;
  const estagiosDeclarados = estagios.filter((e) => e.declarado);
  // Só com guia, que é a tela em que o mesmo estágio aparece sem registro.
  const estagiosEmCurso = temGuia("estagio", matriz.matriz) ? estagios.filter((e) => e.emCurso) : [];

  // Régua única, compartilhada com o Simulador de Formatura: as duas telas
  // respondem "quanto do curso já fiz" e precisam do mesmo número.
  const global = useMemo(() => progressoGlobalDoCurso(perfil, matriz), [perfil, matriz]);
  const horasTotalPPC = global.total;
  const horasAprovadasGlobal = global.cumprido;

  if (!perfil) {
    return (
      <Card titulo="Modo livre, sem histórico importado" classe="p-6 sm:p-8 text-center max-w-2xl mx-auto my-8">
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed mb-6">
          Você está navegando no portal no modo <strong>Grade na Hora (Modo Livre)</strong> sem um histórico escolar do Portal do Aluno atrelado à sua sessão.
          Para visualizar o progresso de horas nos estratos (1º, 2º e 3º), trilhas cumpridas e checagem automática de pré-requisitos, importe seu PDF.
        </p>
        <button
          onClick={props.onAbrirConfiguracoes}
          className="inline-flex items-center gap-2 rounded-xl bg-utfpr-500 px-4 py-2.5 font-display text-xs font-bold text-zinc-950 transition-colors hover:bg-utfpr-400"
        >
          <span>Abrir Configurações e Importar Histórico (PDF)</span>
        </button>
      </Card>
    );
  }

  const painel = montarPainel(perfil, matriz);
  // Nulo sem guia, para a linha de curso sem guia não ganhar nem o espaço dele.
  const linkDoGuia = (tipo: TipoGuia) =>
    props.onAbrirGuia && temGuia(tipo, matriz.matriz) ? (
      <LinkGuia tipo={tipo} matriz={matriz.matriz} onAbrir={props.onAbrirGuia} />
    ) : null;
  const linhasDeRegistro = (["complementares", "enade"] as const).filter(
    (tipo) => temGuia(tipo, matriz.matriz) && componentesDeRegistro(matriz).some((c) => c.tipo === tipo),
  );
  const obr = painel.obrigatorias;
  const extDeclaradas = perfil.extensao?.chDeclarada ?? 0;
  const extRegistradas = extensaoRegistrada(semPresuncao) - (semPresuncao?.extensao?.chDeclarada ?? 0);
  const extEmCurso = (painel.extensao?.cumprido ?? 0) - extDeclaradas - extRegistradas;

  // A exigência do bloco de trilhas varia por curso: BSI pede 3 trilhas dentro
  // de 345h; Eng. Comp. pede 2 dentro de 270h. Ambos saem da descrição do curso
  // e do conjunto agregador da matriz.
  const cursoDesc = descricaoDoCurso(matriz);
  const totalExigido3Estrato =
    (cursoDesc.agregadorTrilhas
      ? matriz.conjuntos[String(cursoDesc.agregadorTrilhas)]?.ch
      : undefined) ?? 345;
  const somaCumpridoTrilhas =
    painel.blocoOptativo?.cumprido ??
    painel.trilhas.reduce((acc, t) => acc + t.cumprido, 0);
  const trilhasExigidas = cursoDesc.trilhasExigidas;
  const horasExcedentesTrilhas = Math.max(0, somaCumpridoTrilhas - totalExigido3Estrato);
  const exibeBlocoTrilhas = painel.blocoOptativo !== null || painel.trilhas.length > 0;

  return (
    <div className="space-y-8">
      {painel.inconsistencias.map((inc) => (
        <div
          key={inc}
          className="flex items-center gap-2 rounded-xl border border-red-300/80 bg-red-50/80 p-3.5 text-sm font-medium text-red-800 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-200"
        >
          <IconWarning className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{inc}</span>
        </div>
      ))}

      {/* MINI CABEÇALHO COM PERÍODO, CR E PROGRESSO GLOBAL DE HORAS (ITEM 3) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 rounded-xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-4 sm:gap-10">
          <div className="col-span-2 sm:col-span-1">
            <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Período de Referência
            </span>
            <div className="mt-0.5 font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {perfil.periodo ? `${perfil.periodo}º Período` : "Em Curso"}
              <span className="ml-2 font-sans text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                ({perfil.ingresso ? `Ingresso: ${perfil.ingresso}` : `Matriz ${matriz.matriz}`})
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-zinc-200 dark:bg-zinc-800 hidden sm:block" />

          <div className="col-span-2 flex flex-row items-start justify-around gap-4 sm:gap-6 rounded-xl border border-zinc-200/80 bg-zinc-50/50 px-4 py-2 dark:border-zinc-800/80 dark:bg-zinc-800/30 sm:col-span-1 sm:justify-start flex-nowrap whitespace-nowrap overflow-hidden">
            {/* Os dois com o mesmo peso: nenhum é mais importante na tela. O valor é o
                do Portal, com vírgula. Só o normalizado tem dica, a de que vale na
                matrícula. Ela abre no mouse, no toque e no teclado, e o rótulo tem 44px
                de alvo de toque pelo padding com margem negativa. */}
            <div>
              <span className="flex text-xs font-medium text-zinc-500 dark:text-zinc-400">CR Absoluto</span>
              <div className="mt-0.5 font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {formatarCoeficiente(perfil.coefAbsoluto)}
              </div>
            </div>

            <div className="h-8 w-px self-center bg-zinc-200 dark:bg-zinc-700" />

            <div>
              <EtiquetaComOrigem dica={DICA_CR_NORMALIZADO} classe="-my-3.5 flex items-center gap-1 py-3.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                CR Normalizado
                <IconHelp className="h-3.5 w-3.5 shrink-0" />
              </EtiquetaComOrigem>
              <div className="mt-0.5 font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {formatarCoeficiente(perfil.coefNormalizado)}
              </div>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-auto lg:shrink-0">
          <Rosca
            valor={horasAprovadasGlobal}
            max={horasTotalPPC}
            tamanho={116}
            espessura={11}
            rotuloCentro="do curso"
            legenda={
              <div>
                <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Progresso Geral do Curso
                </span>
                <div className="mt-1 font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {horasAprovadasGlobal}
                  <span className="font-sans text-xs font-semibold text-zinc-400"> / {horasTotalPPC}h</span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Faltam {Math.max(0, horasTotalPPC - horasAprovadasGlobal)}h para a integralização
                </p>
              </div>
            }
          />
        </div>
      </div>

      <section
        aria-labelledby="titulo-categorias"
        className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-5 pt-4 pb-2">
          <h2 id="titulo-categorias" className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Progresso por categoria
          </h2>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {linhasDeRegistro.length > 0 ? "As linhas de matérias abrem a lista" : "Cada linha abre a lista de matérias"}
          </span>
        </div>
        <ul className="divide-y divide-zinc-100 border-t border-zinc-100 dark:divide-zinc-800 dark:border-zinc-800">
        {obr && (
          <LinhaProgresso
            titulo={descricaoDoCurso(matriz).matriz === 981 ? "Obrigatórias (1º estrato)" : "Obrigatórias"}
            cumprido={obr.aprovada}
            exigido={obr.total}
            concluidas={concluidasMapa.obrigatorias}
            categoria="obrigatorias"
            onAbrirCatalogo={onAbrirCatalogo}
            rodape={
              perfil.obrigatoriasFaltantes.length ? (
                <span>
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {perfil.obrigatoriasFaltantes.length === 1
                      ? "1 pendente:"
                      : `${perfil.obrigatoriasFaltantes.length} pendentes:`}
                  </span>{" "}
                  {renderizarTextoComCodigos(
                    perfil.obrigatoriasFaltantes
                      .slice(0, 3)
                      .map((f) => f.codigo)
                      .join(", "),
                    matriz
                  )}
                  {perfil.obrigatoriasFaltantes.length > 3 && (
                    <span>
                      … e mais {perfil.obrigatoriasFaltantes.length - 3}
                    </span>
                  )}
                </span>
              ) : (
                "Todas as obrigatórias foram concluídas"
              )
            }
          />
        )}
        {painel.segundoEstrato && (
          <LinhaProgresso
            titulo="2º Estrato"
            cumprido={painel.segundoEstrato.cumprido}
            exigido={painel.segundoEstrato.exigido}
            concluidas={concluidasMapa.segundoEstrato}
            categoria="segundoEstrato"
            onAbrirCatalogo={onAbrirCatalogo}
          />
        )}
        {painel.humanidades && (
          <LinhaProgresso
            titulo="Ciclo de Humanidades"
            cumprido={painel.humanidades.cumprido}
            exigido={painel.humanidades.exigido}
            concluidas={concluidasMapa.humanidades}
            categoria="humanidades"
            onAbrirCatalogo={onAbrirCatalogo}
          />
        )}
        {painel.opcoes && (
          <LinhaProgresso
            titulo={cursoDesc.rotuloOpcoes ?? "Opções do Curso"}
            cumprido={painel.opcoes.cumprido}
            exigido={painel.opcoes.exigido}
            concluidas={concluidasMapa.opcoes}
            categoria="todas"
            onAbrirCatalogo={onAbrirCatalogo}
            rodape={
              painel.opcoes.gruposCumpridos === painel.opcoes.grupos.length
                ? "Todos os grupos de escolha foram cumpridos"
                : (() => {
                    const abertos = painel.opcoes!.grupos.filter((g) => g.cumprido < g.exigido);
                    return (
                      <span>
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">
                          {painel.opcoes!.gruposCumpridos} de {painel.opcoes!.grupos.length} grupos cumpridos.
                        </span>{" "}
                        <span>
                          Em aberto {abertos.slice(0, 2).map((g) => nomeLegivel(g.nome)).join(", ")}
                          {abertos.length > 2 && ` … e mais ${abertos.length - 2}`}
                        </span>
                      </span>
                    );
                  })()
            }
          />
        )}
        {painel.eletivas && (
          <LinhaProgresso
            titulo="Eletivas"
            cumprido={painel.eletivas.cumprido}
            exigido={painel.eletivas.exigido}
            concluidas={concluidasMapa.eletivas}
            categoria="eletivas"
            onAbrirCatalogo={onAbrirCatalogo}
          />
        )}
        {painel.extensao && (
          <LinhaProgresso
            titulo="Extensão Universitária"
            cumprido={painel.extensao.cumprido}
            exigido={painel.extensao.exigido}
            concluidas={concluidasMapa.extensao}
            categoria="extensao"
            onAbrirCatalogo={onAbrirCatalogo}
            guia={linkDoGuia("extensao")}
            rodape={
              extDeclaradas > 0 || extEmCurso > 0 ? (
                <span className="flex flex-wrap items-center gap-1.5">
                  <span>
                    {enumerar([
                      `${extRegistradas}h registradas no histórico`,
                      ...(extEmCurso > 0 ? [`${extEmCurso}h de matéria em curso`] : []),
                      ...(extDeclaradas > 0 ? [`${extDeclaradas}h declaradas por você`] : []),
                    ])}
                  </span>
                  {extDeclaradas > 0 && <SeloAguardandoRegistro />}
                </span>
              ) : (
                "Atividades extensionistas registradas no histórico"
              )
            }
          />
        )}
        <LinhaProgresso
          titulo="Estágio Curricular"
          guia={linkDoGuia("estagio")}
          cumprido={qtdEstagio}
          exigido={estagios.length}
          categoria="todas"
          onAbrirCatalogo={onAbrirCatalogo}
          rodape={
            estagiosDeclarados.length > 0 || estagiosEmCurso.length > 0 ? (
              <span className="flex flex-wrap items-center gap-1.5">
                {estagiosEmCurso.length > 0 && (
                  <span>
                    {`${estagiosEmCurso.map((e) => e.rotulo).join(" e ")} em curso, ${
                      estagiosEmCurso.length === 1 ? "contado como feito" : "contados como feitos"
                    }`}
                  </span>
                )}
                {estagiosDeclarados.length > 0 && (
                  <>
                    <span>{estagiosDeclarados.map((e) => e.rotulo).join(" e ")}</span>
                    <SeloAguardandoRegistro />
                  </>
                )}
              </span>
            ) : (
              estagios.map((e) => `${e.rotulo} (${e.ch}h)`).join(" e ") + ", obrigatórios para concluir o curso"
            )
          }
          valor={
            <>
              {qtdEstagio}
              <span className="font-normal text-zinc-400"> de {estagios.length}</span>
            </>
          }
          situacao={`${estagios.length - qtdEstagio} a fazer`}
          barra={
            <span className="flex gap-1.5">
              {estagios.map((e) => (
                <span
                  key={e.codigo}
                  title={`${e.rotulo} (${e.ch}h)${
                    e.declarado ? ", concluído, aguardando registro" : e.feito ? ", feito" : ""
                  }`}
                  className={`h-2 flex-1 rounded-full ${
                    e.declarado
                      ? "bg-zinc-400 dark:bg-zinc-500"
                      : e.feito
                        ? "bg-utfpr-500"
                        : "bg-zinc-200/80 dark:bg-zinc-800/80"
                  }`}
                />
              ))}
            </span>
          }
        />
        {linhasDeRegistro.map((tipo) => (
          <LinhaRegistro
            key={tipo}
            tipo={tipo}
            perfil={props.perfilDoGuia ?? perfil}
            matriz={matriz}
            onAbrirGuia={props.onAbrirGuia}
          />
        ))}
        </ul>
      </section>

      {/* BLOCO ÚNICO DE TRILHAS NO MENU PRINCIPAL (ITEM 4). A 978 distribui
          suas optativas em cinco grupos obrigatórios, sem agregador nem piso de
          trilhas validáveis; nesse curso o card correto é o de Opções acima. */}
      {exibeBlocoTrilhas && <section>
        <Card
          classe="p-6 transition-colors hover:border-utfpr-500/40 hover:shadow-md cursor-pointer group bg-white dark:bg-zinc-900 "
        >
          <div
            onClick={() => {
              if (onAbrirCatalogo) onAbrirCatalogo("trilhas");
            }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {cursoDesc.rotuloBlocoTrilhas}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Exigência do curso: validação integral de <strong>{trilhasExigidas} {trilhasExigidas === 1 ? "trilha" : "trilhas distintas"}</strong>, com mínimo de {totalExigido3Estrato}h no total.
                  {cursoDesc.naoValidaveis.length > 0 &&
                    " As optativas isoladas também somam para o total, mas não validam uma trilha."}
                </p>
              </div>
              <Badge
                tom={painel.trilhasValidadas >= trilhasExigidas ? "ok" : "acento"}
                classe="px-3 py-1 text-xs font-bold shrink-0"
              >
                {painel.trilhasValidadas} de {trilhasExigidas} {trilhasExigidas === 1 ? "trilha validada" : "trilhas validadas"}
              </Badge>
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
              <div>
                <div className="mb-1 flex items-baseline justify-between">
                  <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                    {cursoDesc.matriz === 981 ? "Total cursado no estrato:" : "Total cursado no bloco optativo:"}
                  </span>
                  <span className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                    {somaCumpridoTrilhas} <span className="font-sans text-xs font-normal text-zinc-400">/ {totalExigido3Estrato}h</span>
                  </span>
                </div>
                <Barra valor={somaCumpridoTrilhas} max={totalExigido3Estrato} />
                {cursoDesc.matriz === 844 &&
                  painel.blocoOptativo?.validado !== undefined && (
                    <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {painel.blocoOptativo.validado}h já validadas no histórico.
                      As demais horas aprovadas passam a integralizar o bloco conforme
                      a validação das duas trilhas obrigatórias.
                    </p>
                  )}
              </div>

              <div>
                <div className="mb-1 flex items-baseline justify-between">
                  <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">Trilhas Concluídas:</span>
                  <span className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                    {painel.trilhasValidadas} <span className="font-sans text-xs font-normal text-zinc-400">/ {trilhasExigidas}</span>
                  </span>
                </div>
                <Barra valor={painel.trilhasValidadas} max={trilhasExigidas} destaque={painel.trilhasValidadas > 0} />
                {painel.trilhas.filter(t => t.validado).length > 0 && (
                  <div className="mt-2 space-y-1">
                    {painel.trilhas.filter(t => t.validado).map(t => (
                      <div key={t.conjunto} className="flex items-center justify-between text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 rounded px-1.5 py-0.5">
                        <span className="truncate pr-2" title={nomeLegivel(t.nome)}><IconCheck className="mr-1 inline h-3.5 w-3.5 align-[-0.15em]" />{nomeLegivel(t.nome)}</span>
                        <span className="shrink-0 font-mono">({t.cumprido}/{t.exigido}h)</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between rounded-xl bg-zinc-50 p-3 border border-zinc-200/60 dark:bg-zinc-800/50 dark:border-zinc-700/60">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Horas Excedentes / Saldo Extra:
                </span>
                <div className="font-display text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {horasExcedentesTrilhas > 0 ? (
                    <>+{horasExcedentesTrilhas}h <span className="font-sans text-xs font-normal text-zinc-400">acima do mínimo</span></>
                  ) : (
                    <span className="font-sans text-sm font-medium text-zinc-500 dark:text-zinc-400">Nenhuma ainda</span>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-end border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onAbrirCatalogo) onAbrirCatalogo("trilhas");
                }}
                className="inline-flex min-h-11 cursor-pointer items-center px-1 text-sm font-medium text-zinc-700 underline decoration-utfpr-500 decoration-2 underline-offset-4 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
              >
                Ver matérias das trilhas
              </button>
            </div>
          </div>
        </Card>
      </section>}

      {perfil.dependencias.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Disciplinas em Dependência
          </h2>
          <div className="flex flex-wrap gap-2">
            {/* Cada matéria abre a ficha (TASK-65). No celular o alvo chega a 44px. */}
            {perfil.dependencias.map((d) => (
              <button
                key={d.codigo}
                type="button"
                onClick={() => abrirFicha(d.codigo, "situacao")}
                aria-label={`Ver ficha de ${d.codigo} ${nomeLegivel(d.nome)}`}
                title={`${d.codigo} · ${nomeLegivel(d.nome)}`}
                className="group inline-flex cursor-pointer items-center rounded-md text-left max-sm:min-h-11"
              >
                <Badge tom="alerta" icon={<IconWarning className="h-3.5 w-3.5" />}>
                  <span className="font-mono font-bold">{d.codigo}</span>{" "}
                  <span className="underline-offset-2 group-hover:underline">{nomeLegivel(d.nome)}</span>
                </Badge>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
