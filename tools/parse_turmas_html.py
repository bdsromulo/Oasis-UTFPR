# -*- coding: utf-8 -*-
"""Leitor do HTML de Turmas Abertas do Portal do Aluno (TASK-80).

Converte a página "Turmas Abertas" de um curso, salva do Portal, no mesmo JSON que
`parse_turmas_pdf.py` produz, com três campos a mais (`codigo_curso`, `gerado_em`,
`coletado_em`) no arquivo e um (`professores`) em cada turma.

Uso, para publicar uma rodada inteira de coleta (Task 4):
    python tools/parse_turmas_html.py --rodada "<OASIS_MATERIAL>/Turmas Abertas HTML/2026-2/<AAAA-MM-DD>" --semestre 2026-2
A rodada só é publicada se todos os cursos de `cursos.json` tiverem HTML, se o leitor
aceitar cada página e se estrutura e cobertura derem 0 erros. Ver `publicar_rodada`.

Estrutura da página, conferida nos cinco HTML de 2026/2 dos cursos do Oásis:
  - título em `td.titulo`: "Turmas Abertas / 2º Semestre de 2026 / Disciplinas da
    Matriz do Curso / SIST DE INFORMAÇÃO", com `<br/>` entre as partes;
  - "Arquivo gerado em 13/11/2026 18:20:56" num `td.ml` logo abaixo;
  - cada disciplina abre com `td.t` (colspan 11), com `<b>CÓDIGO - Nome</b>` e
    "(P Aulas semanais presenciais, A Aulas semanais assíncronas, E horas
    semestrais extensionistas)". Os números aceitam sinal negativo e vírgula
    decimal, inclusive sem dígito antes da vírgula (CSX41 traz ",2666...");
  - depois vem uma linha de títulos e uma linha por turma com 10 `td`, na ordem
    turma, enquadramento, vagas totais, vagas de calouros, reserva, prioridade,
    coluna vazia, horários, professores e optativa;
  - a página termina em `<p align="right">fim</p>`. Conferir esse marcador é papel
    do validador de cobertura (Task 2), não deste leitor.

Diferenças em relação ao PDF, registradas para não virarem surpresa:
  - o HTML não repete horário por professor (a repetição da regra R2 é do PDF).
    Quando a própria fonte repete um horário, como 3N2(CQ-009B) duas vezes na
    turma S01 de ELT7DG em 2026/2, a repetição é preservada, igual ao JSON do PDF;
  - os números do cabeçalho saem com a precisão publicada. O leitor de PDF
    arredonda para duas casas (1,7333... vira 1.73);
  - valor publicado é preservado. Aulas presenciais negativas (regra R8, 978)
    ficam como vieram.

Outros câmpus (TASK-96, coleta de 21/12/2026):
  - código de disciplina com 9 caracteres. DPR01MEIU (Design de Soluções para
    Problemas Reais), extensionista de Apucarana, aparece em 7 cursos nos quatro
    semestres, com "-4 Aulas semanais presenciais" e horários repetidos como
    5T2(H003) duas vezes. O leitor aceita códigos de 3 a 12 caracteres, porque
    Campo Mourão tem PROJETOS00H (Gestão de Projetos), com 11;
  - código com espaço. TCC II (Trabalho de Conclusão de Curso II), curso 31 de
    Campo Mourão, vem assim no HTML. O espaço é aceito só entre letras ou dígitos;
  - a sede sai dos asteriscos da sala, que só têm sentido em Curitiba. Fora dela
    toda sala sai como "Centro", e o app não mostra sede para esses câmpus.

Token de horário que o leitor não reconhece levanta `ErroLeitura` com o token no
texto. Nada é descartado em silêncio.

Só biblioteca padrão. O Portal responde em ISO-8859-1, e o texto é decodificado
pelo `charset` declarado na página, nunca supondo UTF-8.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import tempfile
from html.parser import HTMLParser
from pathlib import Path

RAIZ_REPO = Path(__file__).resolve().parent.parent
FONTE ="Turmas Abertas - Portal do Aluno (HTML)"

SEDES = {"": "Centro", "*": "Ecoville", "**": "Neoville"}

RE_CHARSET = re.compile(rb"""<meta[^>]+charset\s*=\s*["']?([A-Za-z0-9_\-]+)""", re.I)
RE_SEMESTRE = re.compile(r"(\d)\s*º\s*Semestre de (\d{4})")
RE_GERADO = re.compile(r"Arquivo gerado em (\d{2})/(\d{2})/(\d{4}) (\d{2}):(\d{2}):(\d{2})")
RE_HORARIO = re.compile(r"^([2-7])([MTN])(\d)(?:\((\*{0,2})([^)]*)\))?$")
NUM = r"(-?\d*(?:,\d+)?)"
RE_CARGA = re.compile(
    rf"\(\s*{NUM} Aulas semanais presenciais,\s*{NUM} Aulas semanais ass[ií]ncronas,"
    rf"\s*{NUM} horas semestrais extensionistas\s*\)"
)
# 3 a 12 caracteres, com espaço só no meio (TCC II e PROJETOS00H, Campo Mourão).
RE_DISCIPLINA = re.compile(r"^\s*([A-Z0-9][A-Z0-9 ]{1,10}[A-Z0-9])\s+-\s+(.+?)\s*$")
RE_PRIORIDADE = re.compile(r"^(\d+)\s+-\s+(.+)$")

