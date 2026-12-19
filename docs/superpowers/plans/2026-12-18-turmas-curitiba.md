# Base de turmas do Câmpus Curitiba, plano de implementação (TASK-80)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** coletar as Turmas Abertas de todos os cursos de Curitiba pelo navegador logado do dono, converter cada curso no JSON de turmas do Oásis, validar e publicar em `data/ofertas/curitiba/<semestre>/` com um índice do câmpus.

**Architecture:** quatro peças em `tools/`, cada uma testável sozinha. O leitor converte um HTML salvo em JSON. O validador confere estrutura, cobertura contra o HTML e, uma vez, a igualdade com o leitor de PDF. O índice junta os cursos numa linha por disciplina. O coletor só baixa HTML para uma pasta de rodada no acervo. A publicação lê uma rodada inteira, valida tudo e só então substitui a pasta de `data/`.

**Tech Stack:** Python 3.14 com a biblioteca padrão (`html.parser`) no leitor, pytest e pdfplumber declarados em `requirements.txt`, Playwright para Python (só com aval do dono).

**Spec:** `docs/superpowers/specs/2026-12-18-turmas-curitiba-design.md`

## Para quem retomar

Estado em 18/12/2026. Desenho e plano aprovados e enviados ao sandbox na branch
`task-80-turmas-curitiba`. As Tasks 1 a 5 foram implementadas em 18/12/2026, com 49 testes
em `tools/tests/`. A Task 6 foi feita com o dono em 19/12/2026, com 2026/2, 2026/1 e, a pedido
dele, 2025/2 e 2025/1. As quatro rodadas estão em
`data/ofertas/curitiba/` e a conferência com o PDF em `docs/pesquisa/conferencia-turmas-html.md`.
Faltam o envio ao sandbox e o merge, que dependem do dono. Desvios do texto abaixo, já
aplicados no código.
  - O leitor recebeu página sem disciplina como válida (curso sem turma vira lista vazia,
    como pede o §6.1 do desenho). Página sem o título de Turmas Abertas segue recusada.
  - `comparar_com_pdf` aceita diferença de até 0,005 nas aulas do cabeçalho, porque
    `parse_turmas_pdf.py` arredonda para duas casas. Com 1e-6, o CSX41 apareceria em toda rodada.
  - `validar_estrutura` trata duas salas no mesmo horário como aviso quando a turma traz a
    lista `professores` e há um professor por sala. Os JSON do PDF não mudam de resultado.
  - O coletor ganhou `parametros_semestre` e `gravar_atomico`, com testes. Arquivo pela
    metade nunca fica na rodada, e rodar de novo no mesmo dia retoma.

- **Leia antes.** `REPOSITORIO.md`, o §6 de `docs/superpowers/plans/2026-12-10-roadmap-expansao.md`,
  o bloco da TASK-80 em `Tasks.md` e o desenho citado acima.
- **Mapa de endpoints do Portal.** Fica na branch `pesquisa/portal-do-aluno`, que já está no
  sandbox e ainda não entrou na `main`. Leia com
  `git show sandbox/pesquisa/portal-do-aluno:docs/pesquisa/portal-do-aluno-endpoints.md`. A lista
  pública de cursos por câmpus está no mesmo commit, em `docs/pesquisa/portal-cursos-por-campus.json`.
- **HTML de exemplo.** Os cinco HTML de 2026/2 que servem de base para a fixture ficam fora do
  repositório, no acervo do dono, em `<OASIS_MATERIAL>/Turmas Abertas HTML/2026-2/`
  (`bsi.html`, `eng-comp.html`, `eng-controle.html`, `eng-eletronica.html`,
  `eng-mecatronica.html`). A letra do Google Drive muda de uma máquina para outra (G: numa,
  J: na outra), então nunca fixe a letra em código ou comando. Sem acesso a essa pasta, peça os
  arquivos ao dono. Nunca faça commit deles.
- **Acervo.** Os scripts acham o acervo pela variável `OASIS_MATERIAL` (`tools/material.py`).
- **Correção das aulas negativas.** O desenho cita `src/domain/motor/aulasOferta.ts`. Ele está
  na branch `task-91-regras-oferta`, enviada ao sandbox e ainda fora da `main`. Esta tarefa não
  depende dele, porque o leitor preserva o valor publicado.
- **Ambiente.** O projeto roda em duas máquinas, e nenhuma biblioteca é suposta instalada.
  Antes de começar, `python -m pip install -r requirements.txt` (ver `REPOSITORIO.md` §4). Em
  18/12/2026 a máquina usada na Task 1 não tinha BeautifulSoup nem pdfplumber, e por isso o
  leitor usa só `html.parser`. A Task 2 precisa do pdfplumber para a conferência com o PDF.
  Playwright só entra com aval do dono (Task 6).
