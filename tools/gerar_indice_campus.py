# -*- coding: utf-8 -*-
"""Índice das disciplinas ofertadas no câmpus num semestre (TASK-80).

Uso:
    python tools/gerar_indice_campus.py data/ofertas/curitiba/2026-2

Lê os ``<código do curso>.json`` da pasta (saída de ``parse_turmas_html.py``) e grava
``indice.json`` nela, com uma linha por disciplina:

    {"semestre", "coletado_em", "disciplinas": [{"codigo", "nome",
      "aulas_semanais_presenciais", "aulas_semanais_assincronas",
      "horas_semestrais_extensionistas", "carga_horaria", "cursos": [...], "turmas": [...]}]}

A mesma disciplina aparece na relação de vários cursos. O índice junta tudo numa
linha, com os cursos em que ela aparece e as turmas sem repetição. É o que a tela de
inclusão e a carga da eletiva presumida vão consultar, sem precisar abrir a oferta de
cada curso.

Quando a mesma disciplina vem com nome ou aulas diferentes em cursos diferentes, o
índice fica com o valor do menor código de curso (comparado como número) e a
divergência vira aviso com os dois valores.

``carga_horaria`` é calculada, e não lida da fonte. Ver ``carga_horaria``.

Grava também ``turmas.json`` (TASK-78), com as turmas de todos os cursos do câmpus para
o modal "Turma de outro curso". Cada turma sai uma vez, com ``relacoes``, os códigos
dos cursos em cuja relação ela aparece, e ``cursos`` dá o nome de cada código. A turma
guarda só o que a tela usa. Reserva e prioridade ficam de fora, porque na inclusão elas
não valem. O arquivo é compacto, porque só o app o lê. Ver ``gerar_turmas``.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

CAMPOS = (
    "nome",
    "aulas_semanais_presenciais",
    "aulas_semanais_assincronas",
    "horas_semestrais_extensionistas",
)
ARQUIVOS_DA_PASTA = {"cursos.json", "indice.json", "turmas.json"}
CAMPOS_DA_TURMA = ("codigo", "enquadramento", "vagas_total", "horarios", "professores")


def _ordem_curso(codigo: str):
    return (0, int(codigo), codigo) if codigo.isdigit() else (1, 0, codigo)


def carga_horaria(presenciais, assincronas, turmas: list[dict]) -> int | float | None:
    """Carga total em horas, 15 por aula semanal. ``None`` quando o cabeçalho não traz aulas.

    Em muitas disciplinas o Portal desconta as assíncronas duas vezes. ELN8CB sai como
    "2 presenciais, 1 assíncrona", tem 3 horários por semana e vale 60h. O sinal do
    desconto em dobro é o número negativo ou a turma com tantos horários quanto a soma
    publicada. Nesses casos as presenciais de verdade são a soma, e a carga leva as
    assíncronas mais uma vez. A conta usa a turma com menos horários, porque turma
    dividida imprime horários a mais, e deixa de fora as salas D-PT (aula online).

    Conferida em 19/12/2026 com a carga das matrizes do Oásis e de ``eletivas.json``
    nos quatro semestres. Acerta 161 de 168 disciplinas com assíncrona. Erra GEE73F,
    GEE74F (2025/1) e ELT75E (2025/2 e 2026/1), cuja carga vem da matriz no app.
    A mesma regra está em ``src/domain/motor/aulasOferta.ts``.
    """
    p, a = presenciais or 0, assincronas or 0
    soma = p + a
    por_turma = [
        len({
            (h["dia"], h["turno"], h["aula"])
            for h in t.get("horarios", [])
            if not (h.get("sala") or "").startswith("D-PT")
        })
        for t in turmas
    ]
    com_horario = [n for n in por_turma if n]
    em_dobro = p < 0 or (com_horario and abs(min(com_horario) - soma) < 0.02)
    aulas = max(0, soma) + a if em_dobro else soma
    if aulas <= 0:
        return None
    horas = round(aulas * 15, 2)
    return int(horas) if horas == int(horas) else horas


def gerar_indice(
    ofertas: dict[str, dict], semestre: str, coletado_em: str
) -> tuple[dict, list[str]]:
    """Junta as ofertas dos cursos (chave é o código do curso no Portal)."""
    avisos: list[str] = []
    linhas: dict[str, dict] = {}
    turmas: dict[str, list[dict]] = {}
    origem: dict[str, dict[str, str]] = {}  # disciplina -> campo -> curso do valor atual

    for curso in sorted(ofertas, key=_ordem_curso):
        for disc in ofertas[curso].get("disciplinas", []):
            codigo = disc["codigo"]
            turmas.setdefault(codigo, []).extend(disc.get("turmas", []))
            linha = linhas.get(codigo)
            if linha is None:
                linhas[codigo] = {
                    "codigo": codigo,
                    **{campo: disc.get(campo) for campo in CAMPOS},
                    "carga_horaria": None,
                    "cursos": {curso},
                    "turmas": {t["codigo"] for t in disc.get("turmas", [])},
                }
                origem[codigo] = {campo: curso for campo in CAMPOS}
                continue
            linha["cursos"].add(curso)
            linha["turmas"].update(t["codigo"] for t in disc.get("turmas", []))
            for campo in CAMPOS:
                if disc.get(campo) != linha[campo]:
                    avisos.append(
                        f"{codigo} {campo}: {linha[campo]!r} no curso {origem[codigo][campo]}"
                        f" e {disc.get(campo)!r} no curso {curso}, fica o primeiro"
                    )

    disciplinas = []
    for codigo in sorted(linhas):
        linha = linhas[codigo]
        linha["carga_horaria"] = carga_horaria(
            linha["aulas_semanais_presenciais"], linha["aulas_semanais_assincronas"], turmas[codigo]
        )
        linha["cursos"] = sorted(linha["cursos"], key=_ordem_curso)
        linha["turmas"] = sorted(linha["turmas"])
        disciplinas.append(linha)
    return {"semestre": semestre, "coletado_em": coletado_em, "disciplinas": disciplinas}, avisos


def gerar_turmas(
    ofertas: dict[str, dict], semestre: str, coletado_em: str, nomes: dict[str, str]
) -> tuple[dict, list[str]]:
    """Turmas de todos os cursos, uma vez cada, com os cursos em que aparecem.

    A disciplina tem os campos do índice. Quando a mesma turma vem diferente em dois
    cursos, fica a do menor código de curso, como no índice, e a diferença vira aviso.
    """
    indice, avisos = gerar_indice(ofertas, semestre, coletado_em)
    turmas: dict[str, dict[str, dict]] = {}
    for curso in sorted(ofertas, key=_ordem_curso):
        for disc in ofertas[curso].get("disciplinas", []):
            da_disciplina = turmas.setdefault(disc["codigo"], {})
            for t in disc.get("turmas", []):
                enxuta = {campo: t.get(campo) for campo in CAMPOS_DA_TURMA}
                existente = da_disciplina.get(t["codigo"])
                if existente is None:
                    da_disciplina[t["codigo"]] = {**enxuta, "relacoes": [curso]}
                    continue
                existente["relacoes"].append(curso)
                if {**existente, "relacoes": None} != {**enxuta, "relacoes": None}:
                    avisos.append(
                        f"{disc['codigo']} {t['codigo']}: turma diferente no curso {curso},"
                        f" fica a do curso {existente['relacoes'][0]}"
                    )
    disciplinas = []
    for linha in indice["disciplinas"]:
        sem_listas = {k: v for k, v in linha.items() if k not in ("cursos", "turmas")}
        por_codigo = turmas[linha["codigo"]]
        disciplinas.append({**sem_listas, "turmas": [por_codigo[c] for c in sorted(por_codigo)]})
    usados = {c for linha in indice["disciplinas"] for c in linha["cursos"]}
    return {
        "semestre": semestre,
        "coletado_em": coletado_em,
        "cursos": {c: nomes[c] for c in sorted(usados, key=_ordem_curso) if c in nomes},
        "disciplinas": disciplinas,
    }, avisos


def ler_nomes_dos_cursos(pasta: Path) -> dict[str, str]:
    """Nome de cada curso do ``cursos.json`` da pasta, sem o prefixo "0236 - "."""
    caminho = pasta / "cursos.json"
    if not caminho.exists():
        return {}
    return {
        c["codigo"]: re.sub(r"^\d+\s*-\s*", "", c["nome"]).strip()
        for c in json.loads(caminho.read_text(encoding="utf-8"))
    }


def serializar_turmas(dados: dict) -> str:
    return json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n"


def ler_pasta(pasta: Path) -> dict[str, dict]:
    """Ofertas por código de curso, a partir dos ``<código>.json`` da pasta."""
    return {
        p.stem: json.loads(p.read_text(encoding="utf-8"))
        for p in sorted(pasta.glob("*.json"))
        if p.name not in ARQUIVOS_DA_PASTA
    }


def gravar_json(caminho: Path, dados) -> None:
    caminho.write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 1:
        print("Uso: python tools/gerar_indice_campus.py <pasta do semestre>")
        return 2
    pasta = Path(argv[0])
    ofertas = ler_pasta(pasta)
    if not ofertas:
        print(f"ERRO: nenhuma oferta de curso em {pasta}")
        return 1
    qualquer = next(iter(ofertas.values()))
    indice, avisos = gerar_indice(
        ofertas, qualquer.get("semestre", pasta.name), qualquer.get("coletado_em", "")
    )
    gravar_json(pasta / "indice.json", indice)
    turmas, _ = gerar_turmas(
        ofertas, indice["semestre"], indice["coletado_em"], ler_nomes_dos_cursos(pasta)
    )
    (pasta / "turmas.json").write_text(serializar_turmas(turmas), encoding="utf-8")
    print(f"cursos: {len(ofertas)} | disciplinas: {len(indice['disciplinas'])}")
    print(f"avisos: {len(avisos)}")
    for a in avisos:
        print("  ~", a)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