COLUNAS_TURMA = 10


class ErroLeitura(Exception):
    """A página não pôde ser convertida. A mensagem diz o que e onde."""


# ---------------------------------------------------------------------------
# Decodificação e árvore mínima de tabela
# ---------------------------------------------------------------------------

def decodificar(conteudo: bytes) -> str:
    """Decodifica pelo `charset` do `<meta>`. Sem declaração, usa ISO-8859-1."""
    m = RE_CHARSET.search(conteudo[:4096])
    charset = m.group(1).decode("ascii").lower() if m else "iso-8859-1"
    try:
        return conteudo.decode(charset)
    except LookupError as e:
        raise ErroLeitura(f"charset desconhecido na página: {charset}") from e
    except UnicodeDecodeError as e:
        raise ErroLeitura(f"a página não decodifica como {charset}: {e}") from e


class _Celula:
    __slots__ = ("classe", "titulo", "partes", "negrito")

    def __init__(self, classe: str, titulo: str | None):
        self.classe = classe
        self.titulo = titulo
        self.partes: list[str] = [""]  # texto quebrado a cada <br/>
        self.negrito: list[str] = []

    def linhas(self) -> list[str]:
        """Pedaços entre `<br/>`, com espaços normalizados e vazios removidos."""
        return [s for s in (_limpar(p) for p in self.partes) if s]

    def texto(self) -> str:
        return " ".join(self.linhas())