- **O que só o dono faz.** Aprovar a instalação do Playwright, fazer o login no Portal, baixar os
  PDFs da conferência e autorizar envio ao sandbox ou merge na `main`.

## Global Constraints

- Commits autorados só pelo dono, sem `Co-Authored-By` nem crédito de IA. Mensagens em português no padrão `tipo(escopo): descrição (TASK-80)`.
- Nada é enviado ao sandbox sem ordem do dono.
- HTML bruto nunca entra no repositório. Fica em `<OASIS_MATERIAL>/Turmas Abertas HTML/<semestre>/<AAAA-MM-DD>/`. Fixtures de teste são recortes mínimos, só com dado público.
- O coletor não grava cookie, senha, nome nem RA, não toca no formulário de login e não roda em paralelo. Pausa de 1 a 2 segundos entre chamadas. CAPTCHA ou dois fatores param a coleta.
- Playwright não entra no `package.json`.
- O Portal responde em ISO-8859-1. Ler pelo `charset` do cabeçalho, nunca supor UTF-8.
- Valor publicado é preservado. Aulas negativas da 978 (R8) ficam como estão.
- `validate_turmas_estrutura.py` e `validate_turmas_html.py` com 0 erros em todo arquivo antes de publicar. Rodada incompleta nunca é publicada.
- Texto em documento segue a regra de escrita do dono: sem ponto e vírgula, sem travessão ou hífen como pontuação, sem dois pontos no meio da frase.
- Código e comentários em português.
- Testes Python rodam com `python -m pytest tools/tests -q` a partir da raiz do repositório.

## Review Focus

1. **Número com vírgula decimal.** O cabeçalho de CSX41 traz `1,7333…` presenciais e `,2666…` assíncronas. O leitor lê 1.7333… e 0.2666…, sem quebrar. Teste na Task 1.
2. **Semestre trocado.** O dono passa `2026-1` para uma pasta de 2026/2. O título da página diz "2º Semestre de 2026", e o leitor recusa com erro. Teste na Task 1.
3. **Sessão caída no meio da coleta.** O Portal devolve a página de login no lugar das turmas. O coletor para e não grava o arquivo, e uma página sem o marcador final `fim` é erro de cobertura. Testes nas Tasks 2 e 5.
4. **Horário em formato novo.** Outros cursos podem trazer marca de sede (`*` Ecoville, `**` Neoville) ou um formato que a 2026/2 dos nossos cursos não mostrou. Token que o leitor não reconhece vira erro com o token no texto, nunca é descartado. Teste na Task 1.
5. **Rodada com curso faltando.** Um código da lista de cursos sem HTML impede a publicação inteira, e `data/` fica como estava. Teste na Task 4.

---

### Task 1: Leitor de HTML de Turmas Abertas

**Files:**
- Create: `tools/parse_turmas_html.py`
- Create: `tools/tests/conftest.py` (põe `tools/` no `sys.path`)
- Create: `tools/tests/fixtures/turmas_exemplo.html`
- Test: `tools/tests/test_parse_turmas_html.py`

**Interfaces:**
- Produces: `ler_html(conteudo: bytes, semestre: str, codigo_curso: str, coletado_em: str) -> dict`, que devolve o JSON de um curso. Levanta `ErroLeitura(Exception)` com mensagem legível.
- Produces: `decodificar(conteudo: bytes) -> str`, que lê o `charset` do `<meta>` e cai em `iso-8859-1` se não houver.
- Formato devolvido, igual ao de `parse_turmas_pdf.py` com três campos a mais:
  `{"curso", "codigo_curso", "semestre", "fonte": "Turmas Abertas - Portal do Aluno (HTML)", "gerado_em", "coletado_em", "disciplinas": [...]}`. Cada turma tem os campos de hoje (`codigo`, `enquadramento`, `vagas_total`, `vagas_calouros`, `reserva`, `prioridade_cursos`, `horarios`, `professores_raw`, `optativa_matrizes`, `optativa`) e mais `professores: list[str]`. `professores_raw` é a lista unida por espaço, como no PDF.

