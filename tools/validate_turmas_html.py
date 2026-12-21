# -*- coding: utf-8 -*-
"""Valida o JSON gerado do HTML de Turmas Abertas (TASK-80).

Uso:
    python tools/validate_turmas_html.py <pagina.html> <turmas.json> [--pdf <json do pdf>]

Três conferências:

1. **Estrutura**, por ``validar_estrutura`` de ``validate_turmas_estrutura.py``.
2. **Cobertura**, por ``conferir_cobertura``. Conta no texto cru da página, sem o
   leitor, os blocos de disciplina (``class="t" colspan="11"``), as linhas de turma
   (toda ``<tr>`` do bloco, menos a de títulos, seja qual for a classe) e os tokens de horário de cada turma, e compara com o
   JSON. Também exige o marcador final ``fim``, que falta quando a sessão cai ou a
   página chega cortada. Qualquer divergência é erro.
3. **Conferência com o PDF**, por ``comparar_com_pdf``, só com ``--pdf``. Compara
   disciplina por disciplina e turma por turma com o JSON de ``parse_turmas_pdf.py``
   do mesmo retrato. As diferenças são impressas para investigação e não contam
   como erro, porque o PDF tem defeitos conhecidos (corta nomes de professor e de
   curso, perde a segunda sala de turma dividida e repete horário por professor).
   Na conferência de 19/12/2026 a BSI deu 10 diferenças e a 978 nenhuma. As 10 vêm da
   fronteira da coluna Prioridade do perfil largo do PDF (x=360), que joga o fim do
   nome do curso na coluna de horário. O ``9`` de "Lic Fisica 9" chegou a virar a sala
   CE-9208. Relatório em ``docs/pesquisa/conferencia-turmas-html.md``.

Tolerância das aulas do cabeçalho. ``parse_turmas_pdf.py`` arredonda para duas casas
(CSX41 traz 1,7333... e o PDF grava 1.73), então a conferência aceita diferença de
até 0,005. Uma tolerância menor apontaria esse arredondamento em toda rodada.

Sai com 1 quando há erro de estrutura ou de cobertura.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from parse_turmas_html import decodificar
from validate_turmas_estrutura import validar_estrutura

RE_BLOCO_DISCIPLINA = re.compile(r'<td class="t" colspan="11"')
# Mesma forma de código do leitor, com espaço só no meio (TCC II).
RE_CODIGO_BLOCO = re.compile(r"<b>\s*([A-Z0-9](?:[A-Z0-9 ]*[A-Z0-9])?)\s+-")
RE_LINHA = re.compile(r"<tr[^>]*>(.*?)</tr>", re.S)
RE_CELULA = re.compile(r"<td[^>]*>(.*?)</td>", re.S)
RE_TOKEN_HORARIO = re.compile(r"[2-7][MTN]\d")
RE_FIM = re.compile(r'<p[^>]*>\s*fim\s*</p>', re.I)

TOLERANCIA_AULAS = 0.005
CAMPOS_AULAS = (
    "aulas_semanais_presenciais",
    "aulas_semanais_assincronas",
    "horas_semestrais_extensionistas",
)
CAMPOS_TURMA = ("enquadramento", "vagas_total", "vagas_calouros", "reserva", "prioridade_cursos")


# ---------------------------------------------------------------------------
# Cobertura
# ---------------------------------------------------------------------------

def _contagem_crua(html: str) -> list[tuple[str, list[tuple[str, int]]]]:
    """[(disciplina, [(turma, tokens de horário)])], lido direto do texto da página."""
    posicoes = [m.start() for m in RE_BLOCO_DISCIPLINA.finditer(html)]
    blocos = []
    for i, inicio in enumerate(posicoes):
        fim = posicoes[i + 1] if i + 1 < len(posicoes) else len(html)
        trecho = html[inicio:fim]
        m = RE_CODIGO_BLOCO.search(trecho)
        codigo = m.group(1) if m else f"bloco #{i + 1}"
        turmas = []
        for linha in RE_LINHA.finditer(trecho):
            celulas = RE_CELULA.findall(linha.group(1))
            turma = re.sub(r"<[^>]+>", "", celulas[0]).strip() if celulas else "?"
            if turma == "Turma":
                continue  # linha de títulos da tabela
            horario = celulas[7] if len(celulas) > 7 else ""
            turmas.append((turma, len(RE_TOKEN_HORARIO.findall(horario))))
        blocos.append((codigo, turmas))
    return blocos


def conferir_cobertura(html: str, dados: dict) -> list[str]:
    """Erros de cobertura entre o texto cru da página e o JSON do leitor."""
    erros: list[str] = []
    if not RE_FIM.search(html):
        erros.append("página sem o marcador final 'fim' (sessão caída ou página cortada?)")

    crus = _contagem_crua(html)
    json_disc = dados.get("disciplinas", [])
    if len(crus) != len(json_disc):
        erros.append(f"{len(crus)} disciplinas no HTML e {len(json_disc)} no JSON")

    por_codigo = {d.get("codigo"): d for d in json_disc}
    for codigo, turmas_cruas in crus:
        disc = por_codigo.get(codigo)
        if disc is None:
            erros.append(f"disciplina {codigo} está no HTML e falta no JSON")
            continue
        turmas_json = disc.get("turmas", [])
        if len(turmas_cruas) != len(turmas_json):
            erros.append(
                f"{codigo}: {len(turmas_cruas)} turmas no HTML e {len(turmas_json)} no JSON"
            )
        tj = {t.get("codigo"): t for t in turmas_json}
        for turma, tokens in turmas_cruas:
            t = tj.get(turma)
            if t is None:
                erros.append(f"{codigo}: turma {turma} está no HTML e falta no JSON")
                continue
            n = len(t.get("horarios", []))
            if n != tokens:
                erros.append(f"{codigo} {turma}: {tokens} horários no HTML e {n} no JSON")
    codigos_crus = {c for c, _ in crus}
    for codigo in por_codigo:
        if codigo not in codigos_crus:
            erros.append(f"disciplina {codigo} está no JSON e não aparece no HTML")
    return erros


# ---------------------------------------------------------------------------
# Conferência com o PDF
# ---------------------------------------------------------------------------

def _horarios_sem_repeticao(turma: dict) -> list[tuple]:
    return sorted({
        (h.get("dia"), h.get("turno"), h.get("aula"), h.get("sala"), h.get("sede"))
        for h in turma.get("horarios", [])
    }, key=repr)


def _normalizar(texto) -> str:
    return re.sub(r"\s+", " ", str(texto or "")).strip()


def comparar_com_pdf(html_json: dict, pdf_json: dict) -> list[str]:
    """Diferenças entre o JSON do HTML e o do PDF, uma linha por campo divergente."""
    difs: list[str] = []
    h_disc = {d["codigo"]: d for d in html_json.get("disciplinas", [])}
    p_disc = {d["codigo"]: d for d in pdf_json.get("disciplinas", [])}

    for codigo in sorted(set(h_disc) | set(p_disc)):
        if codigo not in p_disc:
            difs.append(f"{codigo}: disciplina só no HTML")
            continue
        if codigo not in h_disc:
            difs.append(f"{codigo}: disciplina só no PDF")
            continue
        a, b = h_disc[codigo], p_disc[codigo]
        if _normalizar(a.get("nome")) != _normalizar(b.get("nome")):
            difs.append(f"{codigo} nome: HTML={a.get('nome')!r} PDF={b.get('nome')!r}")
        for campo in CAMPOS_AULAS:
            va, vb = a.get(campo), b.get(campo)
            if not isinstance(va, (int, float)) or not isinstance(vb, (int, float)) or abs(
                va - vb
            ) > TOLERANCIA_AULAS:
                difs.append(f"{codigo} {campo}: HTML={va!r} PDF={vb!r}")

        h_tur = {t["codigo"]: t for t in a.get("turmas", [])}
        p_tur = {t["codigo"]: t for t in b.get("turmas", [])}
        for turma in sorted(set(h_tur) | set(p_tur)):
            ref = f"{codigo} {turma}"
            if turma not in p_tur:
                difs.append(f"{ref}: turma só no HTML")
                continue
            if turma not in h_tur:
                difs.append(f"{ref}: turma só no PDF")
                continue
            ta, tb = h_tur[turma], p_tur[turma]
            for campo in CAMPOS_TURMA:
                if ta.get(campo) != tb.get(campo):
                    difs.append(f"{ref} {campo}: HTML={ta.get(campo)!r} PDF={tb.get(campo)!r}")
            ha, hb = _horarios_sem_repeticao(ta), _horarios_sem_repeticao(tb)
            if ha != hb:
                difs.append(f"{ref} horarios: HTML={ha!r} PDF={hb!r}")
            pa, pb = _normalizar(ta.get("professores_raw")), _normalizar(tb.get("professores_raw"))
            if pa != pb:
                difs.append(f"{ref} professores_raw: HTML={pa!r} PDF={pb!r}")
            oa = sorted(ta.get("optativa_matrizes", []))
            ob = sorted(tb.get("optativa_matrizes", []))
            if oa != ob:
                difs.append(f"{ref} optativa_matrizes: HTML={oa!r} PDF={ob!r}")
    return difs


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("html", type=Path)
    ap.add_argument("json", type=Path)
    ap.add_argument("--pdf", type=Path, help="JSON de parse_turmas_pdf.py do mesmo retrato")
    args = ap.parse_args(argv)

    html = decodificar(args.html.read_bytes())
    dados = json.loads(args.json.read_text(encoding="utf-8"))

    erros_estrutura, avisos = validar_estrutura(dados)
    erros_cobertura = conferir_cobertura(html, dados)
    erros = [f"estrutura: {e}" for e in erros_estrutura] + [
        f"cobertura: {e}" for e in erros_cobertura
    ]

    print(f"html: {args.html}")
    print(f"json: {args.json}")
    print(f"ERROS: {len(erros)}")
    for e in erros:
        print("  !!", e)
    print(f"avisos: {len(avisos)}")
    for a in avisos:
        print("  ~", a)

    if args.pdf:
        pdf = json.loads(args.pdf.read_text(encoding="utf-8"))
        difs = comparar_com_pdf(dados, pdf)
        print(f"diferenças com o PDF: {len(difs)}")
        for d in difs:
            print("  <>", d)

    return 1 if erros else 0


if __name__ == "__main__":
    raise SystemExit(main())
