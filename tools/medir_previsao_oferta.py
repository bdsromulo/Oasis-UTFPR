# -*- coding: utf-8 -*-
"""Mede quanto os semestres passados preveem a oferta de um semestre (TASK-96).

Uso:
    python tools/medir_previsao_oferta.py [--campus curitiba] [--alvo 2026-2]

Pega um semestre que já aconteceu e pergunta o que os anteriores diriam dele. É a base
das etiquetas de previsão da Tier 3 (``src/domain/motor/previsaoOferta.ts``). Rode de
novo quando entrar semestre ou câmpus novo e confira se as etiquetas ainda valem.

A unidade da contagem é o par de curso e matéria, que é o que o aluno vê na lista. Na
parte de horários, é a turma, identificada pelo conjunto de horários na semana.
"""
from __future__ import annotations

import argparse
import itertools
import json
import sys
from pathlib import Path

from campus import campus_por_nome

OFERTAS = Path(__file__).resolve().parent.parent / "data" / "ofertas"

Chave = tuple[str, str]


def carregar(pasta: Path) -> dict[Chave, set[frozenset]]:
    """{(curso, matéria): conjuntos de horário das turmas} do semestre."""
    saida: dict[Chave, set[frozenset]] = {}
    for arquivo in pasta.glob("*.json"):
        if not arquivo.stem.isdigit():
            continue
        for d in json.loads(arquivo.read_text(encoding="utf-8"))["disciplinas"]:
            if d["turmas"]:
                saida[(arquivo.stem, d["codigo"])] = {
                    frozenset((h["dia"], h["turno"], h["aula"]) for h in t["horarios"])
                    for t in d["turmas"]
                    if t["horarios"]
                }
    return saida


def taxa_por_padrao(anteriores: list[set[Chave]], alvo: set[Chave]) -> dict[tuple[bool, ...], tuple[int, float]]:
    """Para cada combinação de semestres em que abriu, quantas há e que parte abriu no alvo."""
    todas = set().union(*anteriores)
    saida = {}
    for padrao in itertools.product((True, False), repeat=len(anteriores)):
        grupo = {k for k in todas if tuple(k in s for s in anteriores) == padrao}
        if grupo:
            saida[padrao] = (len(grupo), len(grupo & alvo) / len(grupo))
    return saida


def precisao_e_cobertura(previstas: set[Chave], alvo: set[Chave]) -> tuple[float, float]:
    acertos = len(previstas & alvo)
    return acertos / len(previstas), acertos / len(alvo)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Mede a previsão de oferta com semestres já ocorridos.")
    ap.add_argument("--campus", default="curitiba")
    ap.add_argument("--alvo", help="semestre a prever. Sem ele, o mais novo da pasta")
    args = ap.parse_args(argv)

    base = OFERTAS / campus_por_nome(args.campus).id
    semestres = sorted(p.name for p in base.iterdir() if p.is_dir())
    alvo = args.alvo or semestres[-1]
    anteriores = [s for s in semestres if s < alvo]
    if len(anteriores) < 2:
        print(f"ERRO: {alvo} tem menos de dois semestres anteriores na base")
        return 1
    dados = {s: carregar(base / s) for s in [*anteriores, alvo]}
    reais = set(dados[alvo])

    print(f"alvo {alvo}, com {len(reais)} pares de curso e matéria")
    print("\nAbriu em" + "".join(f" {s}" for s in anteriores) + "  pares  voltou")
    for padrao, (n, taxa) in taxa_por_padrao([set(dados[s]) for s in anteriores], reais).items():
        print("        " + "".join(f" {'sim' if v else 'não':>6}" for v in padrao) + f"  {n:5}  {taxa:6.1%}")

    paridade, anterior = set(dados[anteriores[-2]]), set(dados[anteriores[-1]])
    print(f"\nPrevisão por semestre (mesma paridade {anteriores[-2]}, anterior {anteriores[-1]})")
    for nome, previstas in (
        ("só mesma paridade", paridade),
        ("só o anterior", anterior),
        ("um ou outro", paridade | anterior),
        ("os dois", paridade & anterior),
    ):
        precisao, cobertura = precisao_e_cobertura(previstas, reais)
        print(f"  {nome:18} acerta {precisao:6.1%}  cobre {cobertura:6.1%}")

    print("\nHorário da turma")
    for nome, filtro in (
        ("repetido nos dois", lambda k, h: h in dados[anteriores[-2]].get(k, ()) and h in dados[anteriores[-1]].get(k, ())),
        ("só mesma paridade", lambda k, h: h in dados[anteriores[-2]].get(k, ()) and h not in dados[anteriores[-1]].get(k, ())),
        ("só o anterior", lambda k, h: h not in dados[anteriores[-2]].get(k, ()) and h in dados[anteriores[-1]].get(k, ())),
    ):
        turmas = {
            (k, h)
            for s in anteriores[-2:]
            for k, horarios in dados[s].items()
            for h in horarios
            if filtro(k, h)
        }
        acertos = sum(h in dados[alvo].get(k, ()) for k, h in turmas)
        print(f"  {nome:18} {len(turmas):5} turmas, voltou em {acertos / len(turmas):6.1%}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
