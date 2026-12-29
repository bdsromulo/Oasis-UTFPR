import { describe, expect, it } from "vitest";
import geralReal from "../data/guias/geral.json";
import siReal from "../data/guias/sistemas-de-informacao.json";
import ecReal from "../data/guias/engenharia-de-computacao.json";
import matriz981 from "../data/matriz-981.json";
import matriz806 from "../data/matriz-806.json";
import matriz962 from "../data/eng-comp/matriz-962.json";
import matriz844 from "../data/eng-comp/matriz-844.json";
import { exigeExtensao } from "../src/domain/cursos";
import { carregarGuia } from "../src/domain/guias/carregar";
import { GUIAS_POR_MATRIZ, lerLinkDeGuia, linkDeGuia, temGuia, TITULO_GUIA } from "../src/domain/guias/indice";
import { hojeLocal, resolverGuia } from "../src/domain/guias/resolver";
import type { ArquivoGuias, GuiaResolvido, TipoGuia } from "../src/domain/guias/tipos";
import { passosMisturados, validarArquivoGuias } from "../src/domain/guias/validar";
import type { Matriz } from "../src/domain/tipos";

const fonte = { nome: "Fonte", url: "https://www.utfpr.edu.br/x", consultadaEm: "2026-12-29" };

const geral: ArquivoGuias = {
  curso: null,
  matrizes: [],
  fontes: { g: fonte, semUso: fonte },
  guias: {
    estagio: {
      passos: [{ texto: "geral", fonte: "g", chave: "pedido" }],
    },
    enade: {
      passos: [
        { texto: "peça até 05/02", fonte: "g", ate: "2027-02-05", depois: "consulte o cronograma" },
        { texto: "recurso", fonte: "g", ate: "2027-03-03" },
      ],
      contatos: [{ funcao: "Coordenação do curso", fonte: "g" }],
    },
  },
};

const curso: ArquivoGuias = {
  curso: "Engenharia de Computação",
  matrizes: [962, 844],
  fontes: { c: fonte },
  guias: {
    estagio: {
      passos: [{ texto: "do curso", fonte: "c", chave: "pedido" }],
      erros: [{ texto: "só da 962", fonte: "c", matrizes: [962] }],
      contatos: [{ funcao: "Estágio", fonte: "c", matrizes: [962] }],
    },
  },
};

function textos(g: GuiaResolvido): string[] {
  return [g.oQueE, g.conta, g.naoConta, g.conversao, g.passos, g.erros].flat().map((r) => r.texto);
}

describe("resolver", () => {
  it("a regra do curso substitui a geral de mesma chave", () => {
    expect(resolverGuia(geral, curso, "estagio", 962, "2026-12-29").passos.map((r) => r.texto)).toEqual(["do curso"]);
  });

  it("a substituta ocupa o lugar da geral e o resto do curso vem depois", () => {
    const g: ArquivoGuias = {
      ...geral,
      guias: { estagio: { passos: [{ texto: "um", fonte: "g", chave: "a" }, { texto: "dois", fonte: "g" }] } },
    };
    const c: ArquivoGuias = {
      ...curso,
      guias: { estagio: { passos: [{ texto: "três", fonte: "c" }, { texto: "um do curso", fonte: "c", chave: "a" }] } },
    };
    expect(textos(resolverGuia(g, c, "estagio", 962, "2026-12-29"))).toEqual(["um do curso", "dois", "três"]);
  });

  it("o contato do curso substitui o geral de mesma chave, no lugar dele", () => {
    const g: ArquivoGuias = {
      ...geral,
      guias: {
        enade: {
          contatos: [
            { funcao: "Coordenação geral", fonte: "g", chave: "coordenacao" },
            { funcao: "Outro geral", fonte: "g" },
          ],
        },
      },
    };
    const c: ArquivoGuias = {
      ...curso,
      guias: {
        enade: {
          contatos: [
            { funcao: "Extra do curso", fonte: "c" },
            { funcao: "Coordenação do curso", fonte: "c", chave: "coordenacao" },
          ],
        },
      },
    };
    expect(resolverGuia(g, c, "enade", 962, "2026-12-29").contatos.map((x) => x.funcao)).toEqual([
      "Coordenação do curso",
      "Outro geral",
      "Extra do curso",
    ]);
  });

  it("regra de outra matriz não aparece", () => {
    expect(textos(resolverGuia(geral, curso, "estagio", 962, "2026-12-29"))).toContain("só da 962");
    const de844 = resolverGuia(geral, curso, "estagio", 844, "2026-12-29");
    expect(textos(de844)).not.toContain("só da 962");
    expect(de844.contatos).toEqual([]);
  });

  it("o prazo vale no último dia e muda no seguinte", () => {
    expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-02-05"))).toContain("peça até 05/02");
    expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-02-06"))).toContain("consulte o cronograma");
    expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-02-06"))).not.toContain("peça até 05/02");
  });

  it("a regra vencida sem texto de depois some", () => {
    expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-03-03"))).toContain("recurso");
    expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-03-04"))).not.toContain("recurso");
  });

  it("traz o curso, a matriz e só as fontes citadas", () => {
    const g = resolverGuia(geral, curso, "estagio", 962, "2026-12-29");
    expect(g).toMatchObject({ tipo: "estagio", curso: "Engenharia de Computação", matriz: 962 });
    expect(Object.keys(g.fontes)).toEqual(["c"]);
    expect(g.conta).toEqual([]);
  });

  it("a data local não vira o dia antes da meia-noite", () => {
    expect(hojeLocal(new Date(2027, 1, 5, 23, 30))).toBe("2027-02-05");
  });
});

