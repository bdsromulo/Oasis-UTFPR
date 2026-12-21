"""Testes do leitor de HTML de Turmas Abertas (TASK-80, Task 1).

A fixture é um recorte dos HTML de 2026/2 da BSI e da 978, com dois tokens de
horário acrescentados à mão (sábado sem sala e sede Ecoville), porque nenhum dos
cinco HTML de 2026/2 traz esses formatos.
"""
from pathlib import Path

import pytest

from parse_turmas_html import ErroLeitura, decodificar, ler_html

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
    assert d["fonte"] == "Turmas Abertas - Portal do Aluno (HTML)"
    assert d["gerado_em"] == "2026-11-13T18:20:56"
    assert d["coletado_em"] == "2026-12-18"


def test_turma_comum():
    d = disc(ler(), "ICSHX0")
    assert d["nome"] == "Acessibilidade E Inclusão Digital"
    assert d["horas_semestrais_extensionistas"] == 45
    t = d["turmas"][0]
    assert t["codigo"] == "S73" and t["enquadramento"] == "Presencial"
    assert (t["vagas_total"], t["vagas_calouros"], t["reserva"]) == (30, 0, "Fechada")
    assert t["prioridade_cursos"] == [
        {"ordem": 1, "curso": "Eng De Computação"},
        {"ordem": 1, "curso": "Sist De Informação"},
    ]
    assert t["horarios"][0] == {"dia": 2, "turno": "N", "aula": 1, "sala": "CB-105", "sede": "Centro"}
    assert t["professores"] == ["Leonelo Dell Anhol Almeida"]
    assert t["optativa_matrizes"] == ["981", "962"] and t["optativa"] is True


def test_cabecalho_com_virgula_decimal():
    d = disc(ler(), "CSX41")
    assert d["aulas_semanais_presenciais"] == pytest.approx(1.7333333333)
    assert d["aulas_semanais_assincronas"] == pytest.approx(0.2666666667)


def test_presencial_negativa_preservada():
    d = disc(ler(), "ELT7DG")
    assert (d["aulas_semanais_presenciais"], d["aulas_semanais_assincronas"]) == (-1, 2)


def test_horario_repetido_na_fonte_preservado():
    # A turma S01 de ELT7DG traz 3N2(CQ-009B) duas vezes no próprio HTML. O JSON
    # publicado a partir do PDF guarda a repetição, e o leitor também.
    t = disc(ler(), "ELT7DG")["turmas"][0]
    assert t["horarios"] == [
        {"dia": 3, "turno": "N", "aula": 2, "sala": "CQ-009B", "sede": "Centro"},
        {"dia": 3, "turno": "N", "aula": 2, "sala": "CQ-009B", "sede": "Centro"},
    ]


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


def test_pagina_sem_titulo_recusa():
    # Sessão caída devolve a página de login, que não tem o título de Turmas Abertas.
    with pytest.raises(ErroLeitura, match="título"):
        ler_html(b"<html><body><form>login</form></body></html>", "2026-2", "236", "2026-12-18")


def test_curso_sem_turma_vira_lista_vazia():
    # Só o cabeçalho e o rodapé, sem nenhum bloco de disciplina.
    bruto = FIX.read_bytes()
    inicio = bruto.index(b'<table border="1"')
    fim = bruto.index(b"</table>", inicio) + len(b"</table>")
    d = ler_html(bruto[:inicio] + bruto[fim:], "2026-2", "236", "2026-12-18")
    assert d["disciplinas"] == [] and d["curso"] == "SIST DE INFORMAÇÃO"


def test_decodificar_usa_charset_e_cai_em_iso():
    assert decodificar('<meta charset="utf-8">ção'.encode("utf-8")).endswith("ção")
    assert decodificar("<p>ção</p>".encode("iso-8859-1")) == "<p>ção</p>"


def test_linha_de_turma_com_outra_classe_recusa():
    html = FIX.read_bytes().replace(b'<tr><td class="sl">S73', b'<tr><td class="sl2">S73', 1)
    assert html != FIX.read_bytes()
    with pytest.raises(ErroLeitura, match="sl2"):
        ler_html(html, "2026-2", "236", "2026-12-18")


def test_primeiro_cabecalho_com_outra_classe_recusa():
    html = FIX.read_bytes().replace(b'<td class="t" colspan="11"', b'<td class="t2" colspan="11"', 1)
    assert html != FIX.read_bytes()
    with pytest.raises(ErroLeitura):
        ler_html(html, "2026-2", "236", "2026-12-18")


def test_codigo_de_nove_caracteres_aceito():
    # DPR01MEIU, extensionista de Apucarana (TASK-96). O código antes de " - " tem 9 caracteres.
    html = FIX.read_bytes().replace(b"ICSHX0 -", b"DPR01MEIU -", 1)
    assert disc(ler_html(html, "2026-2", "236", "2026-12-18"), "DPR01MEIU")["turmas"]


def test_codigo_com_espaco_no_meio_aceito():
    # TCC II, curso 31 de Campo Mourão (TASK-96).
    html = FIX.read_bytes().replace(b"ICSHX0 -", b"TCC II -", 1)
    assert disc(ler_html(html, "2026-2", "236", "2026-12-18"), "TCC II")["turmas"]