Estrutura da página, conferida nos cinco HTML de 2026/2:
- Título em `td.titulo`, com `Turmas Abertas <br/> 2º Semestre de 2026<br />Disciplinas da Matriz do Curso <br/><br/>SIST DE INFORMAÇÃO`.
- `Arquivo gerado em 13/11/2026 18:20:56` num `td.ml`. Vira `gerado_em: "2026-11-13T18:20:56"`.
- Cada disciplina abre com `td.t[colspan=11]` contendo `<b>CÓDIGO - Nome</b>` e `(P Aulas semanais presenciais, A Aulas semanais assíncronas, E horas semestrais extensionistas)`. Os números aceitam sinal negativo e vírgula decimal, inclusive sem dígito antes da vírgula.
- Depois vem uma linha de títulos (`td.bl`, `td.bc`, `td.br`) e uma linha por turma com 10 `td`, na ordem turma (`sl`), enquadramento (`sl`), vagas totais (`sr`), vagas de calouros (`sr`), reserva (`sc`), prioridade (`ml`, itens `N - Curso` separados por `<br/>`), coluna vazia (`dn`), horários (`sl`, tokens separados por ` - `, `&nbsp;` quando não há), professores (`ml`, nomes separados por `<br/>`) e optativa (`ml`, `Matriz:NNN` separados por `<br/>` ou `Não`).
- O HTML lista cada horário uma vez, mesmo com vários professores. A repetição da regra R2 é só do PDF.
- A página termina em `<p align="right">fim</p>`.

- [ ] **Step 1: Montar a fixture**

Recortar dos HTML salvos em `<OASIS_MATERIAL>/Turmas Abertas HTML/2026-2/` um arquivo pequeno, gravado em ISO-8859-1, com o cabeçalho completo e estes blocos: ICSHX0 com a turma S73 (BSI), CSX41 com o cabeçalho de vírgula decimal (BSI), ELT7DG com `-1` presenciais (978), ELT74E com a turma S21 de dois professores (978) e EST70A com a turma N21 EaD sem horário (978), um horário de sábado sem sala (`7N1`). Acrescentar à mão um token com sede, `2M1(*EL-208)`, numa turma, e o rodapé `fim`.

- [ ] **Step 2: Escrever os testes que falham**