describe("índice", () => {
  it("link válido, inválido e curso sem guia", () => {
    expect(lerLinkDeGuia("?guia=enade&matriz=981")).toEqual({ tipo: "enade", matriz: 981 });
    for (const s of ["", "?guia=xyz&matriz=981", "?guia=enade&matriz=968", "?guia=enade", "?guia=extensao&matriz=806", "?guia=toString&matriz=981"])
      expect(lerLinkDeGuia(s)).toBeNull();
  });

  it("monta o link que ele mesmo lê", () => {
    const link = linkDeGuia("enade", 962);
    expect(link).toBe(`${import.meta.env.BASE_URL}?guia=enade&matriz=962`);
    expect(lerLinkDeGuia(link.slice(link.indexOf("?")))).toEqual({ tipo: "enade", matriz: 962 });
  });

  it("tem título para cada guia e não oferece guia a matriz sem ele", () => {
    expect(TITULO_GUIA.enade).toBe("Enade");
    expect(temGuia("enade", 844)).toBe(true);
    expect(temGuia("enade", 968)).toBe(false);
    expect(temGuia("extensao", 806)).toBe(false);
  });
});

describe("validador", () => {
  const com = (mudanca: Partial<ArquivoGuias>): string[] => validarArquivoGuias({ ...curso, ...mudanca });
  const comRegra = (regra: object) =>
    com({ guias: { enade: { passos: [{ texto: "ok", fonte: "c", ...regra }] } } });
  const comContato = (contato: object) =>
    com({ guias: { enade: { contatos: [{ funcao: "Função", fonte: "c", ...contato }] } } });

  it("aceita o arquivo certo", () => {
    expect(validarArquivoGuias(curso)).toEqual([]);
    expect(comContato({ email: "x-ct@utfpr.edu.br" })).toEqual([]);
  });

  it("acusa fonte inexistente", () => {
    expect(comRegra({ fonte: "nada" })).toHaveLength(1);
    expect(comRegra({ fonte: "toString" })).toHaveLength(1);
    expect(comContato({ fonte: "nada" })).toHaveLength(1);
  });

  it("acusa data de consulta fora de AAAA-MM-DD", () => {
    expect(com({ fontes: { c: { ...fonte, consultadaEm: "29/12/2026" } } })).toHaveLength(1);
  });

  it("acusa prazo fora de AAAA-MM-DD", () => {
    expect(comRegra({ ate: "2027-2-5" })).toHaveLength(1);
    expect(comRegra({ ate: "2027-13-05" })).toHaveLength(1);
  });

  it("acusa e-mail de fora da UTFPR", () => {
    expect(comContato({ email: "x@gmail.com" })).toHaveLength(1);
    expect(comContato({ email: "x@alunos.utfpr.edu.br.com" })).toHaveLength(1);
  });

  it("acusa URL sem https", () => {
    expect(com({ fontes: { c: { ...fonte, url: "http://www.utfpr.edu.br" } } })).toHaveLength(1);
  });

  it("acusa matriz que o arquivo não declara", () => {
    expect(comRegra({ matrizes: [981] })).toHaveLength(1);
    expect(comContato({ matrizes: [981] })).toHaveLength(1);
  });

  it("acusa data que não existe", () => {
    expect(comRegra({ ate: "2027-02-30" })).toHaveLength(1);
    expect(com({ fontes: { c: { ...fonte, consultadaEm: "2026-11-31" } } })).toHaveLength(1);
    expect(comRegra({ ate: "2028-02-29" })).toEqual([]);
  });

  it("exige depois em regra com chave e prazo", () => {
    expect(comRegra({ chave: "a", ate: "2027-02-05" })).toHaveLength(1);
    expect(comRegra({ chave: "a", ate: "2027-02-05", depois: "acabou" })).toEqual([]);
  });

  it("acusa campo desconhecido no arquivo", () => {
    expect(com({ matriz: 962 } as object)).toHaveLength(1);
  });

  it("acusa tipo de guia desconhecido", () => {
    expect(com({ guias: { estagios: {} } } as object)).toHaveLength(1);
  });

  it("acusa seção desconhecida no guia", () => {
    expect(com({ guias: { enade: { paso: [] } } } as object)).toHaveLength(1);
  });

  it("acusa campo desconhecido na regra", () => {
    expect(comRegra({ Ate: "2027-02-05" })).toHaveLength(1);
    expect(comRegra({ matriz: 962 })).toHaveLength(1);
  });

  it("acusa campo desconhecido no contato", () => {
    expect(comContato({ "e-mail": "x@utfpr.edu.br" })).toHaveLength(1);
    expect(comContato({ chave: "coordenacao" })).toEqual([]);
  });

  it("acusa campo desconhecido na fonte", () => {
    expect(com({ fontes: { c: { ...fonte, link: "x" } } } as object)).toHaveLength(1);
  });

  it("aceita grupo em todos os passos e acusa a lista misturada", () => {
    const passos = (...grupos: (string | undefined)[]) =>
      com({ guias: { estagio: { passos: grupos.map((grupo) => ({ texto: "ok", fonte: "c", ...(grupo !== undefined && { grupo }) })) } } });
    expect(passos("Antes", "Depois")).toEqual([]);
    expect(passos(undefined, undefined)).toEqual([]);
    expect(passos("Antes", undefined)).toHaveLength(1);
    expect(passos(" ")).toHaveLength(1);
    expect(com({ guias: { estagio: { conta: [{ texto: "ok", fonte: "c", grupo: "Antes" }] } } })).toHaveLength(1);
  });

  it("acusa texto vazio", () => {
    expect(comRegra({ texto: "  " })).toHaveLength(1);
    expect(comRegra({ ate: "2027-02-05", depois: "" })).toHaveLength(1);
    expect(comContato({ funcao: "" })).toHaveLength(1);
    expect(com({ fontes: { c: { ...fonte, nome: "" } } })).toHaveLength(1);
  });
});

