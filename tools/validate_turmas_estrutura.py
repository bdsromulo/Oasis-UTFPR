# -*- coding: utf-8 -*-
"""Valida invariantes estruturais de uma oferta de turmas, sem depender da fonte.

Uso:
    py -3 tools/validate_turmas_estrutura.py data/eng-comp/turmas/2025-2.json

Ao contrário de ``validate_turmas.py``, este validador não cruza o JSON com um
PDF. Ele serve também para ofertas extraídas de backups do Grade na Hora e de
outras fontes públicas. Ausência de horário é aviso, pois é legítima em TCC e
componentes EaD; domínio inválido ou dois locais distintos no mesmo slot são
erros. Repetições idênticas de um horário são preservadas: o PDF oficial as
repete quando a turma tem mais de um professor.

Exceção dos locais distintos (TASK-80). O HTML de Turmas Abertas traz a lista de
professores da turma (campo ``professores``) e, quando a turma é dividida, uma sala
por docente no mesmo horário. Em 2026/2 são ICSX10 S73 e S74 e ELT76F S21. Com a
lista presente e no máximo um local por professor no slot, o caso vira aviso. Sem
a lista (JSON do PDF ou do Grade na Hora), a regra antiga continua valendo.

Salas simultâneas fora de Curitiba (TASK-96, coleta de 21/12/2026). Em outros câmpus o
HTML lista várias salas para a mesma aula com um só professor, como a turma EE71 de
EE67E em Ponta Grossa, com 3M4 em K002, V1-006 e V1-007. É a turma usando vários
laboratórios ao mesmo tempo. Com a lista de professores presente, todo caso de locais
distintos no slot vira aviso, porque o leitor de HTML não cria nem funde salas. A
tolerância só vale com ``salas_simultaneas=True``, que ``publicar_campus.py`` passa para
os câmpus fora de Curitiba. Em Curitiba, duas salas com um professor seguem erro.

A lógica fica em ``validar_estrutura``, usada também pela publicação de rodada
(``parse_turmas_html.py``). A CLI imprime o mesmo de antes.
"""

import json
import re
import sys
from pathlib import Path


SEDES_VALIDAS = {"Centro", "Ecoville", "Neoville"}
TURNOS_VALIDOS = {"M", "T", "N"}
MSG_DISCIPLINAS_INVALIDAS = "campo disciplinas ausente ou inválido"


def erro(erros: list[str], mensagem: str) -> None:
    erros.append(mensagem)


def validar_estrutura(dados: dict, salas_simultaneas: bool = False) -> tuple[list[str], list[str]]:
    """Devolve (erros, avisos) das invariantes estruturais de uma oferta.

    `salas_simultaneas` liga a tolerância dos outros câmpus (ver o docstring do módulo).
    """
    erros, avisos, _ = _validar(dados, salas_simultaneas)
    return erros, avisos


