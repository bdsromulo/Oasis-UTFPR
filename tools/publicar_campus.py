# -*- coding: utf-8 -*-
"""Publica de uma vez o que ``coletar_turmas_campus.py`` gravou no acervo (TASK-96).

Uso:
    python tools/publicar_campus.py --campus todos
    python tools/publicar_campus.py --campus PG --campus LD --semestre 2026-1

Para cada câmpus e semestre pega a rodada mais nova do acervo e chama
``publicar_rodada``, que converte, valida estrutura e cobertura e só troca a pasta
``data/ofertas/<câmpus>/<semestre>/`` quando há 0 erros. Uma rodada com erro não impede
as outras, mas o script sai com 1 e diz qual ficou de fora. No fim, refaz o catálogo.

Câmpus sem rodada no acervo é só avisado. Assim dá para publicar a coleta em partes.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import gerar_catalogo_cursos
import material
from campus import Campus, escolher_campi
from coletar_turmas_campus import pasta_do_campus
from parse_turmas_html import RE_DATA_RODADA, publicar_rodada

RAIZ = Path(__file__).resolve().parent.parent


def rodadas_mais_novas(raiz: Path, campus: Campus, semestres: list[str] | None) -> dict[str, Path]:
    """{semestre: pasta da rodada mais nova} do câmpus no acervo."""
    base = pasta_do_campus(raiz, campus)
    achadas: dict[str, Path] = {}
    if not base.is_dir():
        return achadas
    for pasta in sorted(base.iterdir()):
        if not re.fullmatch(r"\d{4}-[12]", pasta.name) or (semestres and pasta.name not in semestres):
            continue
        rodadas = sorted(p for p in pasta.iterdir() if p.is_dir() and RE_DATA_RODADA.match(p.name))
        if rodadas:
            achadas[pasta.name] = rodadas[-1]
    return achadas


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Publica as rodadas coletadas de um ou mais câmpus.")
    ap.add_argument("--campus", action="append", required=True, help="sigla, nome ou 'todos' (pode repetir)")
    ap.add_argument("--semestre", action="append", help="ex.: 2026-1. Sem ele, todos os que houver")
    args = ap.parse_args(argv)
    try:
        campi = escolher_campi(args.campus)
    except ValueError as e:
        ap.error(str(e))
    raiz = material.raiz()
    if raiz is None:
        sys.exit("Defina OASIS_MATERIAL com a raiz do acervo, onde o coletor grava os HTML.")

    falhas = 0
    for campus in campi:
        rodadas = rodadas_mais_novas(Path(raiz), campus, args.semestre)
        if not rodadas:
            print(f"{campus.nome}: nenhuma rodada no acervo")
            continue
        for semestre, rodada in rodadas.items():
            avisos: list[str] = []
            destino = RAIZ / "data" / "ofertas" / campus.id / semestre
            # Fora de Curitiba o Portal lista várias salas para a mesma aula (TASK-96).
            erros = publicar_rodada(
                rodada, semestre, destino, avisos, salas_simultaneas=campus.id != "curitiba"
            )
            print(f"{campus.nome} {semestre}: {'publicado' if not erros else f'{len(erros)} ERROS'}"
                  f", {len(avisos)} avisos, rodada {rodada.name}")
            for e in erros:
                print("  !!", e)
            falhas += bool(erros)
    return 1 if gerar_catalogo_cursos.main([]) or falhas else 0


if __name__ == "__main__":
    sys.exit(main())