```python
from pathlib import Path
import pytest
from parse_turmas_html import ler_html, ErroLeitura

FIX = Path(__file__).parent / "fixtures" / "turmas_exemplo.html"

def ler(sem="2026-2"):
    return ler_html(FIX.read_bytes(), sem, "236", "2026-12-18")

def disc(dados, cod):
    return next(d for d in dados["disciplinas"] if d["codigo"] == cod)

def test_cabecalho_do_arquivo():
    d = ler()
    assert d["curso"] == "SIST DE INFORMAÇÃO"
    assert d["codigo_curso"] == "236"
    assert d["semestre"] == "2026-2"
    assert d["gerado_em"] == "2026-11-13T18:20:56"
    assert d["coletado_em"] == "2026-12-18"

def test_turma_comum():
    t = disc(ler(), "ICSHX0")["turmas"][0]
    assert t["codigo"] == "S73" and t["enquadramento"] == "Presencial"
    assert (t["vagas_total"], t["vagas_calouros"], t["reserva"]) == (30, 0, "Fechada")
    assert t["prioridade_cursos"] == [{"ordem": 1, "curso": "Eng De Computação"}, {"ordem": 1, "curso": "Sist De Informação"}]
    assert t["horarios"][0] == {"dia": 2, "turno": "N", "aula": 1, "sala": "CB-105", "sede": "Centro"}
    assert t["optativa_matrizes"] == ["981", "962"] and t["optativa"] is True

def test_cabecalho_com_virgula_decimal():
    d = disc(ler(), "CSX41")
    assert d["aulas_semanais_presenciais"] == pytest.approx(1.7333333333)
    assert d["aulas_semanais_assincronas"] == pytest.approx(0.2666666667)

def test_presencial_negativa_preservada():
    d = disc(ler(), "ELT7DG")
    assert (d["aulas_semanais_presenciais"], d["aulas_semanais_assincronas"]) == (-1, 2)

def test_dois_professores_e_horarios_sem_repeticao():
    t = next(t for t in disc(ler(), "ELT74E")["turmas"] if t["codigo"] == "S21")
    assert t["professores"] == ["Jair Urbanetz Junior", "Alceu Andre Badin"]
    assert t["professores_raw"] == "Jair Urbanetz Junior Alceu Andre Badin"
    assert len(t["horarios"]) == 6

def test_ead_sem_horario_e_optativa_nao():
    t = next(t for t in disc(ler(), "EST70A")["turmas"] if t["codigo"] == "N21")
    assert t["enquadramento"] == "EaD" and t["horarios"] == []
    assert t["optativa_matrizes"] == [] and t["optativa"] is False and t["prioridade_cursos"] == []

def test_sabado_sem_sala_e_sede_ecoville():
    hs = [h for d in ler()["disciplinas"] for t in d["turmas"] for h in t["horarios"]]
    assert {"dia": 7, "turno": "N", "aula": 1, "sala": None, "sede": "Centro"} in hs
    assert {"dia": 2, "turno": "M", "aula": 1, "sala": "EL-208", "sede": "Ecoville"} in hs

def test_semestre_trocado_recusa():
    with pytest.raises(ErroLeitura, match="semestre"):
        ler("2026-1")

def test_horario_desconhecido_recusa():
    html = FIX.read_bytes().replace(b"2N1(CB-105)", b"2X9(CB-105)", 1)
    with pytest.raises(ErroLeitura, match="2X9"):
        ler_html(html, "2026-2", "236", "2026-12-18")
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `python -m pytest tools/tests/test_parse_turmas_html.py -q`
Expected: FAIL com `ModuleNotFoundError: No module named 'parse_turmas_html'`.

- [ ] **Step 4: Implementar `ler_html` e `decodificar` em `tools/parse_turmas_html.py`**

`html.parser` da biblioteca padrão. Semestre do título por `(\d)º Semestre de (\d{4})`, comparado com o argumento. Regex de horário `^([2-7])([MTN])(\d)(?:\((\*{0,2})([^)]*)\))?$`, sede por `{"": "Centro", "*": "Ecoville", "**": "Neoville"}`. Número do cabeçalho: trocar vírgula por ponto, prefixar `0` quando começar por ponto, e devolver `int` quando não houver parte decimal. Sem CLI nesta task.

- [ ] **Step 5: Rodar e ver passar**

Run: `python -m pytest tools/tests/test_parse_turmas_html.py -q`
Expected: 9 passed.

- [ ] **Step 6: Conferir nos cinco HTML reais**

Run: `python -I -c "import sys; sys.path.insert(0,'tools'); from parse_turmas_html import ler_html; from pathlib import Path; [print(p.name, len(ler_html(p.read_bytes(),'2026-2','x','2026-11-13')['disciplinas'])) for p in Path(r'<OASIS_MATERIAL>/Turmas Abertas HTML/2026-2').glob('*.html')]"`
Expected: bsi 84, eng-comp 155, eng-controle 147, eng-eletronica 151, eng-mecatronica 175, sem exceção.

- [ ] **Step 7: Commit**

```bash
git add tools/parse_turmas_html.py tools/tests/conftest.py tools/tests/fixtures/turmas_exemplo.html tools/tests/test_parse_turmas_html.py
git commit -m "feat(tools): leitor do HTML de Turmas Abertas (TASK-80)"
```

### Task 2: Validadores de estrutura, cobertura e conferência com o PDF

**Files:**
- Modify: `tools/validate_turmas_estrutura.py` (extrair a lógica de `main` para uma função, mantendo a CLI)
- Create: `tools/validate_turmas_html.py`
- Test: `tools/tests/test_validate_turmas_html.py`

**Interfaces:**
- Consumes: `ler_html`, `decodificar` (Task 1).
- Produces: `validar_estrutura(dados: dict) -> tuple[list[str], list[str]]` em `validate_turmas_estrutura.py`, devolvendo erros e avisos. `main()` passa a chamá-la e imprime igual a hoje.
- Produces: `conferir_cobertura(html: str, dados: dict) -> list[str]` em `validate_turmas_html.py`. Conta no texto cru, sem BeautifulSoup e sem o leitor, os blocos `class="t" colspan="11"`, as linhas `<tr><td class="sl">` e os tokens de horário. Devolve erro quando a contagem não bate com o JSON por disciplina e por turma, e quando falta o marcador `fim`.
- Produces: `comparar_com_pdf(html_json: dict, pdf_json: dict) -> list[str]` em `validate_turmas_html.py`. Compara disciplina por disciplina e turma por turma em aulas (tolerância 1e-6), enquadramento, vagas, reserva, prioridade, conjunto de horários sem repetição, professores com espaços normalizados e `optativa_matrizes` ordenada. Cada diferença vira uma linha com disciplina, turma, campo e os dois valores. Disciplina ou turma presente só de um lado também.
- CLI: `python tools/validate_turmas_html.py <html> <json>` imprime `ERROS: N` e sai com 1 se houver erro. Com `--pdf <json do pdf>`, imprime também as diferenças da comparação.

- [ ] **Step 1: Escrever os testes que falham**

```python
from pathlib import Path
import copy
from parse_turmas_html import ler_html, decodificar
from validate_turmas_html import conferir_cobertura, comparar_com_pdf
from validate_turmas_estrutura import validar_estrutura

FIX = Path(__file__).parent / "fixtures" / "turmas_exemplo.html"
BRUTO = FIX.read_bytes()
TEXTO = decodificar(BRUTO)
DADOS = ler_html(BRUTO, "2026-2", "236", "2026-12-18")

def test_fixture_cobre_tudo():
    assert conferir_cobertura(TEXTO, DADOS) == []

