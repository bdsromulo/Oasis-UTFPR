import { LeituraCancelada } from "../../domain/historico/semTexto";
import { useState } from "react";
import type { PerfilAluno } from "../../domain/tipos";
import type { SavefileOasis } from "../../domain/savefile";
import { Botao, Badge } from "../componentes";
import { OpcaoMedicao } from "./AvisoMedicao";
import { formatarCoeficiente } from "../../domain/coeficientes";
import {
  IconFileText,
  IconDownload,
  IconHourglass,
  IconMonitor,
  IconMoon,
  IconSun,
  IconTrash,
  IconUpload,
  IconUser,
  IconWarning,
  IconX,
} from "../icons";

export interface Preferencias {
  tema: "sistema" | "claro" | "escuro";
  layout: "oasis" | "gnh";
  modoPlanejamento?: "previa" | "corrido";
  filtrarConflitos?: boolean;
  campus?: string;
  curso?: string;
  matriz?: string;
  semestreAtivo?: string;
  /** Modo privado: guarda o histórico só na sessão (some ao fechar a aba) */
  privado?: boolean;
}

export function TelaConfiguracoes(props: {
  aberto: boolean;
  onFechar: () => void;
  preferencias: Preferencias;
  onSalvarPreferencias: (p: Preferencias) => void;
  perfil: PerfilAluno | null;
  onAtualizarPDF: (file: File) => void;
  onAnalisarPDF?: (file: File) => Promise<PerfilAluno>;
  onConfirmarPDF?: (perfil: PerfilAluno) => void;
  onExportarSavefile: () => void;
  onAnalisarSavefile: (arquivo: File) => Promise<SavefileOasis>;
  onConfirmarSavefile: (savefile: SavefileOasis) => void;
  onTrocarUsuario: () => void;
  onLimparDados: () => void;
  carregandoPDF: boolean;
  /** Nome do curso da Tier 3. Com ele somem o layout, o histórico e o modo privado (TASK-96). */
  cursoSoOferta?: string;
}) {
  const [confirmandoLimpeza, setConfirmandoLimpeza] = useState(false);
  const [perfilPreview, setPerfilPreview] = useState<PerfilAluno | null>(null);
  const [erroPreview, setErroPreview] = useState<string | null>(null);
  const [processandoPreview, setProcessandoPreview] = useState(false);
  const [savefilePreview, setSavefilePreview] = useState<SavefileOasis | null>(null);
  const [erroSavefile, setErroSavefile] = useState<string | null>(null);
  const [processandoSavefile, setProcessandoSavefile] = useState(false);

  if (!props.aberto) return null;

  const { preferencias, onSalvarPreferencias, cursoSoOferta } = props;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-configuracoes"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onFechar();
      }}
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between border-b border-zinc-200/80 pb-5 dark:border-zinc-800">
          <div>
            <h2 id="titulo-configuracoes" className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Configurações da Plataforma
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {cursoSoOferta
                ? "Aparência, curso e dados guardados neste navegador."
                : "Personalize a aparência, gerencie seu histórico escolar e controle seus dados locais."}
            </p>
          </div>
          <button
            onClick={props.onFechar}
            aria-label="Fechar configurações"
            className="rounded-xl p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
          >
            <IconX className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-8 py-6">
          {/* Seção 1: Tema e Aparência */}
          <div className="space-y-3">
            <label className="block font-display text-sm font-bold text-zinc-800 dark:text-zinc-200">
              Aparência do Sistema (Modo de Cor)
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: "sistema" as const, rotulo: "Sistema", icon: IconMonitor },
                { id: "claro" as const, rotulo: "Claro", icon: IconSun },
                { id: "escuro" as const, rotulo: "Escuro", icon: IconMoon },
              ].map((op) => {
                const ativo = preferencias.tema === op.id;
                const Icone = op.icon;
                return (
                  <button
                    key={op.id}
                    onClick={() => onSalvarPreferencias({ ...preferencias, tema: op.id })}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-xs font-semibold transition-colors ${
                      ativo
                        ? "border-utfpr-500 bg-utfpr-500/15 text-zinc-900 dark:text-white font-bold"
                        : "border-zinc-200/80 bg-zinc-50/60 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <Icone className={`w-5 h-5 ${ativo ? "text-utfpr-600 dark:text-utfpr-400" : ""}`} />
                    <span>{op.rotulo}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seção 2: Preferências de Layout (Exclusivo para Matérias Abertas) */}
          {!cursoSoOferta && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block font-display text-sm font-bold text-zinc-800 dark:text-zinc-200">
                  Visualização de Matérias Abertas (Layout)
                </label>
                <Badge tom="acento">Exclusivo: Matérias Abertas</Badge>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 -mt-1 leading-relaxed">
                Escolha como deseja visualizar a lista de ofertas na aba <strong>Matérias Abertas</strong> no Planejamento de Matrícula:
              </p>
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                {[
                  {
                    id: "oasis" as const,
                    rotulo: "Layout Oásis (Recomendado)",
                    desc: "Cards visuais interativos com tags coloridas, status de pré-requisitos, horários organizados e progresso da trilha.",
                  },
                  {
                    id: "gnh" as const,
                    rotulo: "Layout GNH (Grade na Hora)",
                    desc: "Tabela compacta e densa em formato de lista bruta, inspirada no visual clássico para consulta rápida.",
                  },
                ].map((op) => {
                  const ativo = preferencias.layout === op.id;
                  return (
                    <button
                      key={op.id}
                      onClick={() => onSalvarPreferencias({ ...preferencias, layout: op.id })}
                      className={`flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors ${
                        ativo
                          ? "border-utfpr-500 bg-utfpr-500/15 dark:bg-utfpr-500/10"
                          : "border-zinc-200/80 bg-zinc-50/60 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800/40 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          {op.rotulo}
                        </span>
                        {ativo && <Badge tom="acento">Ativo</Badge>}
                      </div>
                      <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {op.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Seção 2.1: Filtro de Conflitos em Tempo Real */}
          <div className="flex items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-800/30">
            <div>
              <span className="block font-display text-sm leading-snug font-bold text-zinc-900 dark:text-zinc-100">
                Filtrar horários que não encaixam na grade
              </span>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Oculta automaticamente turmas e disciplinas que entram em conflito com as matérias que você já selecionou.
              </p>
            </div>
            <button
              type="button"
              aria-label="Filtrar horários que não encaixam na grade"
              aria-pressed={!!preferencias.filtrarConflitos}
              onClick={() =>
                onSalvarPreferencias({
                  ...preferencias,
                  filtrarConflitos: !preferencias.filtrarConflitos,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                preferencias.filtrarConflitos ? "bg-utfpr-500" : "bg-zinc-300 dark:bg-zinc-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  preferencias.filtrarConflitos ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Seção 3: Gerenciar Histórico e Usuário */}
          {cursoSoOferta ? (
            <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div>
                <span className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">Curso</span>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Você está em {cursoSoOferta}. Ao trocar, as grades montadas saem deste navegador. Baixe o
                  savefile antes se quiser guardá-las.
                </p>
              </div>
              <Botao variante="sutil" onClick={() => { props.onTrocarUsuario(); props.onFechar(); }}>
                <IconUser className="h-4 w-4 shrink-0" />
                <span>Trocar de curso</span>
              </Botao>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Sessão e Histórico Escolar
                  </span>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {props.perfil
                      ? `Sessão ativa para ${props.perfil.nome.split(" ")[0]} (${props.perfil.periodo}º período)`
                      : "Você está navegando em Modo Livre sem histórico escolar submetido."}
                  </p>
                </div>
                {props.perfil ? <Badge tom="ok">PDF Ativo</Badge> : <Badge tom="neutro">Modo Livre</Badge>}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-utfpr-500 px-3.5 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-utfpr-400">
                  <IconUpload className="w-4 h-4" />
                  <span>{processandoPreview || props.carregandoPDF ? "Analisando PDF..." : "Carregar histórico atualizado (PDF)"}</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={async (e) => {
                      if (e.target.files?.[0]) {
                        const file = e.target.files[0];
                        // Sem isto, escolher o mesmo arquivo de novo não dispara nada.
                        e.currentTarget.value = "";
                        if (props.onAnalisarPDF && props.onConfirmarPDF) {
                          setErroPreview(null);
                          setProcessandoPreview(true);
                          try {
                            const p = await props.onAnalisarPDF(file);
                            setPerfilPreview(p);
                          } catch (err) {
                            // Fechar a leitura do PDF sem texto é desistência, não erro.
                            if (err instanceof LeituraCancelada) return;
                            setErroPreview(err instanceof Error ? err.message : String(err));
                          } finally {
                            setProcessandoPreview(false);
                          }
                        } else {
                          props.onAtualizarPDF(file);
                          props.onFechar();
                        }
                      }
                    }}
                  />
                </label>

                <Botao variante="sutil" onClick={() => { props.onTrocarUsuario(); props.onFechar(); }}>
                  <IconUser className="w-4 h-4 shrink-0" />
                  <span>Trocar usuário / Encerrar sessão</span>
                </Botao>
              </div>

              {/* Modo privado: histórico só na sessão do navegador */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200/70 bg-white/50 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
                <div>
                  <span className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    Não salvar histórico neste dispositivo (modo privado)
                  </span>
                  <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Ideal em computador compartilhado: seu histórico fica apenas na sessão atual e é
                    apagado ao fechar a aba ou o navegador, em vez de persistir no dispositivo.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Modo privado"
                  aria-pressed={!!preferencias.privado}
                  onClick={() =>
                    onSalvarPreferencias({ ...preferencias, privado: !preferencias.privado })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    preferencias.privado ? "bg-utfpr-500" : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      preferencias.privado ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {processandoPreview && (
                <div className="mt-3 rounded-xl bg-zinc-100 p-3 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {<IconHourglass className="inline h-4 w-4 shrink-0 align-[-0.2em]" />} Lendo e extraindo dados do seu novo Histórico Escolar...
                </div>
              )}

              {erroPreview && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400">
                  {<IconWarning className="inline h-4 w-4 shrink-0 align-[-0.2em]" />} Erro ao ler PDF: {erroPreview}
                </div>
              )}

              {perfilPreview && (
                <div className="mt-4 rounded-xl border-2 border-utfpr-500 bg-utfpr-500/10 p-4 space-y-3 dark:bg-utfpr-500/5 animate-in fade-in duration-200">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge tom="acento">{<IconFileText className="inline h-4 w-4 shrink-0 align-[-0.2em]" />} Confira antes de salvar</Badge>
                      <h4 className="font-display font-bold text-base text-zinc-900 dark:text-zinc-100 mt-2">
                        {perfilPreview.nome} · {perfilPreview.curso}
                      </h4>
                      <div className="text-xs text-zinc-700 dark:text-zinc-300 mt-1.5 space-y-1">
                        <p><strong>Período Letivo mais Recente:</strong> {perfilPreview.periodoDocumento || `${perfilPreview.periodo}º Período`}</p>
                        {perfilPreview.dataEmissao && (
                          <p><strong>Data de Emissão do Documento:</strong> {perfilPreview.dataEmissao}</p>
                        )}
                        <p><strong>Disciplinas Aprovadas Detectadas:</strong> {perfilPreview.aprovadas.size} matérias | <strong>CR Absoluto:</strong> {formatarCoeficiente(perfilPreview.coefAbsoluto)}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setPerfilPreview(null)}
                      aria-label="Descartar o histórico lido"
                      className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                      title="Descartar preview"
                    >
                      <IconX className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-utfpr-500/20">
                    <Botao variante="sutil" onClick={() => setPerfilPreview(null)}>
                      Cancelar
                    </Botao>
                    <Botao
                      variante="primario"
                      onClick={() => {
                        if (props.onConfirmarPDF && perfilPreview) {
                          props.onConfirmarPDF(perfilPreview);
                          setPerfilPreview(null);
                          props.onFechar();
                        }
                      }}
                    >
                      <IconUpload className="w-4 h-4 mr-1.5 inline" />
                      Clique em Concluir e Fechar para firmar suas alterações
                    </Botao>
                  </div>
                </div>
              )}
            </div>
          )}

          <OpcaoMedicao />

          {/* Savefile: o PDF nunca é copiado; só o perfil já lido e o planejamento. */}
          <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div>
              <span className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Backup e transferência de dados
              </span>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                {cursoSoOferta
                  ? "Baixe um savefile para levar o curso e as grades montadas para outro navegador."
                  : "Baixe um savefile para levar o perfil já lido do histórico e todas as grades montadas para outro navegador. O PDF original não é incluído."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Botao variante="sutil" onClick={props.onExportarSavefile}>
                <IconDownload className="h-4 w-4 shrink-0" />
                Baixar savefile
              </Botao>
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-utfpr-500 px-3.5 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-utfpr-400">
                <IconUpload className="h-4 w-4" />
                <span>{processandoSavefile ? "Verificando arquivo..." : "Importar savefile"}</span>
                <input
                  type="file"
                  accept="application/json,.json,.oasis"
                  className="hidden"
                  onChange={async (e) => {
                    const arquivo = e.target.files?.[0];
                    e.currentTarget.value = "";
                    if (!arquivo) return;
                    setErroSavefile(null);
                    setProcessandoSavefile(true);
                    try {
                      setSavefilePreview(await props.onAnalisarSavefile(arquivo));
                    } catch (erro) {
                      setErroSavefile(erro instanceof Error ? erro.message : "Não foi possível ler o savefile.");
                    } finally {
                      setProcessandoSavefile(false);
                    }
                  }}
                />
              </label>
            </div>
            {erroSavefile && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400">
                <IconWarning className="mr-1 inline h-4 w-4 align-[-0.2em]" /> {erroSavefile}
              </div>
            )}
            {savefilePreview && (
              <div className="rounded-xl border-2 border-utfpr-500 bg-utfpr-500/10 p-3 text-xs text-zinc-700 dark:text-zinc-200">
                <p className="font-display font-bold text-zinc-900 dark:text-white">Confirmar importação</p>
                <p className="mt-1 leading-relaxed">
                  {savefilePreview.dados.perfil
                    ? `Perfil de ${savefilePreview.dados.perfil.nome} e `
                    : "Sem perfil de histórico e "}
                  {Object.values(savefilePreview.dados.cestasPorSemestre).reduce(
                    (total, cestas) => total + Object.keys(cestas).length,
                    0,
                  )} grade(s) serão carregados. Isso substitui os dados locais de perfil e planejamento.
                </p>
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <Botao variante="sutil" onClick={() => setSavefilePreview(null)}>Cancelar</Botao>
                  <Botao
                    variante="primario"
                    onClick={() => {
                      props.onConfirmarSavefile(savefilePreview);
                      setSavefilePreview(null);
                    }}
                  >
                    Importar e substituir dados
                  </Botao>
                </div>
              </div>
            )}
          </div>

          {/* Seção 4: Zona de Perigo - Limpeza de Dados */}
          <div className="space-y-3 rounded-xl border border-red-200/80 bg-red-50/50 p-4 dark:border-red-900/40 dark:bg-red-950/30">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-display text-sm font-bold text-red-800 dark:text-red-300">
                  Limpar Dados Locais
                </span>
                <p className="text-xs text-red-600/90 dark:text-red-400/90 mt-0.5">
                  {cursoSoOferta
                    ? "Esta ação apaga as grades e as preferências guardadas neste navegador."
                    : "Esta ação apaga todo o histórico salvo, grade horária e preferências armazenadas no seu navegador (`localStorage`). A plataforma voltará ao estado original."}
                </p>
              </div>
              {!confirmandoLimpeza ? (
                <Botao variante="perigo" onClick={() => setConfirmandoLimpeza(true)}>
                  <IconTrash className="w-4 h-4 shrink-0" />
                  <span>Limpar Dados</span>
                </Botao>
              ) : (
                <div className="flex items-center gap-2">
                  <Botao
                    variante="perigo"
                    onClick={() => {
                      props.onLimparDados();
                      props.onFechar();
                    }}
                  >
                    <span>Sim, apagar tudo</span>
                  </Botao>
                  <Botao variante="sutil" onClick={() => setConfirmandoLimpeza(false)}>
                    Cancelar
                  </Botao>
                </div>
              )}
            </div>
            {confirmandoLimpeza && (
              <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-300 pt-1">
                <IconWarning className="w-4 h-4 shrink-0" />
                <span>Tem certeza? Esta ação não pode ser desfeita.</span>
              </div>
            )}
          </div>
        </div>

        {/* Rodapé do Modal */}
        <div className="flex justify-end border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
          <Botao variante="primario" onClick={props.onFechar}>
            Concluído e Fechar
          </Botao>
        </div>
      </div>
    </div>
  );
}
