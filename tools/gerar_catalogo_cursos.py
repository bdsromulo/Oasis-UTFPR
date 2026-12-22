# -*- coding: utf-8 -*-
"""Catálogo de cursos dos 13 câmpus para a página inicial (TASK-96).

Uso:
    python tools/gerar_catalogo_cursos.py [--conferir]

Junta duas fontes e grava ``data/catalogo/cursos.json``.

- ``data/catalogo/fonte-portal.json``, a lista pública de cursos por câmpus do Portal, de
  onde vem o nome por extenso. O código do curso só é único dentro do câmpus. Ela sai de
  ``acad00/mpGradeCorpoDocPortal.pcCarregaComboCurso``, que não pede login.
- ``data/ofertas/<câmpus>/<semestre>/``, as Turmas Abertas já publicadas, que dizem em
  quais semestres cada curso tem turma e trazem cursos que a lista pública não tem
  (o técnico integrado de Campo Mourão, por exemplo).

Regras:
  - num câmpus já coletado, curso sem turma em nenhum semestre fica fora e é listado na
    saída. Não há o que mostrar dele;
  - num câmpus ainda não coletado, todos os cursos entram com ``semestres`` vazio e o
    câmpus sai sem nenhum semestre. O site mostra isso com todas as letras;
  - ``semestres`` do câmpus são os já coletados, e os do curso, os que têm turma dele. A
    diferença importa na previsão, porque curso sem turma em 2026/1 é informação;
  - código de ``NAO_SAO_CURSOS`` fica fora, mesmo com turma. São os idiomas do CALEM.
    O mesmo vale para ``OCULTOS``, que diz o motivo de cada um;
  - curso coletado sem nome por extenso precisa de uma linha em ``NOMES``. Sem ela o
    script para, para o nome abreviado do Portal não chegar à tela sem ninguém ver.

``--conferir`` não grava. Sai com 1 se o arquivo do repositório estiver desatualizado.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from campus import CAMPI, Campus

RAIZ = Path(__file__).resolve().parent.parent
FONTE = RAIZ / "data" / "catalogo" / "fonte-portal.json"
OFERTAS = RAIZ / "data" / "ofertas"
SAIDA = RAIZ / "data" / "catalogo" / "cursos.json"

CONECTIVOS = {"a", "à", "ao", "com", "da", "das", "de", "do", "dos", "e", "em", "na", "no", "para"}

# Cursos coletados que a lista pública não traz, e correções de grafia da fonte.
NOMES: dict[tuple[str, str], str] = {
    ("campo-mourao", "59"): "Técnico Integrado em Informática para Internet",
    ("dois-vizinhos", "46"): "Tecnologia em Inteligência Artificial",
    # O Portal traz só três letras do polo. Os nomes são os do Edital 06/2024 da UTFPR EaD, item 3.5.
    ("ponta-grossa", "91"): "Licenciatura em Computação (EaD, polo Umuarama)",
    ("ponta-grossa", "94"): "Licenciatura em Computação (EaD, polo Siqueira Campos)",
    ("ponta-grossa", "95"): "Licenciatura em Computação (EaD, polo Telêmaco Borba)",
    ("ponta-grossa", "96"): "Licenciatura em Computação (EaD, polo Rio Negro)",
    ("ponta-grossa", "98"): "Licenciatura em Computação (EaD, polo Pontal do Paraná)",
    ("ponta-grossa", "99"): "Licenciatura em Computação (EaD, polo Paranaguá)",
    ("ponta-grossa", "100"): "Licenciatura em Computação (EaD, polo Palmeira)",
    ("ponta-grossa", "101"): "Licenciatura em Computação (EaD, polo Jacarezinho)",
    ("ponta-grossa", "102"): "Licenciatura em Computação (EaD, polo Foz do Iguaçu)",
    ("ponta-grossa", "103"): "Licenciatura em Computação (EaD, polo Ibaiti)",
    ("ponta-grossa", "104"): "Licenciatura em Computação (EaD, polo Congonhinhas)",
    ("ponta-grossa", "105"): "Licenciatura em Computação (EaD, polo Campo Largo)",
}

# O Portal dá código de curso às turmas de idioma do CALEM e às atividades extracurriculares.
# Elas aparecem no seletor de Turmas Abertas, mas ninguém se forma nelas e a lista pública de
# cursos não as traz. As turmas continuam em data/ofertas, só não viram opção na página inicial.
NAO_SAO_CURSOS: dict[tuple[str, str], str] = {
    ("apucarana", "20"): "Língua Inglesa",
    ("campo-mourao", "24"): "Inglês",
    ("cornelio-procopio", "12"): "Inglês",
    ("dois-vizinhos", "16"): "Inglês 1",
    ("dois-vizinhos", "42"): "Português para Estrangeiros",
    ("francisco-beltrao", "12"): "Inglês",
    ("francisco-beltrao", "16"): "Francês",
    ("guarapuava", "3"): "Inglês",
    ("medianeira", "109"): "Inglês",
    ("pato-branco", "231"): "Espanhol",
    ("pato-branco", "232"): "Inglês",
    ("pato-branco", "233"): "Atividades Extracurriculares",
    ("pato-branco", "235"): "Alemão",
    ("pato-branco", "239"): "Italiano",
    ("ponta-grossa", "71"): "Inglês Intensivo",
    ("ponta-grossa", "72"): "Francês Intensivo",
    ("toledo", "8"): "Língua Inglesa (Calem)",
    ("toledo", "41"): "Língua Alemã (Calem)",
    ("curitiba", "34"): "Alemão",
    ("curitiba", "36"): "Francês",
    ("curitiba", "37"): "Inglês",
    ("curitiba", "317"): "Português para Falantes de Outras Línguas",
}


# Cursos que o Portal lista e o Oásis não mostra, por decisão do dono.
OCULTOS: dict[tuple[str, str], str] = {
    # O site da UTFPR só reconhece o 63, Inteligência Artificial e Sistemas Autônomos. O 62 só
    # tem turmas de matérias gerais e parece cadastro antigo. Decidido em 22/12/2026.
    ("campo-mourao", "62"): "Tecnologia em Inteligência Artificial Aplicada",
}


class ErroCatalogo(Exception):
    """O catálogo não pode ser gerado. A mensagem diz por quê."""


def nome_do_curso(cru: str) -> str:
    """'Curso Superior De Tecnologia Em Radiologia [Semestral]' vira 'Tecnologia em Radiologia'.

    O regime semestral é o normal e some. O anual fica no nome, porque Pato Branco tem o
    mesmo curso nos dois regimes.
    """
    texto = re.sub(r"\s+", " ", cru).strip()
    anual = bool(re.search(r"\[Anual\]", texto, re.I))
    texto = re.sub(r"\s*\[[^\]]*\]\s*$", "", texto)
    texto = re.sub(r"^Curso Superior De Tecnologia ", "Tecnologia ", texto, flags=re.I)
    texto = re.sub(r"^Curso De ", "", texto, flags=re.I)
    palavras = texto.split(" ")
    texto = " ".join(
        p.lower() if i > 0 and p.lower() in CONECTIVOS else p for i, p in enumerate(palavras)
    )
    return f"{texto} (anual)" if anual else texto


def turmas_por_curso(pasta_campus: Path) -> dict[str, dict[str, int]]:
    """{código do curso: {semestre: número de turmas}} do que já foi publicado."""
    contagem: dict[str, dict[str, int]] = {}
    for pasta in sorted(p for p in pasta_campus.glob("*") if re.fullmatch(r"\d{4}-[12]", p.name)):
        for arquivo in sorted(pasta.glob("*.json")):
            if not arquivo.stem.isdigit():
                continue
            dados = json.loads(arquivo.read_text(encoding="utf-8"))
            total = sum(len(d["turmas"]) for d in dados["disciplinas"])
            contagem.setdefault(arquivo.stem, {})[pasta.name] = total
    return contagem


def montar_campus(
    campus: Campus, publicos: list[list[str]], contagem: dict[str, dict[str, int]]
) -> tuple[dict, list[str]]:
    """Entrada do câmpus no catálogo e os cursos deixados de fora por falta de turma."""
    nomes = {codigo: nome_do_curso(nome) for codigo, nome in publicos}
    coletados = sorted({s for semestres in contagem.values() for s in semestres})
    cursos, vazios = [], []
    for codigo in sorted({*nomes, *contagem}, key=int):
        if (campus.id, codigo) in NAO_SAO_CURSOS or (campus.id, codigo) in OCULTOS:
            continue
        semestres = sorted(s for s, n in contagem.get(codigo, {}).items() if n > 0)
        nome = NOMES.get((campus.id, codigo), nomes.get(codigo))
        if coletados and not semestres:
            vazios.append(f"{campus.sigla} {codigo} {nome or '(sem nome)'}")
            continue
        if not nome:
            raise ErroCatalogo(
                f"{campus.nome}, curso {codigo}: tem turmas e não está na lista pública. "
                "Acrescente o nome por extenso em NOMES."
            )
        cursos.append({"codigo": codigo, "nome": nome, "semestres": semestres})
    cursos.sort(key=lambda c: (_chave_nome(c["nome"]), int(c["codigo"])))
    return {"id": campus.id, "nome": campus.nome, "semestres": coletados, "cursos": cursos}, vazios


def _chave_nome(nome: str) -> str:
    import unicodedata

    sem_acento = unicodedata.normalize("NFD", nome.casefold())
    return "".join(c for c in sem_acento if not unicodedata.combining(c))


def montar_catalogo(fonte: dict[str, list[list[str]]], ofertas: Path) -> tuple[dict, list[str]]:
    faltam = [c.sigla for c in CAMPI if c.sigla not in fonte]
    sobram = [s for s in fonte if s not in {c.sigla for c in CAMPI}]
    if faltam or sobram:
        raise ErroCatalogo(f"siglas da fonte não batem com tools/campus.py: faltam {faltam}, sobram {sobram}")
    campi, vazios = [], []
    for campus in CAMPI:
        entrada, sem_turma = montar_campus(
            campus, fonte[campus.sigla], turmas_por_curso(ofertas / campus.id)
        )
        campi.append(entrada)
        vazios += sem_turma
    return {"campi": campi}, vazios


def serializar(catalogo: dict) -> str:
    """Um curso por linha, para o diff mostrar o que mudou."""
    linhas = ['{"campi": [']
    for i, campus in enumerate(catalogo["campi"]):
        cabeca = {k: v for k, v in campus.items() if k != "cursos"}
        linhas.append(" " + json.dumps(cabeca, ensure_ascii=False)[:-1] + ', "cursos": [')
        ultimo = len(campus["cursos"]) - 1
        for j, curso in enumerate(campus["cursos"]):
            linhas.append("  " + json.dumps(curso, ensure_ascii=False) + ("," if j < ultimo else ""))
        linhas.append(" ]}" + ("," if i < len(catalogo["campi"]) - 1 else ""))
    linhas.append("]}")
    return "\n".join(linhas) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Gera o catálogo de cursos da página inicial.")
    ap.add_argument("--conferir", action="store_true", help="não grava, só diz se está em dia")
    args = ap.parse_args(argv)

    try:
        catalogo, vazios = montar_catalogo(json.loads(FONTE.read_text(encoding="utf-8")), OFERTAS)
    except ErroCatalogo as e:
        print(f"ERRO: {e}")
        return 1
    texto = serializar(catalogo)

    for c in catalogo["campi"]:
        com_turma = sum(bool(x["semestres"]) for x in c["cursos"])
        print(f"{c['nome']}: {len(c['cursos'])} cursos, {com_turma} com turma")
    if vazios:
        print(f"fora do catálogo, sem turma em nenhum semestre: {len(vazios)}")
        for v in vazios:
            print("  ~", v)

    if args.conferir:
        em_dia = SAIDA.exists() and SAIDA.read_text(encoding="utf-8") == texto
        print("catálogo em dia" if em_dia else "ERRO: data/catalogo/cursos.json está desatualizado")
        return 0 if em_dia else 1
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(texto, encoding="utf-8", newline="\n")
    print(f"gravado em: {SAIDA}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