describe("arquivos reais", () => {
  const geralArquivo = geralReal as ArquivoGuias;
  const porNome = {
    "sistemas-de-informacao": siReal as unknown as ArquivoGuias,
    "engenharia-de-computacao": ecReal as unknown as ArquivoGuias,
  };

  it("passam no validador", () => {
    for (const arquivo of [geralArquivo, ...Object.values(porNome)]) expect(validarArquivoGuias(arquivo)).toEqual([]);
  });

  it("chave de fonte repetida entre o geral e o curso aponta para a mesma fonte", () => {
    for (const arquivo of Object.values(porNome))
      for (const [chave, dela] of Object.entries(arquivo.fontes))
        if (chave in geralArquivo.fontes) expect(dela).toEqual(geralArquivo.fontes[chave]);
  });

  it("o geral não cita curso e cada curso diz que foi avaliado", async () => {
    expect(JSON.stringify(geralArquivo)).not.toMatch(/Sistemas de Informação|Engenharia de Computação/);
    for (const [matriz, curso] of [[981, "Sistemas de Informação"], [962, "Engenharia de Computação"]] as const) {
      const guia = await carregarGuia("enade", matriz, "2026-12-29");
      expect(textos(guia)).toContain(`Em 2026 o curso de ${curso} foi avaliado no Enade.`);
    }
  });

  it("não manda preencher o que já venceu", async () => {
    for (const matriz of [981, 806, 962, 844]) {
      const texto = textos(await carregarGuia("enade", matriz, "2026-12-29")).join(" ");
      expect(texto).not.toMatch(/preencha/i);
      expect(texto).toContain("01/06 a 29/11/2026");
      expect(texto).toContain("01/10 a 18/12/2026");
    }
  });

  it("o arquivo de cada matriz do índice declara a matriz", () => {
    expect(Object.keys(GUIAS_POR_MATRIZ).map(Number).sort()).toEqual([806, 844, 962, 981]);
    for (const [matriz, { arquivo }] of Object.entries(GUIAS_POR_MATRIZ))
      expect(porNome[arquivo].matrizes).toContain(Number(matriz));
  });

  it("o Enade das quatro matrizes traz o prazo da dispensa", async () => {
    for (const matriz of [981, 806, 962, 844]) {
      const guia = await carregarGuia("enade", matriz, "2026-12-29");
      expect(textos(guia).join(" ")).toContain("13/01 a 05/02/2027");
      expect(guia.contatos).toHaveLength(1);
      expect(guia.curso).toBe(matriz === 981 || matriz === 806 ? "Sistemas de Informação" : "Engenharia de Computação");
    }
  });

  it("depois do prazo troca a dispensa pelo aviso", async () => {
    const texto = textos(await carregarGuia("enade", 981, "2027-02-06")).join(" ");
    expect(texto).toContain("O prazo de dispensa do Enade 2026 terminou.");
    expect(texto).not.toContain("13/01 a 05/02/2027");
  });

  it("recusa matriz sem guia", async () => {
    await expect(carregarGuia("enade", 968, "2026-12-29")).rejects.toThrow("968");
  });
});