def test_turma_perdida_e_erro():
    d = copy.deepcopy(DADOS)
    d["disciplinas"][0]["turmas"].pop()
    assert any("turma" in e for e in conferir_cobertura(TEXTO, d))

def test_horario_perdido_e_erro():
    d = copy.deepcopy(DADOS)
    d["disciplinas"][0]["turmas"][0]["horarios"].pop()
    assert any("horário" in e for e in conferir_cobertura(TEXTO, d))

def test_pagina_sem_fim_e_erro():
    assert any("fim" in e for e in conferir_cobertura(TEXTO.replace(">fim<", "><"), DADOS))

def test_estrutura_da_fixture_sem_erro():
    erros, _ = validar_estrutura(DADOS)
    assert erros == []

def test_pdf_igual_nao_tem_diferenca():
    pdf = copy.deepcopy(DADOS)
    for d in pdf["disciplinas"]:
        for t in d["turmas"]:
            t.pop("professores")
            t["horarios"] = t["horarios"] * 2   # o PDF repete por professor (R2)
    assert comparar_com_pdf(DADOS, pdf) == []

def test_pdf_com_vaga_diferente_aparece():
    pdf = copy.deepcopy(DADOS)
    pdf["disciplinas"][0]["turmas"][0]["vagas_total"] += 5
    difs = comparar_com_pdf(DADOS, pdf)
    assert len(difs) == 1 and "vagas_total" in difs[0]
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `python -m pytest tools/tests/test_validate_turmas_html.py -q`
Expected: FAIL com `ModuleNotFoundError: No module named 'validate_turmas_html'`.

- [ ] **Step 3: Extrair `validar_estrutura` e implementar `validate_turmas_html.py`**

- [ ] **Step 4: Rodar e ver passar, e conferir a CLI antiga**

Run: `python -m pytest tools/tests -q` e depois `python tools/validate_turmas_estrutura.py data/eng-controle/turmas/2026-2.json`
Expected: todos os testes passam. A CLI antiga imprime `ERROS: 0`, com a mesma contagem de avisos de antes da mudança.

- [ ] **Step 5: Commit**

```bash
git add tools/validate_turmas_estrutura.py tools/validate_turmas_html.py tools/tests/test_validate_turmas_html.py
git commit -m "feat(tools): validador de cobertura do HTML e conferência com o PDF (TASK-80)"
```

### Task 3: Índice do câmpus

**Files:**
- Create: `tools/gerar_indice_campus.py`
- Test: `tools/tests/test_gerar_indice_campus.py`

**Interfaces:**
- Produces: `gerar_indice(ofertas: dict[str, dict], semestre: str, coletado_em: str) -> tuple[dict, list[str]]`. A chave de `ofertas` é o código do curso no Portal. Devolve o índice e os avisos.
- Formato: `{"semestre", "coletado_em", "disciplinas": [{"codigo", "nome", "aulas_semanais_presenciais", "aulas_semanais_assincronas", "horas_semestrais_extensionistas", "cursos": [códigos de curso], "turmas": [códigos de turma]}]}`, com disciplinas ordenadas por código, e `cursos` e `turmas` ordenados e sem repetição.
- Divergência de nome ou de aulas da mesma disciplina entre cursos vira aviso com os dois valores. O índice fica com o valor do menor código de curso.
- CLI: `python tools/gerar_indice_campus.py <pasta do semestre em data/ofertas/curitiba>` lê os `<código>.json` da pasta e grava `indice.json` nela.

- [ ] **Step 1: Escrever os testes que falham**