def _validar(
    dados: dict, salas_simultaneas: bool = False
) -> tuple[list[str], list[str], tuple[int, int, int]]:
    """Como ``validar_estrutura``, devolvendo também (disciplinas, turmas, horários)."""
    erros: list[str] = []
    avisos: list[str] = []
    disciplinas = dados.get("disciplinas") if isinstance(dados, dict) else None
    if not isinstance(disciplinas, list):
        return [MSG_DISCIPLINAS_INVALIDAS], [], (0, 0, 0)

    codigos_disciplina: set[str] = set()
    total_turmas = 0
    total_horarios = 0

    for indice, disciplina in enumerate(disciplinas, start=1):
        codigo_disciplina = str(disciplina.get("codigo", "")).strip()
        referencia = codigo_disciplina or f"disciplina #{indice}"
        if not codigo_disciplina:
            erro(erros, f"{referencia}: código de disciplina vazio")
        elif codigo_disciplina in codigos_disciplina:
            erro(erros, f"{referencia}: código de disciplina duplicado")
        else:
            codigos_disciplina.add(codigo_disciplina)

        nome_disciplina = str(disciplina.get("nome", "")).strip()
        if not nome_disciplina:
            erro(erros, f"{referencia}: nome de disciplina vazio")
        # Resíduo inequívoco de bloco HTML engolido pelo nome. O backup do GNH
        # omitia "(N aulas/sem)" em algumas disciplinas e o leitor antigo só
        # parava no próximo sufixo, anexando botões, turmas e o código seguinte.
        if "+info" in nome_disciplina or re.search(r"\[[A-Z0-9]{4,7}\]", nome_disciplina):
            erro(erros, f"{referencia}: nome contém resíduo de outra disciplina")

        turmas = disciplina.get("turmas")
        if not isinstance(turmas, list):
            erro(erros, f"{referencia}: campo turmas ausente ou inválido")
            continue
        if not turmas:
            avisos.append(f"{referencia}: disciplina sem turma na oferta")

        codigos_turma: set[str] = set()
        for posicao, turma in enumerate(turmas, start=1):
            total_turmas += 1
            codigo_turma = str(turma.get("codigo", "")).strip()
            tag = f"{referencia} {codigo_turma or f'turma #{posicao}'}"
            if not codigo_turma:
                erro(erros, f"{tag}: código de turma vazio")
            elif codigo_turma in codigos_turma:
                erro(erros, f"{tag}: código de turma duplicado na disciplina")
            else:
                codigos_turma.add(codigo_turma)

            horarios = turma.get("horarios")
            if not isinstance(horarios, list):
                erro(erros, f"{tag}: campo horarios ausente ou inválido")
                continue
            if not horarios:
                avisos.append(f"{tag}: turma sem horário (permitido para TCC/EaD)")
                continue

            # A disciplina declara quantas aulas presenciais tem por semana; a
            # turma tem de trazer um horário para cada uma. Turma com menos
            # horários que aulas é slot perdido: a grade mostra o horário livre
            # e o detector de choque não vê a colisão.
            #
            # Foi assim que passaram despercebidos 214 dos 326 horários de Eng.
            # Eletrônica — a coluna do PDF quebra a sala no meio ("3T5(CQ-" numa
            # linha, "105)" na outra) e o parser descartava o par inteiro.
            # É aviso, e não erro: a fonte às vezes lista menos horários do que
            # aulas (ELXB1 declara 3 aulas e publica 2 horários).
            esperadas = disciplina.get("aulas_semanais_presenciais")
            if isinstance(esperadas, (int, float)) and len(horarios) < esperadas:
                avisos.append(
                    f"{tag}: {len(horarios)} horários para {esperadas:g} aulas semanais presenciais"
                )

            professores = turma.get("professores")
            n_professores = len(professores) if isinstance(professores, list) else 0
            # Só o HTML traz a lista. Nele cada sala é um token explícito da fonte.
            fonte_html = salas_simultaneas and isinstance(professores, list)
            # Locais distintos por slot, na ordem em que aparecem.
            locais_por_slot: dict[tuple[int, str, int], list[tuple[object, object]]] = {}
            # Contagem da regra antiga: cada horário cujo local difere do anterior
            # no mesmo slot conta um erro.
            trocas_por_slot: dict[tuple[int, str, int], int] = {}
            ultimo_local: dict[tuple[int, str, int], tuple[object, object]] = {}
            for horario in horarios:
                total_horarios += 1
                dia = horario.get("dia")
                turno = horario.get("turno")
                aula = horario.get("aula")
                sede = horario.get("sede")
                if not isinstance(dia, int) or not 2 <= dia <= 7:
                    erro(erros, f"{tag}: dia inválido {dia!r}")
                if turno not in TURNOS_VALIDOS:
                    erro(erros, f"{tag}: turno inválido {turno!r}")
                if not isinstance(aula, int) or not 1 <= aula <= 6:
                    erro(erros, f"{tag}: aula inválida {aula!r}")
                if sede not in SEDES_VALIDAS:
                    erro(erros, f"{tag}: sede inválida {sede!r}")

                if isinstance(dia, int) and turno in TURNOS_VALIDOS and isinstance(aula, int):
                    slot = (dia, turno, aula)
                    local = (horario.get("sede"), horario.get("sala"))
                    if slot in ultimo_local and ultimo_local[slot] != local:
                        trocas_por_slot[slot] = trocas_por_slot.get(slot, 0) + 1
                    ultimo_local[slot] = local
                    vistos = locais_por_slot.setdefault(slot, [])
                    if local not in vistos:
                        vistos.append(local)

            for slot, trocas in trocas_por_slot.items():
                dia, turno, aula = slot
                locais = locais_por_slot[slot]
                if n_professores >= len(locais):
                    salas = ", ".join(str(sala) for _, sala in locais)
                    avisos.append(
                        f"{tag}: {len(locais)} salas no slot {dia}{turno}{aula} ({salas}),"
                        f" uma por professor"
                    )
                elif fonte_html:
                    salas = ", ".join(str(sala) for _, sala in locais)
                    avisos.append(
                        f"{tag}: {len(locais)} salas ao mesmo tempo no slot {dia}{turno}{aula} ({salas})"
                    )
                else:
                    for _ in range(trocas):
                        erro(erros, f"{tag}: locais diferentes no slot {dia}{turno}{aula}")

    return erros, avisos, (len(disciplinas), total_turmas, total_horarios)


def main() -> int:
    if len(sys.argv) != 2:
        print("Uso: py -3 tools/validate_turmas_estrutura.py <turmas.json>")
        return 2

    caminho = Path(sys.argv[1])
    try:
        dados = json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"ERRO: não foi possível ler {caminho}: {exc}")
        return 2

    if not isinstance(dados.get("disciplinas") if isinstance(dados, dict) else None, list):
        print(f"ERROS: 1\n  !! {MSG_DISCIPLINAS_INVALIDAS}")
        return 1

    erros, avisos, (n_disciplinas, total_turmas, total_horarios) = _validar(dados)

    print(f"arquivo: {caminho}")
    print(f"disciplinas: {n_disciplinas} | turmas: {total_turmas} | horários: {total_horarios}")
    print(f"ERROS: {len(erros)}")
    for mensagem in erros:
        print("  !!", mensagem)
    print(f"avisos: {len(avisos)}")
    for mensagem in avisos:
        print("  ~", mensagem)
    return 1 if erros else 0


if __name__ == "__main__":
    raise SystemExit(main())