class _Leitor(HTMLParser):
    """Junta as células `<td>` por linha `<tr>`, guardando classe, `title`,
    texto partido nos `<br/>` e o texto em negrito."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.linhas: list[list[_Celula]] = []
        self._linha: list[_Celula] | None = None
        self._celula: _Celula | None = None
        self._em_negrito = False

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self._linha = []
            self.linhas.append(self._linha)
        elif tag == "td":
            a = dict(attrs)
            self._celula = _Celula(a.get("class") or "", a.get("title"))
            if self._linha is None:
                self._linha = []
                self.linhas.append(self._linha)
            self._linha.append(self._celula)
        elif tag == "br" and self._celula is not None:
            self._celula.partes.append("")
        elif tag == "b" and self._celula is not None:
            self._em_negrito = True
            self._celula.negrito.append("")

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        if tag == "td":
            self._celula = None
            self._em_negrito = False
        elif tag == "tr":
            self._linha = None
            self._celula = None
        elif tag == "b":
            self._em_negrito = False

    def handle_data(self, data):
        if self._celula is None:
            return
        self._celula.partes[-1] += data
        if self._em_negrito:
            self._celula.negrito[-1] += data


def _limpar(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("\xa0", " ")).strip()


# ---------------------------------------------------------------------------
# Campos
# ---------------------------------------------------------------------------

def _numero(s: str, contexto: str) -> int | float:
    """'1,7333' -> 1.7333, ',2666' -> 0.2666, '-1' -> -1, '' -> erro."""
    bruto = s.replace(",", ".")
    if bruto in ("", "-", ".", "-."):
        raise ErroLeitura(f"número vazio no cabeçalho de {contexto}")
    if bruto.startswith("-."):
        bruto = "-0" + bruto[1:]
    elif bruto.startswith("."):
        bruto = "0" + bruto
    valor = float(bruto)
    return int(valor) if "." not in bruto else valor


def _inteiro(s: str, campo: str, contexto: str) -> int:
    try:
        return int(s)
    except ValueError as e:
        raise ErroLeitura(f"{campo} não é número em {contexto}: {s!r}") from e


def _horarios(texto: str, contexto: str) -> list[dict]:
    if not texto:
        return []
    saida = []
    for token in (t.strip() for t in texto.split(" - ")):
        m = RE_HORARIO.match(token)
        if not m:
            raise ErroLeitura(f"horário não reconhecido em {contexto}: {token!r}")
        estrelas, sala = m.group(4) or "", (m.group(5) or "").strip()
        saida.append({
            "dia": int(m.group(1)),
            "turno": m.group(2),
            "aula": int(m.group(3)),
            "sala": sala or None,
            "sede": SEDES[estrelas],
        })
    return saida


def _prioridades(linhas: list[str], contexto: str) -> list[dict]:
    saida = []
    for item in linhas:
        m = RE_PRIORIDADE.match(item)
        if not m:
            raise ErroLeitura(f"prioridade não reconhecida em {contexto}: {item!r}")
        saida.append({"ordem": int(m.group(1)), "curso": m.group(2)})
    return saida


def _optativa(linhas: list[str], contexto: str) -> list[str]:
    if linhas in ([], ["Não"]):
        return []
    matrizes = []
    for item in linhas:
        m = re.fullmatch(r"Matriz:\s*(\d+)", item)
        if not m:
            raise ErroLeitura(f"coluna Optativa não reconhecida em {contexto}: {item!r}")
        matrizes.append(m.group(1))
    return matrizes


def _turma(celulas: list[_Celula], disciplina: str) -> dict:
    cod = celulas[0].texto()
    ctx = f"{disciplina} turma {cod or '?'}"
    if not cod:
        raise ErroLeitura(f"turma sem código em {disciplina}")
    professores = celulas[8].linhas()
    matrizes = _optativa(celulas[9].linhas(), ctx)
    return {
        "codigo": cod,
        "enquadramento": celulas[1].texto(),
        "vagas_total": _inteiro(celulas[2].texto(), "vagas totais", ctx),
        "vagas_calouros": _inteiro(celulas[3].texto(), "vagas de calouros", ctx),
        "reserva": celulas[4].texto(),
        "prioridade_cursos": _prioridades(celulas[5].linhas(), ctx),
        "horarios": _horarios(celulas[7].texto(), ctx),
        "professores_raw": " ".join(professores),
        "professores": professores,
        "optativa_matrizes": matrizes,
        "optativa": bool(matrizes),
    }


# ---------------------------------------------------------------------------
# Entrada pública
# ---------------------------------------------------------------------------

def ler_html(conteudo: bytes, semestre: str, codigo_curso: str, coletado_em: str) -> dict:
    """Converte o HTML de Turmas Abertas de um curso no JSON de turmas do Oásis.

    `semestre` no formato "2026-2". É conferido contra o título da página, e a
    divergência é erro, para que um HTML de outro semestre nunca caia na pasta errada.
    """
    if not re.fullmatch(r"\d{4}-[12]", semestre):
        raise ErroLeitura(f"semestre fora do formato AAAA-S: {semestre!r}")

    leitor = _Leitor()
    leitor.feed(decodificar(conteudo))
    leitor.close()
    linhas = [ln for ln in leitor.linhas if ln]

    # Título e data de geração
    titulo = next(
        (c for ln in linhas for c in ln if c.classe == "titulo" and "Turmas Abertas" in c.texto()),
        None,
    )
    if titulo is None:
        raise ErroLeitura("página sem o título de Turmas Abertas (sessão caída ou página errada?)")
    partes = titulo.linhas()
    m = RE_SEMESTRE.search(titulo.texto())
    if not m:
        raise ErroLeitura(f"semestre não encontrado no título: {titulo.texto()!r}")
    semestre_pagina = f"{m.group(2)}-{m.group(1)}"
    if semestre_pagina != semestre:
        raise ErroLeitura(
            f"semestre pedido {semestre} difere do semestre da página {semestre_pagina}"
        )
    curso = partes[-1] if partes else ""
    if not curso or "Semestre" in curso or "Disciplinas" in curso:
        raise ErroLeitura(f"nome do curso não encontrado no título: {titulo.texto()!r}")

    gerado_em = None
    for ln in linhas:
        for c in ln:
            mg = RE_GERADO.search(c.texto())
            if mg:
                d, mes, a, h, mi, s = mg.groups()
                gerado_em = f"{a}-{mes}-{d}T{h}:{mi}:{s}"
                break
        if gerado_em:
            break
    if gerado_em is None:
        raise ErroLeitura("linha 'Arquivo gerado em' não encontrada")

    # Disciplinas e turmas
    disciplinas: list[dict] = []
    atual: dict | None = None
    for ln in linhas:
        primeira = ln[0]
        if primeira.classe == "t":
            negrito = _limpar(" ".join(primeira.negrito))
            md = RE_DISCIPLINA.match(negrito)
            if not md:
                raise ErroLeitura(f"cabeçalho de disciplina não reconhecido: {negrito!r}")
            codigo, nome = md.groups()
            mc = RE_CARGA.search(primeira.texto())
            if not mc:
                raise ErroLeitura(f"carga horária não reconhecida no cabeçalho de {codigo}")
            atual = {
                "codigo": codigo,
                "nome": nome,
                "aulas_semanais_presenciais": _numero(mc.group(1), codigo),
                "aulas_semanais_assincronas": _numero(mc.group(2), codigo),
                "horas_semestrais_extensionistas": _numero(mc.group(3), codigo),
                "turmas": [],
            }
            disciplinas.append(atual)
        elif primeira.classe == "bl" and primeira.texto() == "Turma":
            continue  # linha de títulos da tabela
        elif primeira.classe == "sl":
            if atual is None:
                raise ErroLeitura(f"turma {primeira.texto()!r} antes de qualquer disciplina")
            if len(ln) != COLUNAS_TURMA:
                raise ErroLeitura(
                    f"turma {primeira.texto()!r} de {atual['codigo']} com {len(ln)} colunas,"
                    f" esperado {COLUNAS_TURMA}"
                )
            atual["turmas"].append(_turma(ln, atual["codigo"]))
        elif atual is not None or len(ln) == COLUNAS_TURMA:
            # Depois do cabeçalho da página só existem as três linhas acima. Se o Portal
            # trocar a classe de uma delas, a turma sumiria calada.
            raise ErroLeitura(
                f"linha não reconhecida (classe {primeira.classe!r}, {len(ln)} colunas)"
                f" depois de {atual['codigo'] if atual else 'nenhuma disciplina'}:"
                f" {primeira.texto()[:60]!r}"
            )

    # Página sem disciplina é legítima. Curso sem turma no semestre vira lista vazia
    # (desenho da TASK-80, §6.1). O título já foi conferido acima, então uma página de
    # login ou de erro não chega aqui, e o marcador `fim` é cobrado pela cobertura.
    vazias =[d["codigo"] for d in disciplinas if not d["turmas"]]
    if vazias:
        raise ErroLeitura(f"disciplina sem turma: {', '.join(vazias)}")

    return {
        "curso": curso,
        "codigo_curso": codigo_curso,
        "semestre": semestre,
        "fonte": FONTE,
        "gerado_em": gerado_em,
        "coletado_em": coletado_em,
        "disciplinas": disciplinas,
    }


# ---------------------------------------------------------------------------
# Publicação de uma rodada inteira (Task 4)
# ---------------------------------------------------------------------------

RE_DATA_RODADA = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _nome_comparavel(nome: str) -> str:
    """'0236 - Sist De Informação' e 'SIST DE INFORMAÇÃO' viram o mesmo texto."""
    return _limpar(re.sub(r"^\s*\d+\s*-\s*", "", nome)).casefold()


def _cursos_da_rodada(rodada: Path) -> tuple[list[dict], list[str]]:
    caminho = rodada / "cursos.json"
    try:
        cursos = json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        return [], [f"cursos.json ilegível em {rodada}: {e}"]
    if not isinstance(cursos, list) or not cursos:
        return [], [f"cursos.json vazio ou fora do formato em {rodada}"]
    erros, vistos = [], set()
    for item in cursos:
        codigo = str(item.get("codigo", "")).strip() if isinstance(item, dict) else ""
        if not codigo:
            erros.append(f"cursos.json com item sem código: {item!r}")
        elif codigo in vistos:
            erros.append(f"cursos.json repete o curso {codigo}")
        elif not _nome_comparavel(str(item.get("nome") or "")):
            erros.append(f"cursos.json com o curso {codigo} sem nome")
        vistos.add(codigo)
    return cursos, erros


def publicar_rodada(
    rodada: Path,
    semestre: str,
    destino: Path,
    avisos: list[str] | None = None,
    salas_simultaneas: bool = False,
) -> list[str]:
    """Converte, valida e publica uma rodada de coleta inteira, ou nada.

    `rodada` é a pasta `<AAAA-MM-DD>` com `cursos.json` e um `<código>.html` por curso.
    Com a lista de erros vazia, `destino` passa a ter exatamente os `<código>.json`, o
    `cursos.json` copiado e o `indice.json`. Com qualquer erro, `destino` fica intacto.
    Tudo é gerado numa pasta temporária ao lado de `destino` e só troca no fim.
    O nome do curso no título de cada página precisa ser o do combo em `cursos.json`.
    Se `avisos` vier, recebe as divergências entre cursos achadas ao montar o índice.
    `salas_simultaneas` vai para `validar_estrutura` (outros câmpus, TASK-96).
    """
    # Importados aqui porque validate_turmas_html importa este módulo.
    from gerar_indice_campus import (
        gerar_indice,
        gerar_turmas,
        gravar_json,
        ler_nomes_dos_cursos,
        serializar_turmas,
    )
    from validate_turmas_estrutura import validar_estrutura
    from validate_turmas_html import conferir_cobertura

    rodada, destino = Path(rodada), Path(destino)
    coletado_em = rodada.name
    if not RE_DATA_RODADA.match(coletado_em):
        return [f"a pasta da rodada precisa ter a data da coleta no nome (AAAA-MM-DD): {rodada}"]

    cursos, erros = _cursos_da_rodada(rodada)
    if erros or not cursos:
        return erros

    ofertas: dict[str, dict] = {}
    for item in cursos:
        codigo = str(item["codigo"]).strip()
        html = rodada / f"{codigo}.html"
        if not html.exists():
            erros.append(f"curso {codigo}: falta {html.name} na rodada")
            continue
        bruto = html.read_bytes()
        try:
            dados = ler_html(bruto, semestre, codigo, coletado_em)
        except ErroLeitura as e:
            erros.append(f"curso {codigo}: {e}")
            continue
        if _nome_comparavel(dados["curso"]) != _nome_comparavel(item["nome"]):
            erros.append(
                f"curso {codigo}: a página é de {dados['curso']!r} e o combo diz {item['nome']!r}"
            )
        erros += [f"curso {codigo}: estrutura: {e}" for e in validar_estrutura(dados, salas_simultaneas)[0]]
        erros += [
            f"curso {codigo}: cobertura: {e}"
            for e in conferir_cobertura(decodificar(bruto), dados)
        ]
        ofertas[codigo] = dados

    if erros:
        return erros

    indice, avisos_indice = gerar_indice(ofertas, semestre, coletado_em)
    if avisos is not None:
        avisos += avisos_indice
    destino.parent.mkdir(parents=True, exist_ok=True)
    temporaria = Path(tempfile.mkdtemp(prefix=f".{destino.name}-novo-", dir=destino.parent))
    antiga = destino.parent / f".{destino.name}-antigo"
    try:
        for codigo, dados in ofertas.items():
            gravar_json(temporaria / f"{codigo}.json", dados)
        shutil.copyfile(rodada / "cursos.json", temporaria / "cursos.json")
        gravar_json(temporaria / "indice.json", indice)
        turmas, _ = gerar_turmas(
            ofertas, semestre, coletado_em, ler_nomes_dos_cursos(temporaria)
        )
        (temporaria / "turmas.json").write_text(serializar_turmas(turmas), encoding="utf-8")

        if antiga.exists():
            shutil.rmtree(antiga)
        if destino.exists():
            destino.rename(antiga)
        temporaria.rename(destino)
    except Exception:
        if not destino.exists() and antiga.exists():
            antiga.rename(destino)
        raise
    finally:
        if temporaria.exists():
            shutil.rmtree(temporaria)
    if antiga.exists():
        shutil.rmtree(antiga)
    return []


def main(argv: list[str] | None = None) -> int:
    """CLI da publicação: converte e publica uma rodada inteira."""
    ap = argparse.ArgumentParser(
        description="Publica uma rodada de Turmas Abertas (HTML) em data/ofertas/curitiba."
    )
    ap.add_argument("--rodada", type=Path, required=True, help="pasta <AAAA-MM-DD> da coleta")
    ap.add_argument("--semestre", required=True, help="ex.: 2026-2")
    ap.add_argument("--destino", type=Path, help="padrão: data/ofertas/curitiba/<semestre>")
    args = ap.parse_args(argv)

    destino = args.destino or RAIZ_REPO / "data" / "ofertas" / "curitiba" / args.semestre
    avisos: list[str] = []
    erros = publicar_rodada(args.rodada, args.semestre, destino, avisos)
    if not erros:
        for arq in sorted(destino.glob("*.json")):
            if arq.name in ("cursos.json", "indice.json", "turmas.json"):
                continue
            dados = json.loads(arq.read_text(encoding="utf-8"))
            disc = dados["disciplinas"]
            turmas = sum(len(d["turmas"]) for d in disc)
            horarios = sum(len(t["horarios"]) for d in disc for t in d["turmas"])
            print(f"{arq.stem}: {len(disc)} disciplinas, {turmas} turmas, {horarios} horários")
        print(f"publicado em: {destino}")
        print(f"avisos: {len(avisos)}")
        for a in avisos:
            print("  ~", a)
    print(f"ERROS: {len(erros)}")
    for e in erros:
        print("  !!", e)
    return 1 if erros else 0


if __name__ == "__main__":
    raise SystemExit(main())