```python
from gerar_indice_campus import gerar_indice

def oferta(cod_disc, nome, turmas, pres=3):
    return {"disciplinas": [{"codigo": cod_disc, "nome": nome, "aulas_semanais_presenciais": pres,
            "aulas_semanais_assincronas": 0, "horas_semestrais_extensionistas": 0,
            "turmas": [{"codigo": t} for t in turmas]}]}

def test_mesma_disciplina_em_dois_cursos_vira_uma_linha():
    idx, avisos = gerar_indice({"236": oferta("ICSHX0", "Acessibilidade", ["S73"]),
                                "235": oferta("ICSHX0", "Acessibilidade", ["S73", "S74"])}, "2026-2", "2026-12-18")
    assert idx["disciplinas"] == [{"codigo": "ICSHX0", "nome": "Acessibilidade", "aulas_semanais_presenciais": 3,
        "aulas_semanais_assincronas": 0, "horas_semestrais_extensionistas": 0,
        "cursos": ["235", "236"], "turmas": ["S73", "S74"]}]
    assert avisos == []

def test_divergencia_de_aulas_avisa_e_fica_com_o_menor_curso():
    idx, avisos = gerar_indice({"236": oferta("X1", "A", ["S1"], pres=4), "235": oferta("X1", "A", ["S1"], pres=2)},
                               "2026-2", "2026-12-18")
    assert idx["disciplinas"][0]["aulas_semanais_presenciais"] == 2
    assert len(avisos) == 1 and "X1" in avisos[0]

def test_curso_sem_turma_nao_quebra():
    idx, _ = gerar_indice({"999": {"disciplinas": []}}, "2026-2", "2026-12-18")
    assert idx["disciplinas"] == []
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `python -m pytest tools/tests/test_gerar_indice_campus.py -q`
Expected: FAIL com `ModuleNotFoundError`.

- [ ] **Step 3: Implementar `gerar_indice` e a CLI**

- [ ] **Step 4: Rodar e ver passar**

Run: `python -m pytest tools/tests -q`
Expected: todos passam.

- [ ] **Step 5: Commit**

```bash
git add tools/gerar_indice_campus.py tools/tests/test_gerar_indice_campus.py
git commit -m "feat(tools): índice das disciplinas ofertadas no câmpus (TASK-80)"
```

### Task 4: Publicação de uma rodada inteira

**Files:**
- Modify: `tools/parse_turmas_html.py` (acrescentar `publicar_rodada` e a CLI)
- Test: `tools/tests/test_publicar_rodada.py`

**Interfaces:**
- Consumes: `ler_html` (Task 1), `validar_estrutura` e `conferir_cobertura` (Task 2), `gerar_indice` (Task 3).
- Produces: `publicar_rodada(rodada: Path, semestre: str, destino: Path) -> list[str]`. `rodada` é a pasta `<AAAA-MM-DD>` com `cursos.json` e os `<código>.html`. Devolve a lista de erros. Com a lista vazia, `destino` passa a ter exatamente os `<código>.json`, o `cursos.json` copiado e o `indice.json`, e nada mais. Com qualquer erro, `destino` fica intacto.
- `cursos.json` da rodada: `[{"codigo": "236", "nome": "Bacharelado Em Sistemas De Informação [Semestral]"}]`, gravado pelo coletor (Task 5).
- Erros que bloqueiam: código de `cursos.json` sem HTML, HTML que o leitor recusa, erro de estrutura e erro de cobertura. `coletado_em` sai do nome da pasta da rodada.
- Ordem segura: gerar tudo numa pasta temporária ao lado de `destino`, validar e só então trocar.
- CLI: `python tools/parse_turmas_html.py --rodada <pasta> --semestre 2026-2 [--destino data/ofertas/curitiba/2026-2]`. Sem `--destino`, usa `data/ofertas/curitiba/<semestre>` a partir da raiz do repo. Imprime um resumo por curso (disciplinas, turmas, horários) e `ERROS: N`, e sai com 1 se houver erro.

- [ ] **Step 1: Escrever os testes que falham**

```python
import json, shutil
from pathlib import Path
from parse_turmas_html import publicar_rodada

FIX = Path(__file__).parent / "fixtures" / "turmas_exemplo.html"

def montar_rodada(tmp_path, codigos, com_html):
    r = tmp_path / "2026-2" / "2026-12-18"
    r.mkdir(parents=True)
    (r / "cursos.json").write_text(json.dumps([{"codigo": c, "nome": f"Curso {c}"} for c in codigos]), encoding="utf-8")
    for c in com_html:
        shutil.copy(FIX, r / f"{c}.html")
    return r

def test_rodada_completa_publica(tmp_path):
    r = montar_rodada(tmp_path, ["236", "235"], ["236", "235"])
    destino = tmp_path / "data"
    assert publicar_rodada(r, "2026-2", destino) == []
    assert sorted(p.name for p in destino.iterdir()) == ["235.json", "236.json", "cursos.json", "indice.json"]
    assert json.loads((destino / "236.json").read_text(encoding="utf-8"))["coletado_em"] == "2026-12-18"

def test_curso_faltando_nao_toca_no_destino(tmp_path):
    r = montar_rodada(tmp_path, ["236", "235"], ["236"])
    destino = tmp_path / "data"
    destino.mkdir()
    (destino / "antigo.json").write_text("{}", encoding="utf-8")
    erros = publicar_rodada(r, "2026-2", destino)
    assert any("235" in e for e in erros)
    assert [p.name for p in destino.iterdir()] == ["antigo.json"]

def test_republicar_remove_curso_que_saiu(tmp_path):
    destino = tmp_path / "data"
    destino.mkdir()
    (destino / "111.json").write_text("{}", encoding="utf-8")
    r = montar_rodada(tmp_path, ["236"], ["236"])
    assert publicar_rodada(r, "2026-2", destino) == []
    assert not (destino / "111.json").exists()
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `python -m pytest tools/tests/test_publicar_rodada.py -q`
Expected: FAIL com `ImportError: cannot import name 'publicar_rodada'`.

