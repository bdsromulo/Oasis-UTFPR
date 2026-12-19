"""Testes do índice das disciplinas ofertadas no câmpus (TASK-80, Task 3)."""
import json

import pytest

from gerar_indice_campus import carga_horaria, gerar_indice, main


def oferta(cod_disc, nome, turmas, pres=3):
    return {"disciplinas": [{
        "codigo": cod_disc, "nome": nome, "aulas_semanais_presenciais": pres,
        "aulas_semanais_assincronas": 0, "horas_semestrais_extensionistas": 0,
        "turmas": [{"codigo": t} for t in turmas],
    }]}


def test_mesma_disciplina_em_dois_cursos_vira_uma_linha():
    idx, avisos = gerar_indice({"236": oferta("ICSHX0", "Acessibilidade", ["S73"]),
                                "235": oferta("ICSHX0", "Acessibilidade", ["S73", "S74"])},
                               "2026-2", "2026-12-18")
    assert idx["semestre"] == "2026-2" and idx["coletado_em"] == "2026-12-18"
    assert idx["disciplinas"] == [{
        "codigo": "ICSHX0", "nome": "Acessibilidade", "aulas_semanais_presenciais": 3,
        "aulas_semanais_assincronas": 0, "horas_semestrais_extensionistas": 0,
        "carga_horaria": 45, "cursos": ["235", "236"], "turmas": ["S73", "S74"],
    }]
    assert avisos == []


def test_divergencia_de_aulas_avisa_e_fica_com_o_menor_curso():
    idx, avisos = gerar_indice({"236": oferta("X1", "A", ["S1"], pres=4),
                                "235": oferta("X1", "A", ["S1"], pres=2)},
                               "2026-2", "2026-12-18")
    assert idx["disciplinas"][0]["aulas_semanais_presenciais"] == 2
    assert len(avisos) == 1 and "X1" in avisos[0]


def test_divergencia_de_nome_avisa():
    idx, avisos = gerar_indice({"10": oferta("X1", "Nome A", ["S1"]),
                                "9": oferta("X1", "Nome B", ["S1"])},
                               "2026-2", "2026-12-18")
    # O menor código de curso é comparado como número: 9 vem antes de 10.
    assert idx["disciplinas"][0]["nome"] == "Nome B"
    assert len(avisos) == 1 and "nome" in avisos[0]


def test_disciplinas_ordenadas_por_codigo():
    idx, _ = gerar_indice({"1": {"disciplinas": oferta("B2", "B", ["S1"])["disciplinas"]
                                 + oferta("A1", "A", ["S1"])["disciplinas"]}},
                          "2026-2", "2026-12-18")
    assert [d["codigo"] for d in idx["disciplinas"]] == ["A1", "B2"]


def test_curso_sem_turma_nao_quebra():
    idx, _ = gerar_indice({"999": {"disciplinas": []}}, "2026-2", "2026-12-18")
    assert idx["disciplinas"] == []


def test_cli_grava_indice_na_pasta(tmp_path):
    for cod, turmas in (("236", ["S73"]), ("235", ["S74"])):
        dados = oferta("ICSHX0", "Acessibilidade", turmas)
        dados.update({"semestre": "2026-2", "coletado_em": "2026-12-18"})
        (tmp_path / f"{cod}.json").write_text(json.dumps(dados), encoding="utf-8")
    (tmp_path / "cursos.json").write_text("[]", encoding="utf-8")
    assert main([str(tmp_path)]) == 0
    idx = json.loads((tmp_path / "indice.json").read_text(encoding="utf-8"))
    assert idx["disciplinas"][0]["cursos"] == ["235", "236"]
    assert idx["semestre"] == "2026-2"


def _turma(n, sala="CB-101"):
    return {"codigo": f"S{n}", "horarios": [
        {"dia": 2, "turno": "N", "aula": i + 1, "sala": sala, "sede": "Centro"} for i in range(n)
    ]}


@pytest.mark.parametrize("pres, assinc, turmas, horas", [
    (4, 0, [_turma(4)], 60),                       # sem assíncrona
    (2, 1, [_turma(3)], 60),                       # ELN8CB: desconto em dobro
    (2, 2, [_turma(2)], 60),                       # horários batem com as presenciais
    (-4, 6, [_turma(2)], 120),                     # ELT74F: negativo na fonte
    (2, 1, [_turma(2, "D-PTO"), _turma(3)], 60),   # aula online não entra na contagem
    (0, 4, [{"codigo": "N1", "horarios": []}], 60),  # EaD sem horário
    (1.7333333333, 0.2666666667, [{"codigo": "S1", "horarios": []}], 30),  # CSX41
    (0, 0, [_turma(2)], None),                     # cabeçalho sem aulas não diz a carga
])
def test_carga_horaria(pres, assinc, turmas, horas):
    assert carga_horaria(pres, assinc, turmas) == horas


def test_indice_usa_as_turmas_de_todos_os_cursos():
    a, b = oferta("X1", "A", [], pres=2), oferta("X1", "A", [], pres=2)
    for o, t in ((a, _turma(4)), (b, _turma(3))):
        o["disciplinas"][0]["aulas_semanais_assincronas"] = 1
        o["disciplinas"][0]["turmas"] = [t]
    idx, _ = gerar_indice({"1": a, "2": b}, "2026-2", "2026-12-18")
    assert idx["disciplinas"][0]["carga_horaria"] == 60
