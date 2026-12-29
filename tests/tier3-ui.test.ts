// Tier 3 (TASK-96): só planejamento, sem nada que dependa de matriz ou de histórico.
import { existsSync, readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { carregarOfertasDoCurso, dadosDoCurso, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { montarContextoReporte, resumoDaMateria } from "../src/domain/feedback/contexto";
import { ehExtra, preverOferta } from "../src/domain/motor/previsaoOferta";
import { SidebarNavegacao } from "../src/ui/SidebarNavegacao";
import { ProvedorFicha } from "../src/ui/feedback/abrirFicha";
import { telaDoReporte } from "../src/ui/feedback/abrirReporte";
import { linkDoPedido, TelaCompletar } from "../src/ui/telas/TelaCompletar";
import { TelaConfiguracoes } from "../src/ui/telas/Configuracoes";
import { TelaGrade } from "../src/ui/telas/Grade";
import { ofertaCorrespondeBusca, TelaTurmasDoCurso } from "../src/ui/telas/TurmasDoCurso";
import { ProvedorToasts } from "../src/ui/toasts/contexto";

const nada = () => undefined;
const html = (el: ReactElement) => 
  renderToStaticMarkup(
    createElement(ProvedorToasts, null, createElement(ProvedorFicha, { abrir: nada, children: el })),
  );
const curso = dadosDoCurso("curitiba-39");
await carregarOfertasDoCurso(curso);
const base = ofertaDoSemestre(curso, "2027-1");
const { oferta, previsoes } = preverOferta(base, curso.ofertas);

function lista(props: Partial<Parameters<typeof TelaTurmasDoCurso>[0]> = {}) {
  return html(
    createElement(TelaTurmasDoCurso, {
      oferta,
      previsoes,
      ofertas: curso.ofertas,
      selecao: [],
      setSelecao: nada,
      onPreview: nada,
      onAbrirMobilePreview: nada,
      filtrarConflitos: false,
      onMudarFiltrarConflitos: nada,
      ...props,
    }),
  );
}

describe("matérias abertas da Tier 3", () => {
  it("mostra as matérias do semestre espelhado, com a etiqueta de previsão", () => {
    const tela = lista();
    const visiveis = base.disciplinas.filter((d) => d.turmas.length > 0);
    expect(tela).toContain(`${visiveis.length} matérias`);
    expect(tela).toContain("Muito provável");
  });

  it("cada etiqueta de previsão traz a explicação, fora do botão que abre o cartão", () => {
    const tela = lista();
    expect(tela).toContain("Muito provável porque abriu em 2026.1 e em 2026.2.");
    // Botão dentro de botão é HTML inválido e tira a etiqueta do teclado.
    expect(tela).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<button/s);
  });

  it("deixa as matérias de outros semestres fora até o filtro ser ligado", () => {
    const extra = oferta.disciplinas.find((d) => ehExtra(previsoes.get(d.codigo)))!;
    expect(extra).toBeDefined();
    expect(lista()).not.toContain(`>${extra.codigo}<`);
    // a que já está na grade aparece, para dar para remover
    const selecao = [{ codDisciplina: extra.codigo, codTurma: extra.turmas[0].codigo }];
    expect(lista({ selecao })).toContain(`>${extra.codigo}<`);
  });

  it("não fala de pré-requisito, matéria cursada nem Sugestão de Grade", () => {
    expect(lista()).not.toMatch(/pré-requisito|já cursada|Sugestão de Grade|Categoria/i);
  });

  it("num semestre com oferta própria não há etiqueta de previsão", () => {
    const real = ofertaDoSemestre(curso, "2026-2");
    expect(lista({ oferta: real, previsoes: new Map() })).not.toMatch(/rovável|Possível/);
  });

  it("busca por nome, código e professor", () => {
    const d = base.disciplinas.find((x) => x.turmas.some((t) => t.professores_raw))!;
    const professor = d.turmas.find((t) => t.professores_raw)!.professores_raw.split(" ")[0];
    expect(ofertaCorrespondeBusca(d, d.codigo.toLowerCase())).toBe(true);
    expect(ofertaCorrespondeBusca(d, professor.toLowerCase())).toBe(true);
    expect(ofertaCorrespondeBusca(d, "zzzz")).toBe(false);
  });
});

describe("grade e navegação da Tier 3", () => {
  const grade = (selecao: { codDisciplina: string; codTurma: string }[], soOferta: boolean) =>
    html(createElement(TelaGrade, { oferta, selecao, setSelecao: nada, soOferta }));

  it("a grade não oferece Sugestão de Grade, vazia ou montada", () => {
    const d = base.disciplinas.find((x) => x.turmas.length > 0)!;
    const selecao = [{ codDisciplina: d.codigo, codTurma: d.turmas[0].codigo }];
    for (const s of [[], selecao]) {
      expect(grade(s, true)).not.toMatch(/Sugestão de Grade|grade ideal|Eletiva|Impacto/);
      expect(grade(s, false)).toContain("Sugestão de Grade");
    }
    expect(grade(selecao, true)).toContain("Copiar relatório para a matrícula");
  });

  it("a navegação tem dois itens e nenhum bloqueado", () => {
    const nav = renderToStaticMarkup(
      createElement(SidebarNavegacao, {
        abaAtiva: "planejamento", onSelecionarAba: nada, temPerfil: false, qtdTurmasSelecao: 0, soOferta: true,
      }),
    );
    expect(nav).toContain("Deixe seu Oásis mais completo");
    expect(nav).not.toMatch(/Match|Simulador|Minha Situação|disabled/);
  });

  it("as Configurações não falam de histórico nem de layout", () => {
    const tela = renderToStaticMarkup(
      createElement(TelaConfiguracoes, {
        aberto: true, onFechar: nada, preferencias: { tema: "claro", layout: "oasis" }, onSalvarPreferencias: nada,
        perfil: null, onAtualizarPDF: nada, onExportarSavefile: nada,
        onAnalisarSavefile: async () => { throw new Error("não usado"); },
        onConfirmarSavefile: nada, onTrocarUsuario: nada, onLimparDados: nada, carregandoPDF: false,
        cursoSoOferta: curso.rotulo,
      }),
    );
    expect(tela).toContain("Trocar de curso");
    expect(tela).not.toMatch(/histórico|Layout|modo privado/i);
  });
});

describe("ficha, reporte e página de completar", () => {
  it("a ficha acha a matéria que só abriu em outro semestre", () => {
    const extra = oferta.disciplinas.find((d) => ehExtra(previsoes.get(d.codigo)))!;
    expect(resumoDaMateria(curso, extra.codigo, "2027-1")).toMatchObject({ nome: extra.nome, naMatriz: false });
  });

  it("o reporte sai sem número de matriz", () => {
    const c = montarContextoReporte({ origem: "outra", curso, semestre: "2027-1", versao: "x", agora: new Date(0) });
    expect(c).toMatchObject({ cursoId: "curitiba-39", matriz: null });
    const tela = telaDoReporte({
      guia: null,
      dentroDaPlataforma: true, comoUsar: false, sobre: false, gestaoInformacao: false,
      aba: "completar", secaoSituacao: "painel", secaoPlanejamento: "cursar", semestre: "2027.1",
    });
    expect(tela.selecao.Tela).toBe("Deixe seu Oásis mais completo");
  });

  it("o pedido leva curso, câmpus e código, e a página pede a matriz e o histórico", () => {
    const link = decodeURIComponent(linkDoPedido("Tecnologia em Radiologia", "Curitiba", "39"));
    expect(link).toMatch(/^mailto:oasisutfpr@gmail\.com\?/);
    for (const parte of ["Tecnologia em Radiologia", "Curitiba", "39"]) expect(link).toContain(parte);
    const tela = html(createElement(TelaCompletar, { cursoId: "curitiba-39" }));
    expect(tela).toContain("Simulador de Formatura");
    expect(tela).toContain("Matrizes Curriculares");
    // Cada print citado existe e tem descrição para quem não o vê.
    const prints = [...tela.matchAll(/<img src="[^"]*ajuda\/([^"]+)" alt="([^"]*)"/g)];
    expect(prints).toHaveLength(4);
    for (const [, arquivo, alt] of prints) {
      expect(existsSync(`public/ajuda/${arquivo}`), arquivo).toBe(true);
      expect(alt.length).toBeGreaterThan(20);
    }
    expect(tela).toContain("Escolher a matriz");
    expect(tela).toContain("Escolher o histórico");
    expect(tela).toContain("A matriz, o histórico e o seu e-mail são obrigatórios.");
    expect(tela).not.toMatch(/Opcional/i);
    expect(tela).toContain("O PDF original não é enviado");
    // Só o botão de enviar leva o amarelo.
    expect(tela.match(/bg-utfpr-500/g)).toHaveLength(1);
  });

  it("a vitrine mostra o Oásis completo com imagens do site, claras e escuras", () => {
    const tela = html(createElement(TelaCompletar, { cursoId: "curitiba-39" }));
    const vitrine = tela.slice(tela.indexOf('aria-label="O que o Oásis completo tem"'), tela.indexOf('aria-label="O que a gente precisa"'));
    // Ordem pedida pelo dono em 22/12/2026, do recurso que mais atrai para o que menos atrai.
    expect([...vitrine.matchAll(/<h4[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual([
      "Minha Situação", "Sugestão de Grade", "Simulador de Formatura", "Sua matriz interativa", "Compartilhe com seus amigos",
    ]);
    expect(vitrine).toContain("Saiba quando você se forma.");
    expect(vitrine).toContain("dados fictícios");
    const imagens = [...vitrine.matchAll(/<img src="[^"]*vitrine\/([^"]+)" alt="([^"]*)"/g)];
    expect(imagens).toHaveLength(10);
    for (const [, arquivo, alt] of imagens) {
      expect(existsSync(`public/vitrine/${arquivo}`), arquivo).toBe(true);
      expect(alt.length).toBeGreaterThan(20);
    }
    expect(imagens.filter(([, a]) => a.endsWith("-escuro.webp"))).toHaveLength(5);
    // Dá para passar pelo teclado e pelos botões.
    expect(vitrine).toMatch(/tabindex="0"/i);
    expect(vitrine).toContain('aria-label="Ver o recurso anterior"');
    expect(vitrine).toContain('aria-label="Ver o próximo recurso"');
  });

  it("promete não usar e apagar o dado sensível nos três lugares em que fala dele", () => {
    for (const arquivo of ["src/ui/telas/TelaCompletar.tsx", "src/ui/feedback/RevisaoDoHistorico.tsx", "public/privacidade/index.html"]) {
      const texto = readFileSync(arquivo, "utf8").replace(/\s+/g, " ");
      expect(texto, arquivo).toContain("a não usar nem trabalhar com ele de forma alguma e a apagar assim que percebermos.");
    }
  });
});