- [ ] **Step 3: Implementar `publicar_rodada` e a CLI**

- [ ] **Step 4: Rodar e ver passar**

Run: `python -m pytest tools/tests -q`
Expected: todos passam.

- [ ] **Step 5: Commit**

```bash
git add tools/parse_turmas_html.py tools/tests/test_publicar_rodada.py
git commit -m "feat(tools): publica uma rodada de Turmas Abertas só se estiver completa e válida (TASK-80)"
```

### Task 5: Coletor com o navegador logado

**Files:**
- Create: `tools/coletar_turmas_campus.py`
- Test: `tools/tests/test_coletar_turmas_campus.py`

**Interfaces:**
- Consumes: `no_acervo` de `tools/material.py`, `decodificar` (Task 1).
- Produces, funções puras e testadas:
  - `ler_combo_cursos(html: str) -> list[dict]`, que lê os `<option value="N">Nome</option>` e ignora opção de valor vazio. Devolve `[{"codigo": "236", "nome": "..."}]`.
  - `url_do_iframe(html: str) -> str`, que acha o `src` do iframe que aponta para `pcExibirTurmas` e devolve a URL absoluta. Levanta `ErroColeta` se não achar.
  - `parece_login(url: str, html: str) -> bool`, verdadeiro quando a URL final contém `/login` ou a página não tem `Turmas Abertas`.
  - `pasta_da_rodada(raiz: Path, semestre: str, data: str) -> Path`, que devolve `raiz / "Turmas Abertas HTML" / semestre / data`.
  - `faltantes(pasta: Path, codigos: list[str]) -> list[str]`.
- Produces, casca não testada por pytest: `main()`. Argumentos `--semestre 2026-2` (pode repetir) e `--pausa 1.5`. Base `https://sistemas2.utfpr.edu.br/dpls/sistema/`. Abre `aluno01/mplistahorario.inicioAluno` num Chromium visível de contexto não persistente e espera, sem tempo limite fixo, até a página da tela carregar fora de `/login`. Depois usa `context.request` (mesmo cookie, que nunca sai do contexto) para `POST aluno01/mpListaHorario.pcComboCurso` com `p_unidcodnr=1`, grava `cursos.json` na rodada e, para cada curso que `faltantes` apontar, faz `POST aluno01/mpListaHorario.pcMostrarHTML` com `p_turmanonr`, `p_turmperanonr`, `p_curscodnr` e `p_unidcodnr=1`, segue `url_do_iframe` e grava os bytes da resposta em `<código>.html`. Pausa entre toda chamada. Resposta que não é 200 ou em que `parece_login` é verdadeiro para a coleta com a mensagem do curso em que parou, sem gravar o arquivo.
- Sem `OASIS_MATERIAL`, encerra com a mensagem de `material.py`.

- [ ] **Step 1: Escrever os testes que falham**

```python
from pathlib import Path
import pytest
from coletar_turmas_campus import ler_combo_cursos, url_do_iframe, parece_login, pasta_da_rodada, faltantes, ErroColeta

def test_combo():
    html = '<select><option value="">Selecione</option><option value="236">Bacharelado Em Sistemas De Informação [Semestral]</option><option value="213">Bacharelado Em Design [Semestral]</option></select>'
    assert ler_combo_cursos(html) == [{"codigo": "236", "nome": "Bacharelado Em Sistemas De Informação [Semestral]"},
                                      {"codigo": "213", "nome": "Bacharelado Em Design [Semestral]"}]

def test_iframe():
    html = '<iframe src="mpListaHorario.pcExibirTurmas?p_arquivoNomeVc=' + "a" * 32 + '"></iframe>'
    assert url_do_iframe(html) == "https://sistemas2.utfpr.edu.br/dpls/sistema/aluno01/mpListaHorario.pcExibirTurmas?p_arquivoNomeVc=" + "a" * 32

def test_iframe_ausente():
    with pytest.raises(ErroColeta):
        url_do_iframe("<html>erro</html>")

def test_login_detectado():
    assert parece_login("https://sistemas2.utfpr.edu.br/login?x=1", "<html></html>")
    assert parece_login("https://sistemas2.utfpr.edu.br/dpls/x", "<html>Entrar</html>")
    assert not parece_login("https://sistemas2.utfpr.edu.br/dpls/x", "<td>Turmas Abertas <br/>")

def test_rodada_e_faltantes(tmp_path):
    p = pasta_da_rodada(tmp_path, "2026-2", "2026-12-18")
    assert p == tmp_path / "Turmas Abertas HTML" / "2026-2" / "2026-12-18"
    p.mkdir(parents=True)
    (p / "236.html").write_bytes(b"x")
    assert faltantes(p, ["236", "213"]) == ["213"]
```