describe("conteúdo de complementares, extensão e estágio", () => {
  const matrizes = { 981: matriz981, 806: matriz806, 962: matriz962, 844: matriz844 } as unknown as Record<number, Matriz>;
  const HOJE = "2026-12-29";
  const guia = (tipo: TipoGuia, matriz: number) => carregarGuia(tipo, matriz, HOJE);
  const todos = Object.entries(GUIAS_POR_MATRIZ).flatMap(([m, { tipos }]) => tipos.map((t) => [t, Number(m)] as const));

  it.each([[981, true], [962, true], [806, false], [844, false]])("extensão na %i: %s", (n, tem) => {
    expect(temGuia("extensao", n)).toBe(tem);
    expect(exigeExtensao(matrizes[n])).toBe(tem);
  });

  it("as quatro matrizes têm complementares, estágio e Enade", () => {
    for (const n of [981, 806, 962, 844])
      for (const tipo of ["complementares", "estagio", "enade"] as const) expect(temGuia(tipo, n)).toBe(true);
  });

  it.each([
    ["complementares", 981, "complementares-bsi-ct@utfpr.edu.br"],
    ["complementares", 806, "complementares-bsi-ct@utfpr.edu.br"],
    ["complementares", 962, "prac-coenc-ct@utfpr.edu.br"],
    ["complementares", 844, "prac-coenc-ct@utfpr.edu.br"],
    ["extensao", 962, "praext-coenc-ct@utfpr.edu.br"],
    ["estagio", 981, "estagio-bsi-ct@utfpr.edu.br"],
    ["estagio", 806, "estagio-bsi-ct@utfpr.edu.br"],
  ] as const)("contato de %s na %i", async (tipo, n, email) => {
    expect((await guia(tipo, n)).contatos.map((c) => c.email)).toEqual([email]);
  });

  it("a extensão da 981 não inventa e-mail e diz o que falta confirmar", async () => {
    const g = await guia("extensao", 981);
    expect(g.contatos.map((c) => c.email)).toEqual([undefined]);
    expect(g.contatos[0].funcao).toMatch(/coordenação/i);
    expect(g.passos.some((r) => r.confirmar)).toBe(true);
  });

  it.each([962, 844])("o estágio da %i tem um contato por inicial do nome", async (n) => {
    const { contatos } = await guia("estagio", n);
    expect(contatos.map((c) => c.observacao)).toEqual(["Nome com inicial de A a K", "Nome com inicial de L a Z"]);
    expect(contatos.every((c) => c.nome && c.email)).toBe(true);
  });

  it("o estágio de SI não mostra nome de professor", async () => {
    for (const n of [981, 806]) {
      const g = await guia("estagio", n);
      expect(g.contatos.every((c) => c.nome === undefined)).toBe(true);
      expect(JSON.stringify([textos(g), g.contatos])).not.toMatch(/Kuroishi|Pelisson|Hino/);
    }
  });

  it("a validação de trabalho em EC segue a norma e avisa da divergência", async () => {
    for (const n of [962, 844]) {
      const g = await guia("estagio", n);
      const norma = g.conta.find((r) => r.texto.includes("8º período"))!;
      const pagina = g.conta.find((r) => r.texto.includes("9º período"))!;
      expect([norma.confirmar, pagina.confirmar]).toEqual([true, true]);
      // Cada período aponta para o documento que o diz, e os dois aparecem em Fontes.
      expect(g.fontes[norma.fonte].nome).toContain("nº 4/2026");
      expect(g.fontes[pagina.fonte].nome).toContain("validação");
    }
  });

  it("o período do estágio de SI só fica a confirmar na 806", async () => {
    const regra = async (n: number) => (await guia("estagio", n)).oQueE.filter((r) => r.texto.includes("4º período"));
    expect((await regra(981)).map((r) => !!r.confirmar)).toEqual([false]);
    expect((await regra(806)).map((r) => !!r.confirmar)).toEqual([true]);
  });

  it("as complementares dizem que não há divisão por categorias, nas quatro matrizes", async () => {
    for (const n of [981, 806, 962, 844]) {
      const textos = (await guia("complementares", n)).conta.map((r) => r.texto);
      expect(textos).toContain(
        "Você não precisa dividir as horas entre categorias. Pode completar tudo com um tipo só de atividade da lista.",
      );
    }
  });

  it("a conversão tem as oito linhas da norma, iguais nos dois cursos", async () => {
    const [si, ec] = await Promise.all([guia("complementares", 981), guia("complementares", 962)]);
    const linhas = si.conversao.map((r) => r.texto);
    expect(linhas).toEqual([
      "Competição vale 10 horas por dia ou fase.",
      "Centro acadêmico ou colegiado vale 90 horas por ano.",
      "Trabalho como mesário vale 30 horas por dia.",
      "Evento vale 2 horas por sessão ou 10 horas por dia.",
      "Cada palestra ou artigo apresentado em evento vale 10 horas.",
      "Cada artigo publicado vale 30 horas.",
      "Cada visita técnica vale 10 horas.",
      "Estágio não obrigatório, projeto ou trabalho na área vale 80 horas por mês.",
    ]);
    expect(ec.conversao.map((r) => r.texto)).toEqual(linhas);
  });

  it("o estágio de SI traz o limite do trabalho já encerrado e a rescisão", async () => {
    for (const n of [981, 806]) {
      const g = await guia("estagio", n);
      expect(g.conta.some((r) => r.texto.includes("dois anos atrás"))).toBe(true);
      expect(g.erros.some((r) => r.texto.includes("termo de rescisão") && r.texto.includes("relatório final"))).toBe(true);
      expect(g.passos.some((r) => r.texto.includes("400h") && r.texto.includes("Estágio 1 e Estágio 2"))).toBe(true);
    }
  });

  it("o cadastro no sistema de estágio vem antes dos documentos, a confirmar", async () => {
    for (const n of [981, 806, 962, 844]) {
      const { passos, erros } = await guia("estagio", n);
      const cadastro = passos.findIndex((r) => r.texto.includes("estagio.utfpr.edu.br"));
      expect(cadastro).toBeGreaterThanOrEqual(0);
      expect(passos[cadastro].confirmar).toBe(true);
      expect(cadastro).toBeLessThan(passos.findIndex((r) => r.texto.startsWith("Reúna")));
      expect(erros.some((r) => r.texto.includes("dois anos na mesma empresa"))).toBe(true);
    }
  });

  it("nenhum guia junta passos com e sem grupo depois de somar o geral e o curso", async () => {
    // hoje e depois de todos os prazos, porque regra vencida pode sair da lista
    for (const [tipo, n] of todos)
      for (const dia of [HOJE, "2099-01-01"]) expect(passosMisturados((await carregarGuia(tipo, n, dia)).passos)).toBe(false);
  });

  it("os passos do estágio seguem os quatro grupos, na ordem", async () => {
    for (const n of [981, 806, 962, 844]) {
      const { passos } = await guia("estagio", n);
      const grupos = passos.map((p) => p.grupo);
      expect([...new Set(grupos)]).toEqual([
        "Antes de começar",
        "Durante o estágio",
        "Ao terminar",
        "Se vai validar trabalho ou pesquisa",
      ]);
      expect(grupos).toEqual([...grupos].sort((a, b) => [...new Set(grupos)].indexOf(a) - [...new Set(grupos)].indexOf(b)));
    }
  });

  it("o prazo de 5 dias úteis vem antes do caminho de envio, que é o Portal para estágio em empresa", async () => {
    for (const n of [981, 806, 962, 844]) {
      const { passos, fontes } = await guia("estagio", n);
      const prazo = passos.findIndex((r) => r.texto.includes("5 dias úteis"));
      const portal = passos.findIndex((r) => r.texto.includes("na opção Estágio"));
      expect(prazo).toBeGreaterThan(0);
      expect(portal).toBe(prazo + 1);
      expect(passos[portal].texto).toContain("estágio em empresa");
      expect(passos.filter((r) => r.texto.includes("na opção Estágio"))).toHaveLength(1);
      expect(Object.keys(fontes)).toContain("estagios-utfpr");
    }
  });

  it("em EC a correção reinicia o prazo e pesquisa e trabalho atual dispensam o termo", async () => {
    const { passos, fontes } = await guia("estagio", 962);
    expect(passos.find((r) => r.texto.includes("5 dias úteis"))!.texto).toContain("versão final");
    const dispensa = passos.filter((r) => r.texto.includes("não precisa do Termo de Compromisso"));
    expect(dispensa.length).toBeGreaterThan(0);
    for (const r of dispensa) expect(r.grupo).toBe("Se vai validar trabalho ou pesquisa");
    expect(Object.keys(fontes)).toContain("norma-estagio-ec");
  });

  it("o Enade explica quem é habilitado, dá o endereço do sistema e o contato do curso", async () => {
    for (const n of [981, 806, 962, 844]) {
      const g = await guia("enade", n);
      const oQueE = g.oQueE.map((r) => r.texto).join(" ");
      expect(oQueE).toContain("até 25%");
      expect(oQueE).toContain("80% ou mais");
      expect(g.passos[0].texto).toContain("enade.inep.gov.br/enade");
      expect(g.contatos).toHaveLength(1);
    }
    expect((await guia("enade", 962)).contatos[0].email).toBe("coenc-ct@utfpr.edu.br");
    const si = (await guia("enade", 981)).contatos[0];
    expect(si.nome).toBe("Mariangela de Oliveira Gomes Setti");
    expect(si.email).toBe("mariangelasetti@utfpr.edu.br");
    expect(si.observacao).toContain("(41) 3310-4748");
  });

  it("o link do PPC da 981 abre o PDF", () => {
    expect((siReal as unknown as ArquivoGuias).fontes["ppc-981"].url).toMatch(/\.pdf\/@@display-file\/file$/);
  });

  it("em EC a empresa também envia a declaração", async () => {
    const { passos } = await guia("estagio", 962);
    expect(passos[0].texto).toContain("Declaração Comprobatória");
  });

  it("a matéria extensionista que conta sozinha é a da matriz do aluno", async () => {
    for (const n of [981, 962]) {
      const materias = (await guia("extensao", n)).conta.filter((r) => r.texto.startsWith("Matéria extensionista"));
      expect(materias.map((r) => r.texto.slice(0, 36))).toEqual([
        `Matéria extensionista da matriz ${n}.`,
        "Matéria extensionista de fora da mat",
      ]);
    }
  });

  it("nenhum texto repete as horas exigidas, que saem da matriz", () => {
    for (const arquivo of [geralReal, siReal, ecReal] as unknown as ArquivoGuias[])
      for (const { conversao: _, ...resto } of Object.values(arquivo.guias))
        expect(JSON.stringify(resto)).not.toMatch(/\b(90|180|30|330|420|200|360)\s*(h\b|horas)/);
  });

  it("no Enade, a dispensa e o recurso abrem os passos", async () => {
    const { passos } = await guia("enade", 981);
    expect(passos[0].texto).toContain("dispensa");
    expect(passos[1].texto).toContain("recurso");
  });

  it.each(todos)("%s na %i segue as regras de texto", async (tipo, n) => {
    const g = await guia(tipo, n);
    const tudo = [...textos(g), ...g.passos.map((p) => p.grupo ?? ""), ...g.contatos.flatMap((c) => [c.funcao, c.observacao ?? ""])];
    for (const t of tudo) expect(t).not.toMatch(/[;:—–]| - |ENADE|não é .+, é /);
    expect(g.passos.length).toBeGreaterThan(0);
  });
});