O `src` do iframe pode vir relativo ou absoluto. Na primeira coleta real (Task 6), conferir o formato verdadeiro e ajustar o teste se for diferente.

- [ ] **Step 2: Rodar e ver falhar**

Run: `python -m pytest tools/tests/test_coletar_turmas_campus.py -q`
Expected: FAIL com `ModuleNotFoundError`.

- [ ] **Step 3: Implementar as funções puras e `main()`**

Importar `playwright` só dentro de `main()`, para os testes rodarem sem ele instalado.

- [ ] **Step 4: Rodar e ver passar**

Run: `python -m pytest tools/tests -q`
Expected: todos passam.

- [ ] **Step 5: Commit**

```bash
git add tools/coletar_turmas_campus.py tools/tests/test_coletar_turmas_campus.py
git commit -m "feat(tools): coletor de Turmas Abertas pelo navegador logado (TASK-80)"
```

### Task 6: Primeira rodada com o dono, conferência e publicação

Esta task precisa do dono em três momentos. Parar e pedir em cada um.

**Files:**
- Create: `data/ofertas/curitiba/2026-2/**`, `data/ofertas/curitiba/2026-1/**` (gerados por `publicar_rodada`)
- Create: `docs/pesquisa/conferencia-turmas-html.md`
- Modify: `tools/tests/test_coletar_turmas_campus.py` (só se o formato real do iframe ou do combo for outro)
- Modify: `Tasks.md` (só o bloco da TASK-80)

- [x] **Step 1: Pedir ao dono o aval para instalar o Playwright**

Comandos a mostrar, que só rodam depois do sim:
`python -m pip install playwright` e `python -m playwright install chromium`.

- [x] **Step 2: Rodar o coletor com o dono**

Run: `python tools/coletar_turmas_campus.py --semestre 2026-2 --semestre 2026-1`
O dono faz o login na janela que abrir. Expected: `cursos.json` e um HTML por código nas duas pastas de rodada, e a mensagem final sem curso faltando. No mesmo momento, pedir ao dono que baixe no Portal o PDF de Turmas Abertas de 2026/2 da BSI e o da 978 e diga onde salvou.

- [x] **Step 3: Conferir os dois leitores sobre o mesmo retrato**

Para BSI e 978, gerar o JSON do PDF numa pasta temporária fora do repositório (`python tools/parse_turmas_pdf.py <pdf> 2026-2 <scratchpad>/<curso>-pdf.json`) e rodar `python tools/validate_turmas_html.py <html> <json do html> --pdf <json do pdf>`. Expected: `ERROS: 0` na cobertura. Cada diferença com o PDF precisa de causa achada no texto cru das duas fontes. Diferença que for erro do leitor de HTML volta para a Task 1 com um teste novo. Registrar as diferenças e as causas em `docs/pesquisa/conferencia-turmas-html.md`.

- [x] **Step 4: Publicar as duas rodadas**

Run: `python tools/parse_turmas_html.py --rodada "<OASIS_MATERIAL>/Turmas Abertas HTML/2026-2/<data>" --semestre 2026-2` e o mesmo para 2026-1.
Expected: `ERROS: 0` nas duas. Conferir que `data/ofertas/curitiba/2026-2/` tem um JSON por código de `cursos.json`, mais `cursos.json` e `indice.json`.

- [x] **Step 5: Medir e registrar**

Medir o tamanho do `indice.json` e da soma dos arquivos de cada semestre, em bytes crus e comprimidos com `gzip.compress` do Python. Anotar no bloco da TASK-80 em `Tasks.md`, junto com o número de cursos, disciplinas e turmas por semestre, e mudar o status para Em Revisão.

- [x] **Step 6: Rodar a suíte inteira**

Run: `python -m pytest tools/tests -q`, `npm test -- --run` e `npm run build`
Expected: tudo verde. A suíte do app não muda, porque nada em `src/` lê a pasta nova.

- [x] **Step 7: Commit**

```bash
git add data/ofertas/curitiba docs/pesquisa/conferencia-turmas-html.md Tasks.md
git commit -m "feat(dados): Turmas Abertas de todos os cursos de Curitiba em 2026/1 e 2026/2 (TASK-80)"
```

- [ ] **Step 8: Relatar ao dono**

O que foi coletado, o resultado da conferência, os tamanhos medidos e o que ficou para a segunda etapa (carregar o índice no app e corrigir a eletiva presumida). Não enviar ao sandbox sem ordem.
